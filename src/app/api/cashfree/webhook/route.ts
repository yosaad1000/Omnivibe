import { NextResponse } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  activateUserProSubscription,
  syncUserProSubscriptionStatus,
  unlockUserByok,
  upgradeUserToPro,
  verifyCashfreeWebhookSignature,
} from "@/lib/cashfree";

interface CashfreeWebhookPayload {
  type?: string;
  data?: {
    test_object?: unknown;
    order?: {
      order_id?: string;
      cf_order_id?: string | number;
      order_status?: string;
    };
    payment?: {
      cf_payment_id?: string | number;
      payment_status?: string;
    };
    payment_details?: {
      payment_status?: string;
    };
    subscription_id?: string;
    cf_subscription_id?: string | number;
    subscription_status?: string;
    next_schedule_date?: string;
    subscription?: {
      subscription_id?: string;
      cf_subscription_id?: string | number;
      subscription_status?: string;
      next_schedule_date?: string;
    };
    subscription_details?: {
      subscription_id?: string;
      cf_subscription_id?: string | number;
      subscription_status?: string;
      next_schedule_date?: string;
    };
    authorization_details?: {
      authorization_status?: string;
    };
    authorisation_details?: {
      authorisation_status?: string;
    };
  };
}

export async function GET() {
  return NextResponse.json({ ok: true, endpoint: "cashfree-webhook" });
}

export async function HEAD() {
  return NextResponse.json({ ok: true, endpoint: "cashfree-webhook" });
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();

    if (!rawBody.trim()) {
      return NextResponse.json({ received: true, test: true });
    }

    let payload: CashfreeWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as CashfreeWebhookPayload;
    } catch {
      return NextResponse.json(
        { error: "Invalid webhook JSON payload" },
        { status: 400 },
      );
    }

    const eventType = (payload?.type ?? "").toUpperCase();
    const orderId = payload?.data?.order?.order_id;
    const subscriptionId =
      payload?.data?.subscription_details?.subscription_id ||
      payload?.data?.subscription?.subscription_id ||
      payload?.data?.subscription_id ||
      (payload?.data?.cf_subscription_id !== undefined &&
      payload?.data?.cf_subscription_id !== null
        ? String(payload.data.cf_subscription_id)
        : undefined);
    const paymentStatus = (
      payload?.data?.payment?.payment_status ??
      payload?.data?.payment_details?.payment_status ??
      ""
    ).toUpperCase();

    const isTestPingType =
      eventType === "WEBHOOK" ||
      eventType === "WEBHOOK_TEST" ||
      Boolean(payload?.data?.test_object);

    if (isTestPingType && !orderId && !subscriptionId && !paymentStatus) {
      return NextResponse.json({ received: true, test: true });
    }

    if (!process.env.CASHFREE_SECRET_KEY?.trim()) {
      return NextResponse.json(
        { error: "Cashfree webhook secret is not configured" },
        { status: 503 },
      );
    }

    const signature = req.headers.get("x-webhook-signature") ?? "";
    const timestamp = req.headers.get("x-webhook-timestamp") ?? "";

    const isValid = verifyCashfreeWebhookSignature(rawBody, timestamp, signature);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 },
      );
    }

    const rawEvent = payload as unknown as Prisma.InputJsonValue;

    const isSubscriptionEvent =
      Boolean(subscriptionId) &&
      (eventType.startsWith("SUBSCRIPTION_") ||
        Boolean(payload?.data?.subscription_details) ||
        Boolean(payload?.data?.subscription));

    if (isSubscriptionEvent && subscriptionId) {
      const subscriptionStatus = (
        payload?.data?.subscription_details?.subscription_status ??
        payload?.data?.subscription?.subscription_status ??
        payload?.data?.subscription_status ??
        ""
      ).toUpperCase();
      const nextScheduleDate =
        payload?.data?.subscription_details?.next_schedule_date ??
        payload?.data?.subscription?.next_schedule_date ??
        payload?.data?.next_schedule_date ??
        null;
      const authStatus = (
        payload?.data?.authorization_details?.authorization_status ??
        payload?.data?.authorisation_details?.authorisation_status ??
        ""
      ).toUpperCase();

      const [matchingPayment, matchingPlan] = await Promise.all([
        prisma.payment.findFirst({
          where: {
            OR: [{ subscriptionId }, { orderId: subscriptionId }],
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.userPlan.findFirst({
          where: { proSubscriptionId: subscriptionId },
        }),
      ]);

      const targetUserId = matchingPayment?.userId ?? matchingPlan?.userId;
      if (!targetUserId) {
        return NextResponse.json({
          received: true,
          ignored: "subscription_not_found",
        });
      }

      if (eventType === "SUBSCRIPTION_PAYMENT_SUCCESS") {
        await activateUserProSubscription(
          targetUserId,
          subscriptionId,
          subscriptionStatus || "ACTIVE",
          nextScheduleDate,
          rawEvent,
        );
        return NextResponse.json({
          received: true,
          subscriptionId,
          status: subscriptionStatus || "ACTIVE",
        });
      }

      if (
        eventType === "SUBSCRIPTION_PAYMENT_FAILED" ||
        eventType === "SUBSCRIPTION_PAYMENT_CANCELLED"
      ) {
        if (subscriptionStatus) {
          await syncUserProSubscriptionStatus(
            targetUserId,
            subscriptionId,
            subscriptionStatus,
            nextScheduleDate,
            rawEvent,
          );
        } else {
          const nextPaymentStatus =
            eventType === "SUBSCRIPTION_PAYMENT_CANCELLED"
              ? "CANCELLED"
              : "FAILED";
          await prisma.payment.updateMany({
            where: {
              OR: [{ subscriptionId }, { orderId: subscriptionId }],
              status: "PENDING",
            },
            data: {
              status: nextPaymentStatus,
              rawEvent,
            },
          });
        }
        return NextResponse.json({
          received: true,
          subscriptionId,
          status: subscriptionStatus || "PAYMENT_FAILED",
        });
      }

      const isPaidAuth =
        paymentStatus === "SUCCESS" ||
        paymentStatus === "PAID" ||
        authStatus === "APPROVED" ||
        authStatus === "SUCCESS";

      if (eventType === "SUBSCRIPTION_AUTH_STATUS") {
        const effectiveStatus =
          subscriptionStatus || (isPaidAuth ? "ACTIVE" : "INITIALIZED");
        if (
          effectiveStatus === "ACTIVE" ||
          effectiveStatus === "AUTHENTICATED" ||
          (effectiveStatus === "BANK_APPROVAL_PENDING" && isPaidAuth)
        ) {
          await activateUserProSubscription(
            targetUserId,
            subscriptionId,
            effectiveStatus,
            nextScheduleDate,
            rawEvent,
          );
        } else {
          await syncUserProSubscriptionStatus(
            targetUserId,
            subscriptionId,
            effectiveStatus,
            nextScheduleDate,
            rawEvent,
            { isPaid: isPaidAuth },
          );
        }
        return NextResponse.json({
          received: true,
          subscriptionId,
          status: effectiveStatus,
        });
      }

      const effectiveStatus =
        subscriptionStatus || (isPaidAuth ? "ACTIVE" : "INITIALIZED");
      await syncUserProSubscriptionStatus(
        targetUserId,
        subscriptionId,
        effectiveStatus,
        nextScheduleDate,
        rawEvent,
        { isPaid: isPaidAuth },
      );

      return NextResponse.json({
        received: true,
        subscriptionId,
        status: effectiveStatus,
      });
    }

    if (!orderId) {
      return NextResponse.json({ received: true, ignored: "missing_order_id" });
    }

    const cfOrderId = payload?.data?.order?.cf_order_id;
    const orderStatus = (payload?.data?.order?.order_status ?? "").toUpperCase();

    const existingPayment = await prisma.payment.findUnique({
      where: { orderId },
    });

    if (!existingPayment) {
      return NextResponse.json({ received: true, ignored: "order_not_found" });
    }

    const isSuccess =
      eventType === "PAYMENT_SUCCESS_WEBHOOK" ||
      paymentStatus === "SUCCESS" ||
      orderStatus === "PAID";

    const isFailure =
      eventType === "PAYMENT_FAILED_WEBHOOK" ||
      eventType === "PAYMENT_USER_DROPPED_WEBHOOK" ||
      paymentStatus === "FAILED" ||
      paymentStatus === "USER_DROPPED" ||
      paymentStatus === "CANCELLED";

    if (isSuccess) {
      if (existingPayment.productType === "BYOK_LIFETIME") {
        await unlockUserByok(
          existingPayment.userId,
          orderId,
          cfOrderId,
          rawEvent,
        );
      } else {
        await upgradeUserToPro(
          existingPayment.userId,
          orderId,
          cfOrderId,
          rawEvent,
        );
      }
      return NextResponse.json({ received: true, status: "PAID" });
    }

    if (isFailure && existingPayment.status === "PENDING") {
      await prisma.payment.update({
        where: { orderId },
        data: {
          status:
            paymentStatus === "CANCELLED" || paymentStatus === "USER_DROPPED"
              ? "CANCELLED"
              : "FAILED",
          ...(cfOrderId !== undefined && cfOrderId !== null
            ? { cfOrderId: String(cfOrderId) }
            : {}),
          rawEvent,
        },
      });
      return NextResponse.json({ received: true, status: "FAILED" });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[cashfree/webhook] Error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }
}

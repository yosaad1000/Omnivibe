import { NextResponse } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  upgradeUserToPro,
  verifyCashfreeWebhookSignature,
} from "@/lib/cashfree";

interface CashfreeWebhookPayload {
  type?: string;
  data?: {
    order?: {
      order_id?: string;
      cf_order_id?: string | number;
      order_status?: string;
    };
    payment?: {
      cf_payment_id?: string | number;
      payment_status?: string;
    };
  };
}

export async function POST(req: Request) {
  try {
    if (!process.env.CASHFREE_SECRET_KEY?.trim()) {
      return NextResponse.json(
        { error: "Cashfree webhook secret is not configured" },
        { status: 503 },
      );
    }

    const rawBody = await req.text();
    const signature = req.headers.get("x-webhook-signature") ?? "";
    const timestamp = req.headers.get("x-webhook-timestamp") ?? "";

    const isValid = verifyCashfreeWebhookSignature(rawBody, timestamp, signature);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 },
      );
    }

    const payload = JSON.parse(rawBody) as CashfreeWebhookPayload;
    const eventType = (payload.type ?? "").toUpperCase();
    const orderId = payload.data?.order?.order_id;
    const cfOrderId = payload.data?.order?.cf_order_id;
    const orderStatus = (payload.data?.order?.order_status ?? "").toUpperCase();
    const paymentStatus = (payload.data?.payment?.payment_status ?? "").toUpperCase();

    if (!orderId) {
      // Cashfree dashboard test pings may not include an order_id.
      return NextResponse.json({ received: true });
    }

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

    const rawEvent = payload as unknown as Prisma.InputJsonValue;

    if (isSuccess) {
      await upgradeUserToPro(
        existingPayment.userId,
        orderId,
        cfOrderId,
        rawEvent,
      );
      return NextResponse.json({ received: true, status: "PAID" });
    }

    if (isFailure && existingPayment.status === "PENDING") {
      await prisma.payment.update({
        where: { orderId },
        data: {
          status: "FAILED",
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

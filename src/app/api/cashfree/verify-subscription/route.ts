import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getUserEntitlement } from "@/lib/usage";
import {
  activateUserProSubscription,
  fetchCashfreeSubscription,
  getProMonthlyPriceInr,
  isCashfreeConfigured,
  syncUserProSubscriptionStatus,
} from "@/lib/cashfree";

export async function GET(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const subscriptionId = searchParams.get("subscription_id")?.trim();

    if (!subscriptionId) {
      return NextResponse.json(
        { error: "Missing subscription_id parameter" },
        { status: 400 },
      );
    }

    const [matchingPlan, matchingPayment] = await Promise.all([
      prisma.userPlan.findFirst({
        where: {
          userId,
          proSubscriptionId: subscriptionId,
        },
      }),
      prisma.payment.findFirst({
        where: {
          userId,
          OR: [{ subscriptionId }, { orderId: subscriptionId }],
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    if (!matchingPlan && !matchingPayment) {
      return NextResponse.json(
        { error: "Subscription not found" },
        { status: 404 },
      );
    }

    if (!isCashfreeConfigured()) {
      return NextResponse.json(
        {
          error: "Cashfree credentials are not configured on the server.",
        },
        { status: 503 },
      );
    }

    const cfSub = await fetchCashfreeSubscription(subscriptionId);
    const subscriptionStatus = (
      cfSub.subscription_status ?? "INITIALIZED"
    ).toUpperCase();
    const authStatus = (
      cfSub.authorisation_details?.authorisation_status ?? ""
    ).toUpperCase();
    const authPaymentStatus = (
      cfSub.authorisation_details?.payment_status ?? ""
    ).toUpperCase();

    const hasPaidAuth =
      authStatus === "APPROVED" ||
      authStatus === "SUCCESS" ||
      authPaymentStatus === "SUCCESS" ||
      authPaymentStatus === "PAID";

    const isActivated =
      subscriptionStatus === "ACTIVE" ||
      (subscriptionStatus === "BANK_APPROVAL_PENDING" && hasPaidAuth);

    const rawEvent = cfSub as unknown as Prisma.InputJsonValue;
    const nextScheduleDate = cfSub.next_schedule_date ?? null;

    if (isActivated) {
      await activateUserProSubscription(
        userId,
        subscriptionId,
        subscriptionStatus,
        nextScheduleDate,
        rawEvent,
      );
    } else {
      await syncUserProSubscriptionStatus(
        userId,
        subscriptionId,
        subscriptionStatus,
        nextScheduleDate,
        rawEvent,
        { isPaid: hasPaidAuth },
      );
    }

    const entitlement = await getUserEntitlement(userId);
    const amount = matchingPayment?.amount ?? getProMonthlyPriceInr();
    const currency = matchingPayment?.currency ?? "INR";

    const isPendingStatus =
      subscriptionStatus === "INITIALIZED" ||
      subscriptionStatus === "PENDING" ||
      (subscriptionStatus === "BANK_APPROVAL_PENDING" && !hasPaidAuth);

    const status = isActivated
      ? "PAID"
      : isPendingStatus
        ? "PENDING"
        : subscriptionStatus;

    return NextResponse.json({
      status,
      subscriptionStatus,
      plan: entitlement.plan,
      byokUnlocked: entitlement.byokUnlocked,
      subscriptionId,
      amount,
      currency,
      currentPeriodEnd: entitlement.proCurrentPeriodEnd
        ? entitlement.proCurrentPeriodEnd.toISOString()
        : null,
    });
  } catch (error) {
    console.error("[cashfree/verify-subscription] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to verify subscription";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

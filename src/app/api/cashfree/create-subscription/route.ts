import crypto from "crypto";
import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";
import { getUserEntitlement } from "@/lib/usage";
import {
  createCashfreeSubscription,
  getCashfreeEnv,
  getProMonthlyPriceInr,
  isCashfreeConfigured,
  resolveAppUrl,
} from "@/lib/cashfree";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entitlement = await getUserEntitlement(userId);
    if (entitlement.hasActivePro) {
      return NextResponse.json({ alreadyPro: true });
    }

    if (!isCashfreeConfigured()) {
      return NextResponse.json(
        {
          error:
            "Cashfree credentials are not configured. Set CASHFREE_APP_ID and CASHFREE_SECRET_KEY in your environment.",
        },
        { status: 503 },
      );
    }

    const user = await currentUser().catch(() => null);
    const email = user?.emailAddresses?.[0]?.emailAddress ?? null;
    const phone = user?.phoneNumbers?.[0]?.phoneNumber ?? null;
    const name =
      [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
      user?.username ||
      "Omnivibe User";

    const amount = getProMonthlyPriceInr();
    const currency = "INR";
    const env = getCashfreeEnv();
    const appUrl = resolveAppUrl(req);
    const subscriptionId = `omni_sub_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const returnUrl = `${appUrl}/pricing/return?subscription_id={subscription_id}&type=subscription`;

    const cfSub = await createCashfreeSubscription({
      subscriptionId,
      customerEmail: email,
      customerPhone: phone,
      customerName: name,
      returnUrl,
    });

    if (!cfSub.subscription_session_id) {
      return NextResponse.json(
        { error: "Cashfree did not return a subscription session ID." },
        { status: 502 },
      );
    }

    const resolvedSubscriptionId = cfSub.subscription_id || subscriptionId;

    await prisma.$transaction(async (tx) => {
      await tx.userPlan.upsert({
        where: { userId },
        create: {
          userId,
          plan: "FREE",
          proSubscriptionId: resolvedSubscriptionId,
          proSubscriptionStatus: "INITIALIZED",
        },
        update: {
          proSubscriptionId: resolvedSubscriptionId,
          proSubscriptionStatus: "INITIALIZED",
        },
      });

      await tx.payment.create({
        data: {
          orderId: resolvedSubscriptionId,
          subscriptionId: resolvedSubscriptionId,
          cfOrderId:
            cfSub.cf_subscription_id !== undefined &&
            cfSub.cf_subscription_id !== null
              ? String(cfSub.cf_subscription_id)
              : null,
          paymentSessionId: cfSub.subscription_session_id,
          userId,
          amount,
          currency,
          status: "PENDING",
          plan: "PRO",
          productType: "PRO_MONTHLY",
        },
      });
    });

    return NextResponse.json({
      subscriptionId: resolvedSubscriptionId,
      subscriptionSessionId: cfSub.subscription_session_id,
      amount,
      currency,
      env,
    });
  } catch (error) {
    console.error("[cashfree/create-subscription] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to create Cashfree subscription";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

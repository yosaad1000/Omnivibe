import crypto from "crypto";
import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";
import { getUserEntitlement } from "@/lib/usage";
import {
  createCashfreeOrder,
  getByokPriceInr,
  getCashfreeEnv,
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
    if (entitlement.byokUnlocked) {
      return NextResponse.json({ alreadyUnlocked: true });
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

    const amount = getByokPriceInr();
    const currency = "INR";
    const env = getCashfreeEnv();
    const appUrl = resolveAppUrl(req);
    const orderId = `omni_byok_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

    const returnUrl = `${appUrl}/pricing/return?order_id={order_id}&type=byok`;
    const notifyUrl = `${appUrl}/api/cashfree/webhook`;

    const cfOrder = await createCashfreeOrder({
      orderId,
      amount,
      currency,
      customerId: userId,
      customerEmail: email,
      customerPhone: phone,
      customerName: name,
      returnUrl,
      notifyUrl,
      orderNote: "Omnivibe Lifetime BYOK Unlock",
    });

    if (!cfOrder.payment_session_id) {
      return NextResponse.json(
        { error: "Cashfree did not return a payment session ID." },
        { status: 502 },
      );
    }

    const resolvedOrderId = cfOrder.order_id || orderId;

    await prisma.payment.create({
      data: {
        orderId: resolvedOrderId,
        cfOrderId:
          cfOrder.cf_order_id !== undefined && cfOrder.cf_order_id !== null
            ? String(cfOrder.cf_order_id)
            : null,
        paymentSessionId: cfOrder.payment_session_id,
        userId,
        amount,
        currency,
        status: "PENDING",
        plan: "FREE",
        productType: "BYOK_LIFETIME",
      },
    });

    return NextResponse.json({
      orderId: resolvedOrderId,
      paymentSessionId: cfOrder.payment_session_id,
      amount,
      currency,
      env,
    });
  } catch (error) {
    console.error("[cashfree/create-order] Error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to create Cashfree order";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

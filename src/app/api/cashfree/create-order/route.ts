import crypto from "crypto";
import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";
import { isUserPro } from "@/lib/usage";
import {
  createCashfreeOrder,
  getCashfreeEnv,
  getProPriceInr,
  isCashfreeConfigured,
} from "@/lib/cashfree";

function resolveAppUrl(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const resolved = (configured || new URL(req.url).origin).replace(/\/+$/, "");

  try {
    const parsed = new URL(resolved);
    if (parsed.host.toLowerCase() === "www.omnivibe.in") {
      return "https://omnivibe.in";
    }
  } catch {
    // Leave unparseable URL as-is
  }

  return resolved;
}

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const alreadyPro = await isUserPro(userId);
    if (alreadyPro) {
      return NextResponse.json({ alreadyPro: true });
    }

    if (!isCashfreeConfigured()) {
      return NextResponse.json(
        {
          error:
            "Cashfree Sandbox credentials are not configured. Set CASHFREE_APP_ID and CASHFREE_SECRET_KEY in your environment.",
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

    const amount = getProPriceInr();
    const currency = "INR";
    const env = getCashfreeEnv();
    const appUrl = resolveAppUrl(req);
    const orderId = `omni_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

    const returnUrl = `${appUrl}/pricing/return?order_id={order_id}`;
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
      orderNote: "Omnivibe Pro One-Time Upgrade",
    });

    if (!cfOrder.payment_session_id) {
      return NextResponse.json(
        { error: "Cashfree did not return a payment session ID." },
        { status: 502 },
      );
    }

    await prisma.payment.create({
      data: {
        orderId: cfOrder.order_id || orderId,
        cfOrderId:
          cfOrder.cf_order_id !== undefined && cfOrder.cf_order_id !== null
            ? String(cfOrder.cf_order_id)
            : null,
        paymentSessionId: cfOrder.payment_session_id,
        userId,
        amount,
        currency,
        status: "PENDING",
        plan: "PRO",
      },
    });

    return NextResponse.json({
      orderId: cfOrder.order_id || orderId,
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

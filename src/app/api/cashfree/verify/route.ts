import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getUserEntitlement } from "@/lib/usage";
import {
  fetchCashfreeOrder,
  isCashfreeConfigured,
  unlockUserByok,
  upgradeUserToPro,
} from "@/lib/cashfree";

export async function GET(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("order_id")?.trim();

    if (!orderId) {
      return NextResponse.json(
        { error: "Missing order_id parameter" },
        { status: 400 },
      );
    }

    const payment = await prisma.payment.findUnique({
      where: { orderId },
    });

    if (!payment || payment.userId !== userId) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 },
      );
    }

    if (payment.status === "PAID") {
      if (payment.productType === "BYOK_LIFETIME") {
        await unlockUserByok(userId, orderId, payment.cfOrderId);
      } else {
        await upgradeUserToPro(userId, orderId, payment.cfOrderId);
      }

      const entitlement = await getUserEntitlement(userId);
      return NextResponse.json({
        status: "PAID",
        plan: entitlement.plan,
        byokUnlocked: entitlement.byokUnlocked,
        productType: payment.productType,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
      });
    }

    if (!isCashfreeConfigured()) {
      return NextResponse.json(
        {
          error: "Cashfree credentials are not configured on the server.",
        },
        { status: 503 },
      );
    }

    const cfOrder = await fetchCashfreeOrder(orderId);
    const orderStatus = (cfOrder.order_status ?? "").toUpperCase();
    const rawEvent = cfOrder as unknown as Prisma.InputJsonValue;

    if (orderStatus === "PAID") {
      if (payment.productType === "BYOK_LIFETIME") {
        await unlockUserByok(userId, orderId, cfOrder.cf_order_id, rawEvent);
      } else {
        await upgradeUserToPro(userId, orderId, cfOrder.cf_order_id, rawEvent);
      }

      const entitlement = await getUserEntitlement(userId);
      return NextResponse.json({
        status: "PAID",
        plan: entitlement.plan,
        byokUnlocked: entitlement.byokUnlocked,
        productType: payment.productType,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
      });
    }

    let nextStatus = payment.status;
    if (orderStatus === "EXPIRED") {
      nextStatus = "EXPIRED";
    } else if (orderStatus === "TERMINATED" || orderStatus === "CANCELLED") {
      nextStatus = "CANCELLED";
    } else if (orderStatus === "FAILED") {
      nextStatus = "FAILED";
    }

    if (nextStatus !== payment.status && payment.status === "PENDING") {
      await prisma.payment.update({
        where: { orderId },
        data: {
          status: nextStatus,
          ...(cfOrder.cf_order_id !== undefined && cfOrder.cf_order_id !== null
            ? { cfOrderId: String(cfOrder.cf_order_id) }
            : {}),
          rawEvent,
        },
      });
    }

    const entitlement = await getUserEntitlement(userId);

    return NextResponse.json({
      status: nextStatus,
      plan: entitlement.plan,
      byokUnlocked: entitlement.byokUnlocked,
      productType: payment.productType,
      orderId: payment.orderId,
      amount: payment.amount,
      currency: payment.currency,
    });
  } catch (error) {
    console.error("[cashfree/verify] Error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to verify payment";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

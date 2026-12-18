import crypto from "crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export type CashfreeEnv = "sandbox" | "production";

export const CASHFREE_API_VERSION = "2023-08-01";
export const DEFAULT_PRO_PRICE_INR = 499;

export function getCashfreeEnv(): CashfreeEnv {
  const raw = (process.env.CASHFREE_ENV ?? process.env.NEXT_PUBLIC_CASHFREE_ENV ?? "sandbox")
    .trim()
    .toLowerCase();
  return raw === "production" ? "production" : "sandbox";
}

export function getCashfreeBaseUrl(): string {
  return getCashfreeEnv() === "production"
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";
}

export function getProPriceInr(): number {
  const raw = process.env.NEXT_PUBLIC_PRO_PRICE_INR;
  if (!raw) return DEFAULT_PRO_PRICE_INR;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_PRO_PRICE_INR;
  return Math.round(parsed);
}

export function isCashfreeConfigured(): boolean {
  return Boolean(
    process.env.CASHFREE_APP_ID?.trim() &&
      process.env.CASHFREE_SECRET_KEY?.trim(),
  );
}

function getCashfreeHeaders(): HeadersInit {
  const appId = process.env.CASHFREE_APP_ID?.trim();
  const secretKey = process.env.CASHFREE_SECRET_KEY?.trim();

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials are not configured");
  }

  return {
    "Content-Type": "application/json",
    "x-api-version": CASHFREE_API_VERSION,
    "x-client-id": appId,
    "x-client-secret": secretKey,
  };
}

export interface CreateCashfreeOrderInput {
  orderId: string;
  amount: number;
  currency?: string;
  customerId: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerName?: string | null;
  returnUrl: string;
  notifyUrl: string;
  orderNote?: string;
}

export interface CashfreeOrderResponse {
  cf_order_id?: string | number;
  order_id: string;
  order_status?: string;
  payment_session_id?: string;
  order_amount?: number;
  order_currency?: string;
  message?: string;
  code?: string;
  type?: string;
  [key: string]: unknown;
}

function sanitizeCustomerId(userId: string): string {
  const cleaned = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48);
  return cleaned || "customer";
}

function sanitizePhone(phone?: string | null): string {
  if (!phone) return "9999999999";
  const digits = phone.replace(/\D/g, "");
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return "9999999999";
}

export async function createCashfreeOrder(
  input: CreateCashfreeOrderInput,
): Promise<CashfreeOrderResponse> {
  const baseUrl = getCashfreeBaseUrl();
  const response = await fetch(`${baseUrl}/orders`, {
    method: "POST",
    headers: getCashfreeHeaders(),
    body: JSON.stringify({
      order_id: input.orderId,
      order_amount: input.amount,
      order_currency: input.currency ?? "INR",
      customer_details: {
        customer_id: sanitizeCustomerId(input.customerId),
        customer_email: input.customerEmail || "customer@omnivibe.local",
        customer_phone: sanitizePhone(input.customerPhone),
        customer_name: input.customerName || "Omnivibe User",
      },
      order_meta: {
        return_url: input.returnUrl,
        notify_url: input.notifyUrl,
      },
      order_note: input.orderNote ?? "Omnivibe Pro One-Time Upgrade",
    }),
    cache: "no-store",
  });

  const data = (await response.json().catch(() => ({}))) as CashfreeOrderResponse;

  if (!response.ok) {
    const errorMsg =
      typeof data?.message === "string" && data.message.trim().length > 0
        ? data.message
        : `Cashfree order creation failed (${response.status})`;
    throw new Error(errorMsg);
  }

  return data;
}

export async function fetchCashfreeOrder(
  orderId: string,
): Promise<CashfreeOrderResponse> {
  const baseUrl = getCashfreeBaseUrl();
  const response = await fetch(
    `${baseUrl}/orders/${encodeURIComponent(orderId)}`,
    {
      method: "GET",
      headers: getCashfreeHeaders(),
      cache: "no-store",
    },
  );

  const data = (await response.json().catch(() => ({}))) as CashfreeOrderResponse;

  if (!response.ok) {
    const errorMsg =
      typeof data?.message === "string" && data.message.trim().length > 0
        ? data.message
        : `Cashfree order fetch failed (${response.status})`;
    throw new Error(errorMsg);
  }

  return data;
}

export function verifyCashfreeWebhookSignature(
  rawBody: string,
  timestamp: string,
  signature: string,
): boolean {
  const secretKey = process.env.CASHFREE_SECRET_KEY?.trim();
  if (!secretKey || !timestamp || !signature) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", secretKey)
    .update(timestamp + rawBody)
    .digest("base64");

  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  const receivedBuffer = Buffer.from(signature, "utf8");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export async function upgradeUserToPro(
  userId: string,
  orderId: string,
  cfOrderId?: string | number | null,
  rawEvent?: Prisma.InputJsonValue,
) {
  const normalizedCfOrderId =
    cfOrderId !== undefined && cfOrderId !== null ? String(cfOrderId) : undefined;

  return await prisma.$transaction(async (tx) => {
    const existingPayment = await tx.payment.findUnique({
      where: { orderId },
    });

    if (existingPayment) {
      await tx.payment.update({
        where: { orderId },
        data: {
          status: "PAID",
          ...(normalizedCfOrderId ? { cfOrderId: normalizedCfOrderId } : {}),
          ...(rawEvent !== undefined ? { rawEvent } : {}),
        },
      });
    }

    const existingPlan = await tx.userPlan.findUnique({
      where: { userId },
    });

    const isNewlyUpgraded = existingPlan?.plan !== "PRO";

    const updatedPlan = await tx.userPlan.upsert({
      where: { userId },
      create: {
        userId,
        plan: "PRO",
        upgradedAt: new Date(),
        paymentId: existingPayment?.id ?? orderId,
      },
      update: {
        plan: "PRO",
        ...(isNewlyUpgraded ? { upgradedAt: new Date() } : {}),
        ...(existingPayment?.id
          ? { paymentId: existingPayment.id }
          : !existingPlan?.paymentId
            ? { paymentId: orderId }
            : {}),
      },
    });

    // Reset Usage row when transitioning to PRO so Pro credits apply immediately.
    if (isNewlyUpgraded) {
      await tx.usage.deleteMany({
        where: { key: userId },
      });
    }

    return {
      plan: updatedPlan,
      alreadyPro: !isNewlyUpgraded,
    };
  });
}

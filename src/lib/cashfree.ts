import crypto from "crypto";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export type CashfreeEnv = "sandbox" | "production";

export const CASHFREE_API_VERSION = "2023-08-01";
export const CASHFREE_SUBSCRIPTIONS_API_VERSION = "2025-01-01";
export const DEFAULT_PRO_MONTHLY_PRICE_INR = 799;
export const DEFAULT_BYOK_PRICE_INR = 999;
export const DEFAULT_PRO_PLAN_ID = "omnivibe_pro_monthly_799";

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

export function resolveAppUrl(req: Request): string {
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

function parsePositivePrice(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.round(parsed);
}

export function getProMonthlyPriceInr(): number {
  return parsePositivePrice(
    process.env.NEXT_PUBLIC_PRO_MONTHLY_PRICE_INR,
    DEFAULT_PRO_MONTHLY_PRICE_INR,
  );
}

export function getByokPriceInr(): number {
  return parsePositivePrice(
    process.env.NEXT_PUBLIC_BYOK_PRICE_INR,
    DEFAULT_BYOK_PRICE_INR,
  );
}

export function getProPlanId(): string {
  return process.env.CASHFREE_PRO_PLAN_ID?.trim() || DEFAULT_PRO_PLAN_ID;
}

export function isCashfreeConfigured(): boolean {
  return Boolean(
    process.env.CASHFREE_APP_ID?.trim() &&
      process.env.CASHFREE_SECRET_KEY?.trim(),
  );
}

function getCashfreeHeaders(apiVersion = CASHFREE_API_VERSION): HeadersInit {
  const appId = process.env.CASHFREE_APP_ID?.trim();
  const secretKey = process.env.CASHFREE_SECRET_KEY?.trim();

  if (!appId || !secretKey) {
    throw new Error("Cashfree credentials are not configured");
  }

  return {
    "Content-Type": "application/json",
    "x-api-version": apiVersion,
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

export interface CreateCashfreeSubscriptionInput {
  subscriptionId: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerName?: string | null;
  returnUrl: string;
}

export interface CashfreeSubscriptionResponse {
  cf_subscription_id?: string | number;
  subscription_id: string;
  subscription_session_id?: string;
  subscription_status?: string;
  next_schedule_date?: string;
  authorisation_details?: {
    authorisation_status?: string;
    payment_status?: string;
    [key: string]: unknown;
  };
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
    headers: getCashfreeHeaders(CASHFREE_API_VERSION),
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
      order_note: input.orderNote ?? "Omnivibe Lifetime BYOK Unlock",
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
      headers: getCashfreeHeaders(CASHFREE_API_VERSION),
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

export async function ensureCashfreeMonthlyPlan(): Promise<{
  planId: string;
  alreadyExists?: boolean;
}> {
  const baseUrl = getCashfreeBaseUrl();
  const planId = getProPlanId();
  const amount = getProMonthlyPriceInr();

  const response = await fetch(`${baseUrl}/plans`, {
    method: "POST",
    headers: getCashfreeHeaders(CASHFREE_SUBSCRIPTIONS_API_VERSION),
    body: JSON.stringify({
      plan_id: planId,
      plan_name: "Omnivibe Pro Monthly",
      plan_type: "PERIODIC",
      plan_currency: "INR",
      plan_recurring_amount: amount,
      plan_max_amount: amount,
      plan_intervals: 1,
      plan_interval_type: "MONTH",
    }),
    cache: "no-store",
  });

  const data = (await response.json().catch(() => ({}))) as {
    message?: string;
    code?: string;
    [key: string]: unknown;
  };

  if (response.ok) {
    return { planId };
  }

  const code = typeof data?.code === "string" ? data.code.toLowerCase() : "";
  const message =
    typeof data?.message === "string" ? data.message.toLowerCase() : "";

  if (
    response.status === 409 ||
    code.includes("already_exists") ||
    code.includes("duplicate") ||
    message.includes("already exists") ||
    message.includes("already present")
  ) {
    return { planId, alreadyExists: true };
  }

  const errorMsg =
    typeof data?.message === "string" && data.message.trim().length > 0
      ? data.message
      : `Cashfree plan creation failed (${response.status})`;
  throw new Error(errorMsg);
}

export async function createCashfreeSubscription(
  input: CreateCashfreeSubscriptionInput,
): Promise<CashfreeSubscriptionResponse> {
  await ensureCashfreeMonthlyPlan();

  const baseUrl = getCashfreeBaseUrl();
  const planId = getProPlanId();
  const amount = getProMonthlyPriceInr();

  const response = await fetch(`${baseUrl}/subscriptions`, {
    method: "POST",
    headers: getCashfreeHeaders(CASHFREE_SUBSCRIPTIONS_API_VERSION),
    body: JSON.stringify({
      subscription_id: input.subscriptionId,
      customer_details: {
        customer_email: input.customerEmail || "customer@omnivibe.local",
        customer_phone: sanitizePhone(input.customerPhone),
        customer_name: input.customerName || "Omnivibe User",
      },
      plan_details: {
        plan_id: planId,
      },
      authorization_details: {
        authorization_amount: amount,
        authorization_amount_refund: false,
        payment_methods: ["upi", "card", "enach"],
      },
      subscription_meta: {
        return_url: input.returnUrl,
        notification_channel: ["EMAIL"],
      },
    }),
    cache: "no-store",
  });

  const data = (await response
    .json()
    .catch(() => ({}))) as CashfreeSubscriptionResponse;

  if (!response.ok) {
    const errorMsg =
      typeof data?.message === "string" && data.message.trim().length > 0
        ? data.message
        : `Cashfree subscription creation failed (${response.status})`;
    throw new Error(errorMsg);
  }

  return data;
}

export async function fetchCashfreeSubscription(
  subscriptionId: string,
): Promise<CashfreeSubscriptionResponse> {
  const baseUrl = getCashfreeBaseUrl();
  const response = await fetch(
    `${baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
    {
      method: "GET",
      headers: getCashfreeHeaders(CASHFREE_SUBSCRIPTIONS_API_VERSION),
      cache: "no-store",
    },
  );

  const data = (await response
    .json()
    .catch(() => ({}))) as CashfreeSubscriptionResponse;

  if (!response.ok) {
    const errorMsg =
      typeof data?.message === "string" && data.message.trim().length > 0
        ? data.message
        : `Cashfree subscription fetch failed (${response.status})`;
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

function parseScheduleDate(
  nextScheduleDate?: string | Date | null,
): Date {
  if (nextScheduleDate instanceof Date && !Number.isNaN(nextScheduleDate.getTime())) {
    return nextScheduleDate;
  }
  if (typeof nextScheduleDate === "string" && nextScheduleDate.trim()) {
    const parsed = new Date(nextScheduleDate);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
}

export async function unlockUserByok(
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
          productType: "BYOK_LIFETIME",
          ...(normalizedCfOrderId ? { cfOrderId: normalizedCfOrderId } : {}),
          ...(rawEvent !== undefined ? { rawEvent } : {}),
        },
      });
    }

    const existingPlan = await tx.userPlan.findUnique({
      where: { userId },
    });

    const alreadyUnlocked = Boolean(existingPlan?.byokUnlocked);
    const unlockedAt = existingPlan?.byokUnlockedAt ?? new Date();

    const updatedPlan = await tx.userPlan.upsert({
      where: { userId },
      create: {
        userId,
        plan: "FREE",
        byokUnlocked: true,
        byokUnlockedAt: unlockedAt,
        paymentId: existingPayment?.id ?? orderId,
      },
      update: {
        byokUnlocked: true,
        byokUnlockedAt: unlockedAt,
        ...(existingPayment?.id
          ? { paymentId: existingPayment.id }
          : !existingPlan?.paymentId
            ? { paymentId: orderId }
            : {}),
      },
    });

    return {
      plan: updatedPlan,
      alreadyUnlocked,
    };
  });
}

export async function activateUserProSubscription(
  userId: string,
  subscriptionId: string,
  status: string,
  nextScheduleDate?: string | Date | null,
  rawEvent?: Prisma.InputJsonValue,
) {
  const normalizedStatus = (status || "ACTIVE").toUpperCase();
  const periodEnd = parseScheduleDate(nextScheduleDate);

  return await prisma.$transaction(async (tx) => {
    const existingPayments = await tx.payment.findMany({
      where: {
        OR: [{ subscriptionId }, { orderId: subscriptionId }],
      },
      orderBy: { createdAt: "desc" },
    });

    if (existingPayments.length > 0) {
      await tx.payment.updateMany({
        where: {
          OR: [{ subscriptionId }, { orderId: subscriptionId }],
        },
        data: {
          status: "PAID",
          subscriptionId,
          ...(rawEvent !== undefined ? { rawEvent } : {}),
        },
      });
    }

    const existingPlan = await tx.userPlan.findUnique({
      where: { userId },
    });

    const wasActiveSameSub =
      existingPlan?.plan === "PRO" &&
      existingPlan?.proSubscriptionId === subscriptionId &&
      (existingPlan?.proSubscriptionStatus === "ACTIVE" ||
        existingPlan?.proSubscriptionStatus === "AUTHENTICATED" ||
        existingPlan?.proSubscriptionStatus === "BANK_APPROVAL_PENDING");

    const isNewlyActive = !wasActiveSameSub;
    const upgradedAt = isNewlyActive
      ? new Date()
      : (existingPlan?.upgradedAt ?? new Date());

    const updatedPlan = await tx.userPlan.upsert({
      where: { userId },
      create: {
        userId,
        plan: "PRO",
        upgradedAt,
        proSubscriptionId: subscriptionId,
        proSubscriptionStatus: normalizedStatus,
        proCurrentPeriodEnd: periodEnd,
        paymentId: existingPayments[0]?.id ?? subscriptionId,
      },
      update: {
        plan: "PRO",
        upgradedAt,
        proSubscriptionId: subscriptionId,
        proSubscriptionStatus: normalizedStatus,
        proCurrentPeriodEnd: periodEnd,
        ...(existingPayments[0]?.id
          ? { paymentId: existingPayments[0].id }
          : !existingPlan?.paymentId
            ? { paymentId: subscriptionId }
            : {}),
      },
    });

    if (isNewlyActive) {
      await tx.usage.deleteMany({
        where: { key: userId },
      });
    }

    return {
      plan: updatedPlan,
      alreadyPro: !isNewlyActive,
    };
  });
}

export async function syncUserProSubscriptionStatus(
  userId: string,
  subscriptionId: string,
  status: string,
  nextScheduleDate?: string | Date | null,
  rawEvent?: Prisma.InputJsonValue,
  options?: { isPaid?: boolean },
) {
  const normalizedStatus = (status || "INITIALIZED").toUpperCase();

  if (
    normalizedStatus === "ACTIVE" ||
    normalizedStatus === "AUTHENTICATED" ||
    (normalizedStatus === "BANK_APPROVAL_PENDING" && options?.isPaid)
  ) {
    return await activateUserProSubscription(
      userId,
      subscriptionId,
      normalizedStatus,
      nextScheduleDate,
      rawEvent,
    );
  }

  const downgradeStatuses = new Set([
    "CANCELLED",
    "CUSTOMER_CANCELLED",
    "EXPIRED",
    "COMPLETED",
  ]);
  const shouldDowngrade = downgradeStatuses.has(normalizedStatus);
  const parsedPeriodEnd =
    nextScheduleDate !== undefined && nextScheduleDate !== null
      ? parseScheduleDate(nextScheduleDate)
      : undefined;

  return await prisma.$transaction(async (tx) => {
    if (shouldDowngrade || normalizedStatus === "FAILED") {
      const paymentStatus =
        normalizedStatus === "EXPIRED"
          ? "EXPIRED"
          : normalizedStatus === "FAILED"
            ? "FAILED"
            : "CANCELLED";

      await tx.payment.updateMany({
        where: {
          OR: [{ subscriptionId }, { orderId: subscriptionId }],
          status: "PENDING",
        },
        data: {
          status: paymentStatus,
          ...(rawEvent !== undefined ? { rawEvent } : {}),
        },
      });
    }

    const updatedPlan = await tx.userPlan.upsert({
      where: { userId },
      create: {
        userId,
        plan: "FREE",
        proSubscriptionId: subscriptionId,
        proSubscriptionStatus: normalizedStatus,
        ...(parsedPeriodEnd ? { proCurrentPeriodEnd: parsedPeriodEnd } : {}),
      },
      update: {
        proSubscriptionId: subscriptionId,
        proSubscriptionStatus: normalizedStatus,
        ...(shouldDowngrade ? { plan: "FREE" } : {}),
        ...(parsedPeriodEnd ? { proCurrentPeriodEnd: parsedPeriodEnd } : {}),
      },
    });

    return {
      plan: updatedPlan,
      alreadyPro: false,
    };
  });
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

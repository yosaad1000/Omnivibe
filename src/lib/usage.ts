import { auth } from "@clerk/nextjs/server";
import { RateLimiterPrisma, RateLimiterRes } from "rate-limiter-flexible";

import { prisma } from "@/lib/db";

export const FREE_POINTS = 2;
export const PRO_POINTS = 100;
export const DURATION = 30 * 24 * 60 * 60; // 30 days in seconds
const GENERATION_COST = 1;

export type ByokProvider = "anthropic" | "gemini" | "openai";
export type ExecutionMode = "HOSTED_PRO" | "BYOK" | "HOSTED_FREE";

export interface UserPlanSnapshot {
  plan: "FREE" | "PRO";
  proSubscriptionStatus?: string | null;
  proCurrentPeriodEnd?: Date | null;
}

export function isProSubscriptionActive(
  userPlan: UserPlanSnapshot | null | undefined,
): boolean {
  if (!userPlan || userPlan.plan !== "PRO") {
    return false;
  }

  if (
    userPlan.proSubscriptionStatus &&
    userPlan.proSubscriptionStatus.toUpperCase() !== "ACTIVE"
  ) {
    return false;
  }

  if (
    userPlan.proCurrentPeriodEnd &&
    userPlan.proCurrentPeriodEnd <= new Date()
  ) {
    return false;
  }

  return true;
}

export interface UserEntitlement {
  plan: "FREE" | "PRO";
  upgradedAt: Date | null;
  hasActivePro: boolean;
  byokUnlocked: boolean;
  byokUnlockedAt: Date | null;
  hasByokKey: boolean;
  byokProvider: ByokProvider | null;
  byokKeyHint: string | null;
  proSubscriptionId: string | null;
  proSubscriptionStatus: string | null;
  proCurrentPeriodEnd: Date | null;
  canExportZip: boolean;
}

function normalizeByokProvider(raw: string | null | undefined): ByokProvider | null {
  if (raw === "anthropic" || raw === "gemini" || raw === "openai") {
    return raw;
  }
  return null;
}

export async function getUserEntitlement(
  userId: string,
): Promise<UserEntitlement> {
  const [userPlan, apiKey] = await Promise.all([
    prisma.userPlan.findUnique({
      where: { userId },
      select: {
        plan: true,
        upgradedAt: true,
        byokUnlocked: true,
        byokUnlockedAt: true,
        proSubscriptionId: true,
        proSubscriptionStatus: true,
        proCurrentPeriodEnd: true,
      },
    }),
    prisma.userApiKey.findUnique({
      where: { userId },
      select: {
        provider: true,
        keyHint: true,
      },
    }),
  ]);

  const hasActivePro = isProSubscriptionActive(userPlan);
  const byokUnlocked = Boolean(userPlan?.byokUnlocked);
  const hasByokKey = Boolean(apiKey);

  return {
    plan: hasActivePro ? "PRO" : "FREE",
    upgradedAt: userPlan?.upgradedAt ?? null,
    hasActivePro,
    byokUnlocked,
    byokUnlockedAt: userPlan?.byokUnlockedAt ?? null,
    hasByokKey,
    byokProvider: hasByokKey ? normalizeByokProvider(apiKey?.provider) : null,
    byokKeyHint: apiKey?.keyHint ?? null,
    proSubscriptionId: userPlan?.proSubscriptionId ?? null,
    proSubscriptionStatus: userPlan?.proSubscriptionStatus ?? null,
    proCurrentPeriodEnd: userPlan?.proCurrentPeriodEnd ?? null,
    canExportZip: hasActivePro || byokUnlocked,
  };
}

export async function isUserPro(userId: string): Promise<boolean> {
  const userPlan = await prisma.userPlan.findUnique({
    where: { userId },
    select: {
      plan: true,
      proSubscriptionStatus: true,
      proCurrentPeriodEnd: true,
    },
  });

  return isProSubscriptionActive(userPlan);
}

export async function getUserPlan(userId: string) {
  const entitlement = await getUserEntitlement(userId);
  return {
    plan: entitlement.plan,
    upgradedAt: entitlement.upgradedAt,
    byokUnlocked: entitlement.byokUnlocked,
  };
}

export async function getUsageTracker(userId?: string) {
  const resolvedUserId = userId ?? (await auth()).userId;
  const hasProAccess = resolvedUserId ? await isUserPro(resolvedUserId) : false;

  const usageTracker = new RateLimiterPrisma({
    storeClient: prisma,
    tableName: "Usage",
    points: hasProAccess ? PRO_POINTS : FREE_POINTS,
    duration: DURATION,
  });

  return { usageTracker, hasProAccess };
}

export async function consumeCreditsOrByok(
  userId?: string,
): Promise<{ executionMode: ExecutionMode }> {
  const resolvedUserId = userId ?? (await auth()).userId;

  if (!resolvedUserId) {
    throw new Error("User not authenticated");
  }

  const entitlement = await getUserEntitlement(resolvedUserId);

  if (entitlement.hasActivePro) {
    const proTracker = new RateLimiterPrisma({
      storeClient: prisma,
      tableName: "Usage",
      points: PRO_POINTS,
      duration: DURATION,
    });
    await proTracker.consume(resolvedUserId, GENERATION_COST);
    return { executionMode: "HOSTED_PRO" };
  }

  if (entitlement.byokUnlocked && entitlement.hasByokKey) {
    return { executionMode: "BYOK" };
  }

  const freeTracker = new RateLimiterPrisma({
    storeClient: prisma,
    tableName: "Usage",
    points: FREE_POINTS,
    duration: DURATION,
  });

  try {
    await freeTracker.consume(resolvedUserId, GENERATION_COST);
    return { executionMode: "HOSTED_FREE" };
  } catch (error) {
    const isRateLimited =
      error instanceof RateLimiterRes ||
      (typeof error === "object" &&
        error !== null &&
        !(error instanceof Error) &&
        "remainingPoints" in error);

    if (isRateLimited && entitlement.byokUnlocked && !entitlement.hasByokKey) {
      throw new Error("BYOK_KEY_REQUIRED");
    }

    throw error;
  }
}

export async function consumeCredits() {
  return await consumeCreditsOrByok();
}

export interface UsageStatusResult {
  plan: "FREE" | "PRO";
  upgradedAt: Date | null;
  hasActivePro: boolean;
  byokUnlocked: boolean;
  byokUnlockedAt: Date | null;
  hasByokKey: boolean;
  byokProvider: ByokProvider | null;
  byokKeyHint: string | null;
  canExportZip: boolean;
  proSubscriptionStatus: string | null;
  proCurrentPeriodEnd: Date | null;
  remainingPoints: number;
  consumedPoints: number;
  totalPoints: number;
  msBeforeNext: number;
}

export async function getUsageStatus(): Promise<UsageStatusResult> {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("User not authenticated");
  }

  const entitlement = await getUserEntitlement(userId);
  const totalPoints = entitlement.hasActivePro ? PRO_POINTS : FREE_POINTS;

  const usageTracker = new RateLimiterPrisma({
    storeClient: prisma,
    tableName: "Usage",
    points: totalPoints,
    duration: DURATION,
  });

  const result = await usageTracker.get(userId);

  if (!result) {
    return {
      plan: entitlement.plan,
      upgradedAt: entitlement.upgradedAt,
      hasActivePro: entitlement.hasActivePro,
      byokUnlocked: entitlement.byokUnlocked,
      byokUnlockedAt: entitlement.byokUnlockedAt,
      hasByokKey: entitlement.hasByokKey,
      byokProvider: entitlement.byokProvider,
      byokKeyHint: entitlement.byokKeyHint,
      canExportZip: entitlement.canExportZip,
      proSubscriptionStatus: entitlement.proSubscriptionStatus,
      proCurrentPeriodEnd: entitlement.proCurrentPeriodEnd,
      remainingPoints: totalPoints,
      consumedPoints: 0,
      totalPoints,
      msBeforeNext: DURATION * 1000,
    };
  }

  return {
    plan: entitlement.plan,
    upgradedAt: entitlement.upgradedAt,
    hasActivePro: entitlement.hasActivePro,
    byokUnlocked: entitlement.byokUnlocked,
    byokUnlockedAt: entitlement.byokUnlockedAt,
    hasByokKey: entitlement.hasByokKey,
    byokProvider: entitlement.byokProvider,
    byokKeyHint: entitlement.byokKeyHint,
    canExportZip: entitlement.canExportZip,
    proSubscriptionStatus: entitlement.proSubscriptionStatus,
    proCurrentPeriodEnd: entitlement.proCurrentPeriodEnd,
    remainingPoints: Math.max(0, result.remainingPoints),
    consumedPoints: result.consumedPoints,
    totalPoints,
    msBeforeNext: Math.max(0, result.msBeforeNext),
  };
}

import { auth } from "@clerk/nextjs/server";
import { RateLimiterPrisma } from "rate-limiter-flexible";

import { prisma } from "@/lib/db";

export const FREE_POINTS = 2;
export const PRO_POINTS = 100;
export const DURATION = 30 * 24 * 60 * 60; // 30 days in seconds
const GENERATION_COST = 1;

export async function isUserPro(userId: string): Promise<boolean> {
  const userPlan = await prisma.userPlan.findUnique({
    where: { userId },
    select: { plan: true },
  });

  return userPlan?.plan === "PRO";
}

export async function getUserPlan(userId: string) {
  const userPlan = await prisma.userPlan.findUnique({
    where: { userId },
    select: {
      plan: true,
      upgradedAt: true,
    },
  });

  return {
    plan: userPlan?.plan === "PRO" ? ("PRO" as const) : ("FREE" as const),
    upgradedAt: userPlan?.upgradedAt ?? null,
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

export async function consumeCredits() {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("User not authenticated");
  }

  const { usageTracker } = await getUsageTracker(userId);
  const result = await usageTracker.consume(userId, GENERATION_COST);
  return result;
}

export interface UsageStatusResult {
  plan: "FREE" | "PRO";
  upgradedAt: Date | null;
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

  const { plan, upgradedAt } = await getUserPlan(userId);
  const totalPoints = plan === "PRO" ? PRO_POINTS : FREE_POINTS;

  const usageTracker = new RateLimiterPrisma({
    storeClient: prisma,
    tableName: "Usage",
    points: totalPoints,
    duration: DURATION,
  });

  const result = await usageTracker.get(userId);

  if (!result) {
    return {
      plan,
      upgradedAt,
      remainingPoints: totalPoints,
      consumedPoints: 0,
      totalPoints,
      msBeforeNext: DURATION * 1000,
    };
  }

  return {
    plan,
    upgradedAt,
    remainingPoints: Math.max(0, result.remainingPoints),
    consumedPoints: result.consumedPoints,
    totalPoints,
    msBeforeNext: Math.max(0, result.msBeforeNext),
  };
}

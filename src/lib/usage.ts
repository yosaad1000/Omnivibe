import { auth } from "@clerk/nextjs/server";
import { RateLimiterPrisma } from "rate-limiter-flexible";

import { FREE_POINTS, GENERATION_COST, PRO_POINTS, USAGE_DURATION_SECONDS } from "@/lib/generation-policy";
import { prisma } from "@/lib/db";

export function createUsageTracker(isPro: boolean) {
  return new RateLimiterPrisma({
    storeClient: prisma,
    tableName: "Usage",
    points: isPro ? PRO_POINTS : FREE_POINTS,
    duration: USAGE_DURATION_SECONDS,
  });
}

export async function getUsageTracker() {
  const { has } = await auth();
  const hasProAccess = has({ plan: "pro" });
  return createUsageTracker(hasProAccess);
}

export async function consumeCredits() {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("User not authenticated");
  }

  const usageTracker = await getUsageTracker();
  const result = await usageTracker.consume(userId, GENERATION_COST);
  return result;
}

export async function refundCredits(userId: string, isPro: boolean) {
  const usageTracker = createUsageTracker(isPro);
  await usageTracker.reward(userId, GENERATION_COST);
}

export async function getUsageStatus() {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("User not authenticated");
  }

  const usageTracker = await getUsageTracker();
  const result = await usageTracker.get(userId);
  return result;
}

export function isOutOfCredits(error: unknown) {
  return typeof error === "object" && error !== null && "msBeforeNext" in error && "remainingPoints" in error;
}

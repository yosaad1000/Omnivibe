import { prisma } from "@/lib/db";
import { refundCredits } from "@/lib/usage";

export async function refundOnce(args: {
  eventId: string;
  userId?: string;
  projectId: string;
  isPro: boolean;
}) {
  if (!args.eventId || !args.userId) return false;

  try {
    await prisma.creditRefund.create({
      data: {
        eventId: args.eventId,
        userId: args.userId,
        projectId: args.projectId,
      },
    });
  } catch (error) {
    if (isUnique(error)) return false;
    throw error;
  }

  try {
    await refundCredits(args.userId, args.isPro);
    return true;
  } catch (error) {
    await prisma.creditRefund.delete({ where: { eventId: args.eventId } }).catch(() => undefined);
    throw error;
  }
}

function isUnique(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: string }).code === "P2002";
}

import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";
import { encryptSecret, maskApiKey } from "@/lib/crypto";
import { getUserEntitlement, type ByokProvider } from "@/lib/usage";

const ALLOWED_PROVIDERS = new Set<ByokProvider>([
  "anthropic",
  "gemini",
  "openai",
]);

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entitlement = await getUserEntitlement(userId);
    return NextResponse.json({
      byokUnlocked: entitlement.byokUnlocked,
      hasKey: entitlement.hasByokKey,
      provider: entitlement.byokProvider,
      keyHint: entitlement.byokKeyHint,
    });
  } catch (error) {
    console.error("[byok/GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to load BYOK settings" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const entitlement = await getUserEntitlement(userId);
    if (!entitlement.byokUnlocked) {
      return NextResponse.json(
        {
          error:
            "Lifetime BYOK unlock is required before saving an API key.",
        },
        { status: 403 },
      );
    }

    const body = (await req.json().catch(() => null)) as {
      provider?: unknown;
      apiKey?: unknown;
    } | null;

    const provider =
      typeof body?.provider === "string"
        ? (body.provider.trim().toLowerCase() as ByokProvider)
        : null;
    const rawApiKey = typeof body?.apiKey === "string" ? body.apiKey.trim() : "";

    if (!provider || !ALLOWED_PROVIDERS.has(provider)) {
      return NextResponse.json(
        { error: "Unsupported provider. Choose anthropic, gemini, or openai." },
        { status: 400 },
      );
    }

    if (rawApiKey.length < 10 || rawApiKey.length > 512 || /\s/.test(rawApiKey)) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid API key (at least 10 characters with no spaces).",
        },
        { status: 400 },
      );
    }

    const encryptedKey = encryptSecret(rawApiKey);
    const keyHint = maskApiKey(rawApiKey);

    await prisma.userApiKey.upsert({
      where: { userId },
      create: {
        userId,
        provider,
        encryptedKey,
        keyHint,
      },
      update: {
        provider,
        encryptedKey,
        keyHint,
      },
    });

    return NextResponse.json({
      hasKey: true,
      provider,
      keyHint,
    });
  } catch (error) {
    console.error("[byok/POST] Error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to save BYOK API key";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.userApiKey.deleteMany({
      where: { userId },
    });

    return NextResponse.json({ hasKey: false });
  } catch (error) {
    console.error("[byok/DELETE] Error:", error);
    return NextResponse.json(
      { error: "Failed to remove BYOK API key" },
      { status: 500 },
    );
  }
}

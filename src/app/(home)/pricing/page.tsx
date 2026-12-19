"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { load } from "@cashfreepayments/cashfree-js";
import { useClerk, useUser } from "@clerk/nextjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightIcon,
  CheckIcon,
  CrownIcon,
  EyeIcon,
  EyeOffIcon,
  FlaskConicalIcon,
  KeyRoundIcon,
  Loader2Icon,
  LockIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";

import { useTRPC } from "@/trpc/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ByokProvider = "anthropic" | "gemini" | "openai";

const CASHFREE_PUBLIC_ENV =
  process.env.NEXT_PUBLIC_CASHFREE_ENV?.trim().toLowerCase() === "production"
    ? "production"
    : "sandbox";

const PRO_MONTHLY_PRICE_INR = (() => {
  const raw = Number(process.env.NEXT_PUBLIC_PRO_MONTHLY_PRICE_INR);
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 799;
})();

const BYOK_PRICE_INR = (() => {
  const raw = Number(process.env.NEXT_PUBLIC_BYOK_PRICE_INR);
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 999;
})();

const FREE_FEATURES = [
  "2 hosted AI 3D generations every 30 days",
  "Interactive Three.js & React Three Fiber previews",
  "In-browser multi-file source code viewer",
  "Responsive Tailwind & Shadcn UI layouts",
];

const PRO_FEATURES = [
  "100 hosted AI 3D generations every month",
  "No API key required — platform model included",
  "1-click full project ZIP source code export",
  "Immediate credit reset upon subscription activation",
];

const BYOK_FEATURES = [
  "Bring your own Anthropic, Gemini, or OpenAI key",
  "Unlimited AI generations billed directly by your provider",
  "1-click full project ZIP source code export",
  "One-time lifetime unlock — no recurring platform fee",
];

const PROVIDER_LABELS: Record<ByokProvider, { name: string; model: string; placeholder: string }> = {
  anthropic: {
    name: "Anthropic",
    model: "claude-haiku-4-5",
    placeholder: "sk-ant-api03-...",
  },
  gemini: {
    name: "Google Gemini",
    model: "gemini-2.5-flash",
    placeholder: "AIza...",
  },
  openai: {
    name: "OpenAI",
    model: "gpt-4o-mini",
    placeholder: "sk-proj-...",
  },
};

interface ByokStatusResponse {
  byokUnlocked: boolean;
  hasKey: boolean;
  provider: ByokProvider | null;
  keyHint: string | null;
}

const Page = () => {
  const trpc = useTRPC();
  const clerk = useClerk();
  const { isSignedIn } = useUser();
  const queryClient = useQueryClient();

  const [checkoutTarget, setCheckoutTarget] = useState<"pro" | "byok" | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [provider, setProvider] = useState<ByokProvider>("anthropic");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [isSavingKey, setIsSavingKey] = useState(false);
  const [isDeletingKey, setIsDeletingKey] = useState(false);
  const [byokError, setByokError] = useState<string | null>(null);
  const [byokStatus, setByokStatus] = useState<ByokStatusResponse | null>(null);

  const { data: usage, isLoading: isUsageLoading } = useQuery({
    ...trpc.usage.status.queryOptions(),
    enabled: !!isSignedIn,
  });

  const hasActivePro = Boolean(usage?.hasActivePro || usage?.plan === "PRO");
  const byokUnlocked = Boolean(
    byokStatus?.byokUnlocked || usage?.byokUnlocked,
  );
  const hasSavedKey = Boolean(byokStatus?.hasKey ?? usage?.hasByokKey);
  const savedProvider = byokStatus?.provider ?? usage?.byokProvider ?? null;
  const savedKeyHint = byokStatus?.keyHint ?? usage?.byokKeyHint ?? null;
  const isSandbox = CASHFREE_PUBLIC_ENV !== "production";

  useEffect(() => {
    if (!isSignedIn) {
      setByokStatus(null);
      return;
    }

    let cancelled = false;
    fetch("/api/byok", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as ByokStatusResponse;
      })
      .then((data) => {
        if (cancelled || !data) return;
        setByokStatus(data);
        if (data.provider) {
          setProvider(data.provider);
        }
      })
      .catch(() => {
        // Usage query provides fallback entitlement status
      });

    return () => {
      cancelled = true;
    };
  }, [isSignedIn]);

  const handleProSubscriptionCheckout = async () => {
    setErrorMessage(null);

    if (!isSignedIn) {
      clerk.openSignIn();
      return;
    }

    setCheckoutTarget("pro");
    try {
      const response = await fetch("/api/cashfree/create-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg =
          typeof data?.error === "string"
            ? data.error
            : "Unable to start subscription checkout. Please try again.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      if (data?.alreadyPro) {
        await queryClient.invalidateQueries(trpc.usage.status.queryOptions());
        toast.success("Your account already has an active Omnivibe Pro plan.");
        return;
      }

      if (!data?.subscriptionSessionId) {
        const msg = "Subscription session could not be created.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      const mode = data.env === "production" ? "production" : "sandbox";
      const cashfree = await load({ mode });

      if (!cashfree) {
        const msg = "Failed to initialize Cashfree Checkout SDK.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      const result = await cashfree.subscriptionsCheckout({
        subsSessionId: data.subscriptionSessionId,
        redirectTarget: "_self",
      });

      if (result?.error) {
        const msg =
          result.error.message || "Subscription checkout was interrupted.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Something went wrong while starting subscription checkout.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setCheckoutTarget(null);
    }
  };

  const handleByokCheckout = async () => {
    setErrorMessage(null);

    if (!isSignedIn) {
      clerk.openSignIn();
      return;
    }

    setCheckoutTarget("byok");
    try {
      const response = await fetch("/api/cashfree/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg =
          typeof data?.error === "string"
            ? data.error
            : "Unable to start checkout. Please try again.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      if (data?.alreadyUnlocked) {
        await queryClient.invalidateQueries(trpc.usage.status.queryOptions());
        toast.success("Lifetime BYOK is already unlocked on your account.");
        return;
      }

      if (!data?.paymentSessionId) {
        const msg = "Payment session could not be created.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      const mode = data.env === "production" ? "production" : "sandbox";
      const cashfree = await load({ mode });

      if (!cashfree) {
        const msg = "Failed to initialize Cashfree Checkout SDK.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      const result = await cashfree.checkout({
        paymentSessionId: data.paymentSessionId,
        redirectTarget: "_self",
      });

      if (result?.error) {
        const msg =
          result.error.message || "Checkout was interrupted or cancelled.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Something went wrong while starting checkout.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setCheckoutTarget(null);
    }
  };

  const handleSaveByokKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setByokError(null);

    if (!apiKeyInput.trim()) {
      setByokError("Please paste an API key before saving.");
      return;
    }

    setIsSavingKey(true);
    try {
      const response = await fetch("/api/byok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: apiKeyInput.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const msg =
          typeof data?.error === "string"
            ? data.error
            : "Failed to save API key.";
        setByokError(msg);
        toast.error(msg);
        return;
      }

      setByokStatus({
        byokUnlocked: true,
        hasKey: true,
        provider: data.provider,
        keyHint: data.keyHint,
      });
      setApiKeyInput("");
      setShowApiKey(false);
      await queryClient.invalidateQueries(trpc.usage.status.queryOptions());
      toast.success("API key encrypted and saved.");
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to save API key.";
      setByokError(msg);
      toast.error(msg);
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleDeleteByokKey = async () => {
    setByokError(null);
    setIsDeletingKey(true);
    try {
      const response = await fetch("/api/byok", {
        method: "DELETE",
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const msg =
          typeof data?.error === "string"
            ? data.error
            : "Failed to remove API key.";
        setByokError(msg);
        toast.error(msg);
        return;
      }

      setByokStatus((prev) => ({
        byokUnlocked: prev?.byokUnlocked ?? byokUnlocked,
        hasKey: false,
        provider: null,
        keyHint: null,
      }));
      await queryClient.invalidateQueries(trpc.usage.status.queryOptions());
      toast.success("Saved API key removed.");
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to remove API key.";
      setByokError(msg);
      toast.error(msg);
    } finally {
      setIsDeletingKey(false);
    }
  };

  return (
    <div className="flex flex-col max-w-6xl mx-auto w-full pb-20">
      <section className="space-y-6 pt-[14vh] 2xl:pt-32">
        <div className="flex flex-col items-center gap-3">
          <Image
            src="/logo.svg"
            alt="Omnivibe"
            width={48}
            height={48}
            className="hidden md:block"
          />
          <div className="flex flex-wrap items-center justify-center gap-2">
            {isSandbox && (
              <Badge
                variant="outline"
                className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
              >
                <FlaskConicalIcon className="size-3" />
                Sandbox Mode — Test Payments Only
              </Badge>
            )}
            {hasActivePro && (
              <Badge className="gap-1.5 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/20">
                <CrownIcon className="size-3" />
                Pro Monthly Active
              </Badge>
            )}
            {byokUnlocked && (
              <Badge
                variant="secondary"
                className="gap-1.5 border border-primary/30 bg-primary/10 text-primary"
              >
                <KeyRoundIcon className="size-3" />
                Lifetime BYOK Unlocked
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-2 text-center">
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight">
            Choose how you build 3D websites
          </h1>
          <p className="text-muted-foreground text-sm md:text-base max-w-2xl mx-auto">
            Start free with hosted credits, subscribe monthly for 100 managed
            generations, or unlock Lifetime BYOK once to run unlimited
            generations on your own API key.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="max-w-2xl mx-auto rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive text-center"
          >
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4 items-stretch">
          {/* Free Tier */}
          <Card className="flex flex-col justify-between shadow-none">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-xl">Free</CardTitle>
                {isSignedIn &&
                  !hasActivePro &&
                  !byokUnlocked &&
                  !isUsageLoading && (
                    <Badge variant="secondary">Current Plan</Badge>
                  )}
              </div>
              <CardDescription>
                Explore Omnivibe and build your first interactive 3D scenes.
              </CardDescription>
              <div className="pt-4 flex items-baseline gap-1">
                <span className="text-4xl font-bold">₹0</span>
                <span className="text-sm text-muted-foreground">forever</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="space-y-2.5 text-sm">
                {FREE_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <CheckIcon className="size-4 text-primary shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Button asChild variant="outline" className="w-full">
                <Link href="/">
                  Go to Builder <ArrowRightIcon className="size-4" />
                </Link>
              </Button>
            </CardFooter>
          </Card>

          {/* Pro Monthly Tier */}
          <Card className="flex flex-col justify-between border-primary/60 shadow-none relative">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-xl flex items-center gap-2">
                  <CrownIcon className="size-5 text-primary" />
                  Pro Monthly
                </CardTitle>
                <Badge className="gap-1">
                  <SparklesIcon className="size-3" />
                  {hasActivePro ? "Active" : "Managed"}
                </Badge>
              </div>
              <CardDescription>
                Hosted AI credits and 1-click ZIP exports without managing keys.
              </CardDescription>
              <div className="pt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold">
                  ₹{PRO_MONTHLY_PRICE_INR}
                </span>
                <span className="text-sm text-muted-foreground">/ month</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="space-y-2.5 text-sm">
                {PRO_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <CheckIcon className="size-4 text-primary shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter className="flex flex-col gap-2">
              {hasActivePro ? (
                <div className="w-full space-y-2">
                  <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-center text-sm font-medium text-primary">
                    Pro Monthly Active
                    {usage?.proCurrentPeriodEnd
                      ? ` · Renews ${new Date(usage.proCurrentPeriodEnd).toLocaleDateString()}`
                      : ""}
                  </div>
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/">Open Dashboard</Link>
                  </Button>
                </div>
              ) : (
                <Button
                  className="w-full"
                  onClick={handleProSubscriptionCheckout}
                  disabled={
                    checkoutTarget !== null || (!!isSignedIn && isUsageLoading)
                  }
                >
                  {checkoutTarget === "pro" ? (
                    <>
                      <Loader2Icon className="size-4 animate-spin" />
                      Starting subscription...
                    </>
                  ) : (
                    <>
                      <CrownIcon className="size-4" />
                      Subscribe Pro — ₹{PRO_MONTHLY_PRICE_INR}/mo
                    </>
                  )}
                </Button>
              )}
              <p className="text-xs text-muted-foreground text-center">
                Recurring subscription via Cashfree
                {isSandbox ? " Sandbox" : ""}.
              </p>
            </CardFooter>
          </Card>

          {/* Lifetime BYOK Tier */}
          <Card className="flex flex-col justify-between shadow-none border-border">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-xl flex items-center gap-2">
                  <KeyRoundIcon className="size-5 text-primary" />
                  Lifetime BYOK
                </CardTitle>
                <Badge variant={byokUnlocked ? "default" : "secondary"}>
                  {byokUnlocked ? "Unlocked" : "One-Time"}
                </Badge>
              </div>
              <CardDescription>
                Pay once to connect your own LLM key with unlimited builds.
              </CardDescription>
              <div className="pt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold">₹{BYOK_PRICE_INR}</span>
                <span className="text-sm text-muted-foreground">one-time</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="space-y-2.5 text-sm">
                {BYOK_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <CheckIcon className="size-4 text-primary shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter className="flex flex-col gap-2">
              {byokUnlocked ? (
                <div className="w-full space-y-2">
                  <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-center text-sm font-medium text-primary">
                    Lifetime BYOK Unlocked
                  </div>
                  <Button asChild variant="outline" className="w-full">
                    <a href="#byok">Configure API Key</a>
                  </Button>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleByokCheckout}
                  disabled={
                    checkoutTarget !== null || (!!isSignedIn && isUsageLoading)
                  }
                >
                  {checkoutTarget === "byok" ? (
                    <>
                      <Loader2Icon className="size-4 animate-spin" />
                      Redirecting to Cashfree...
                    </>
                  ) : (
                    <>
                      <KeyRoundIcon className="size-4" />
                      Unlock Lifetime BYOK — ₹{BYOK_PRICE_INR}
                    </>
                  )}
                </Button>
              )}
              <p className="text-xs text-muted-foreground text-center">
                One-time payment via Cashfree
                {isSandbox ? " Sandbox" : ""}.
              </p>
            </CardFooter>
          </Card>
        </div>

        {/* BYOK API Key Settings Card */}
        <Card id="byok" className="shadow-none scroll-mt-24">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <CardTitle className="text-lg flex items-center gap-2">
                  <KeyRoundIcon className="size-5 text-primary" />
                  BYOK API Key Settings
                </CardTitle>
                <CardDescription>
                  Encrypt and store your Anthropic, Google Gemini, or OpenAI key
                  for unlimited generations.
                </CardDescription>
              </div>
              {byokUnlocked ? (
                <Badge
                  variant="outline"
                  className="gap-1.5 border-primary/30 bg-primary/10 text-primary"
                >
                  <ShieldCheckIcon className="size-3.5" />
                  AES-256-GCM Encrypted
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1.5">
                  <LockIcon className="size-3.5" />
                  Locked
                </Badge>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {!isSignedIn ? (
              <div className="rounded-lg border bg-muted/40 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Sign in to check your BYOK unlock status and manage your
                  provider API keys.
                </p>
                <Button size="sm" onClick={() => clerk.openSignIn()}>
                  Sign in
                </Button>
              </div>
            ) : !byokUnlocked ? (
              <div className="rounded-lg border bg-muted/40 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    Unlock Lifetime BYOK to connect your own key
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Supports Anthropic ({PROVIDER_LABELS.anthropic.model}),
                    Google Gemini ({PROVIDER_LABELS.gemini.model}), and OpenAI (
                    {PROVIDER_LABELS.openai.model}).
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={handleByokCheckout}
                  disabled={checkoutTarget !== null}
                >
                  {checkoutTarget === "byok" ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <KeyRoundIcon className="size-4" />
                  )}
                  Unlock — ₹{BYOK_PRICE_INR}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {hasSavedKey && (
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant="secondary">
                        {savedProvider
                          ? PROVIDER_LABELS[savedProvider].name
                          : "Configured"}
                      </Badge>
                      <span className="font-mono text-xs text-muted-foreground">
                        {savedKeyHint}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {hasActivePro
                          ? "(Pro Monthly credits are currently active first)"
                          : "(Active for all new generations)"}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleDeleteByokKey}
                      disabled={isDeletingKey || isSavingKey}
                      className="text-destructive hover:text-destructive"
                    >
                      {isDeletingKey ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2Icon className="size-3.5" />
                      )}
                      Remove Key
                    </Button>
                  </div>
                )}

                {byokError && (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  >
                    {byokError}
                  </div>
                )}

                <form
                  onSubmit={handleSaveByokKey}
                  className="grid grid-cols-1 md:grid-cols-[220px_1fr_auto] gap-3 items-end"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="byok-provider">AI Provider</Label>
                    <Select
                      value={provider}
                      onValueChange={(value) =>
                        setProvider(value as ByokProvider)
                      }
                      disabled={isSavingKey}
                    >
                      <SelectTrigger id="byok-provider" className="w-full">
                        <SelectValue placeholder="Select provider" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="anthropic">
                          Anthropic (Claude Haiku 4.5)
                        </SelectItem>
                        <SelectItem value="gemini">
                          Google Gemini (2.5 Flash)
                        </SelectItem>
                        <SelectItem value="openai">
                          OpenAI (GPT-4o mini)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="byok-api-key">
                      {hasSavedKey ? "Replace API Key" : "API Key"}
                    </Label>
                    <div className="relative">
                      <Input
                        id="byok-api-key"
                        type={showApiKey ? "text" : "password"}
                        value={apiKeyInput}
                        onChange={(e) => setApiKeyInput(e.target.value)}
                        placeholder={PROVIDER_LABELS[provider].placeholder}
                        autoComplete="off"
                        spellCheck={false}
                        disabled={isSavingKey}
                        className="pr-10 font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((prev) => !prev)}
                        aria-label={
                          showApiKey ? "Hide API key" : "Show API key"
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showApiKey ? (
                          <EyeOffIcon className="size-4" />
                        ) : (
                          <EyeIcon className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSavingKey || !apiKeyInput.trim()}
                  >
                    {isSavingKey ? (
                      <>
                        <Loader2Icon className="size-4 animate-spin" />
                        Saving...
                      </>
                    ) : hasSavedKey ? (
                      "Update Key"
                    ) : (
                      "Save Key"
                    )}
                  </Button>
                </form>

                <p className="text-xs text-muted-foreground">
                  Your API key is encrypted server-side with AES-256-GCM before
                  storage and is never sent back to the browser.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
};

export default Page;

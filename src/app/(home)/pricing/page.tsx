"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { load } from "@cashfreepayments/cashfree-js";
import { useClerk, useUser } from "@clerk/nextjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  CrownIcon,
  FlaskConicalIcon,
  Loader2Icon,
  SparklesIcon,
  ArrowRightIcon,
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

const CASHFREE_PUBLIC_ENV =
  process.env.NEXT_PUBLIC_CASHFREE_ENV?.trim().toLowerCase() === "production"
    ? "production"
    : "sandbox";

const PRO_PRICE_INR = (() => {
  const raw = Number(process.env.NEXT_PUBLIC_PRO_PRICE_INR);
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 499;
})();

const FREE_FEATURES = [
  "2 AI 3D website generations every 30 days",
  "Interactive Three.js & React Three Fiber previews",
  "In-browser multi-file source code viewer",
  "Responsive Tailwind & Shadcn UI layouts",
];

const PRO_FEATURES = [
  "100 AI 3D website generations every 30 days",
  "1-click full project ZIP source code export",
  "Immediate credit reset upon upgrade",
  "One-time payment — no recurring subscription",
];

const Page = () => {
  const trpc = useTRPC();
  const clerk = useClerk();
  const { isSignedIn } = useUser();
  const queryClient = useQueryClient();

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: usage, isLoading: isUsageLoading } = useQuery({
    ...trpc.usage.status.queryOptions(),
    enabled: !!isSignedIn,
  });

  const isPro = usage?.plan === "PRO";
  const isSandbox = CASHFREE_PUBLIC_ENV !== "production";

  const handleUpgrade = async () => {
    setErrorMessage(null);

    if (!isSignedIn) {
      clerk.openSignIn();
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/cashfree/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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

      if (data?.alreadyPro) {
        await queryClient.invalidateQueries(trpc.usage.status.queryOptions());
        toast.success("Your account already has Omnivibe Pro.");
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
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col max-w-4xl mx-auto w-full pb-16">
      <section className="space-y-6 pt-[14vh] 2xl:pt-36">
        <div className="flex flex-col items-center gap-3">
          <Image
            src="/logo.svg"
            alt="Omnivibe"
            width={48}
            height={48}
            className="hidden md:block"
          />
          {isSandbox && (
            <Badge
              variant="outline"
              className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
            >
              <FlaskConicalIcon className="size-3" />
              Sandbox Mode — Test Payments Only
            </Badge>
          )}
          {isPro && (
            <Badge className="gap-1.5 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/20">
              <CrownIcon className="size-3" />
              Pro Active
            </Badge>
          )}
        </div>

        <div className="space-y-2 text-center">
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight">
            Simple, one-time pricing
          </h1>
          <p className="text-muted-foreground text-sm md:text-base max-w-xl mx-auto">
            Start building interactive 3D websites for free. Upgrade once to Pro
            for 100 monthly credits and full ZIP source code export.
          </p>
        </div>

        {errorMessage && (
          <div className="max-w-2xl mx-auto rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive text-center">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <Card className="flex flex-col justify-between shadow-none">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl">Free</CardTitle>
                {isSignedIn && !isPro && !isUsageLoading && (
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

          <Card className="flex flex-col justify-between border-primary/60 shadow-none relative">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl flex items-center gap-2">
                  <CrownIcon className="size-5 text-primary" />
                  Pro
                </CardTitle>
                <Badge className="gap-1">
                  <SparklesIcon className="size-3" />
                  {isPro ? "Active" : "One-Time"}
                </Badge>
              </div>
              <CardDescription>
                Unlock full capacity for building and exporting 3D websites.
              </CardDescription>
              <div className="pt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold">₹{PRO_PRICE_INR}</span>
                <span className="text-sm text-muted-foreground">
                  one-time upgrade
                </span>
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
              {isPro ? (
                <div className="w-full space-y-2">
                  <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-center text-sm font-medium text-primary">
                    Pro Plan Active
                    {usage?.upgradedAt
                      ? ` · Upgraded ${new Date(usage.upgradedAt).toLocaleDateString()}`
                      : ""}
                  </div>
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/">Open Dashboard</Link>
                  </Button>
                </div>
              ) : (
                <Button
                  className="w-full"
                  onClick={handleUpgrade}
                  disabled={isLoading || (!!isSignedIn && isUsageLoading)}
                >
                  {isLoading ? (
                    <>
                      <Loader2Icon className="size-4 animate-spin" />
                      Redirecting to Cashfree...
                    </>
                  ) : (
                    <>
                      <CrownIcon className="size-4" />
                      Upgrade to Pro — ₹{PRO_PRICE_INR}
                    </>
                  )}
                </Button>
              )}
              <p className="text-xs text-muted-foreground text-center">
                Payments processed via Cashfree
                {isSandbox ? " Sandbox" : ""}.
              </p>
            </CardFooter>
          </Card>
        </div>
      </section>
    </div>
  );
};

export default Page;

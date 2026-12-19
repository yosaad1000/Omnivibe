"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  ClockIcon,
  CrownIcon,
  KeyRoundIcon,
  Loader2Icon,
  RefreshCwIcon,
  XCircleIcon,
} from "lucide-react";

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

interface VerifyResponse {
  status: string;
  subscriptionStatus?: string;
  plan: "FREE" | "PRO";
  byokUnlocked?: boolean;
  productType?: string;
  orderId?: string;
  subscriptionId?: string;
  amount: number;
  currency: string;
  currentPeriodEnd?: string | null;
  error?: string;
}

const VerifyReturnContent = () => {
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type")?.trim().toLowerCase() ?? "";
  const orderId = searchParams.get("order_id")?.trim() ?? "";
  const subscriptionId = searchParams.get("subscription_id")?.trim() ?? "";

  const isSubscriptionFlow =
    typeParam === "subscription" || Boolean(subscriptionId && !orderId);
  const referenceId = isSubscriptionFlow ? subscriptionId : orderId;

  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const [isLoading, setIsLoading] = useState(true);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const verifyPayment = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!referenceId) {
      setResult(null);
      setError(
        isSubscriptionFlow
          ? "Missing subscription_id in return URL."
          : "Missing order_id in return URL.",
      );
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    const endpoint = isSubscriptionFlow
      ? `/api/cashfree/verify-subscription?subscription_id=${encodeURIComponent(referenceId)}`
      : `/api/cashfree/verify?order_id=${encodeURIComponent(referenceId)}`;

    try {
      const response = await fetch(endpoint, {
        method: "GET",
        cache: "no-store",
      });

      const data = (await response
        .json()
        .catch(() => ({}))) as Partial<VerifyResponse>;

      if (requestId !== requestIdRef.current) return;

      if (
        !response.ok ||
        typeof data?.status !== "string" ||
        !data.status.trim()
      ) {
        setResult(null);
        setError(data?.error || "Could not verify payment status.");
        return;
      }

      const verified = data as VerifyResponse;
      setResult(verified);

      const upperStatus = verified.status.toUpperCase();
      if (upperStatus === "PAID" || upperStatus === "ACTIVE") {
        await queryClient.invalidateQueries(trpc.usage.status.queryOptions());
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setResult(null);
      setError(
        err instanceof Error
          ? err.message
          : "Network error while verifying payment.",
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [isSubscriptionFlow, queryClient, referenceId, trpc]);

  useEffect(() => {
    verifyPayment();
  }, [verifyPayment]);

  if (isLoading) {
    return (
      <Card className="max-w-md w-full shadow-none">
        <CardHeader className="text-center items-center">
          <Loader2Icon className="size-10 animate-spin text-primary mb-2" />
          <CardTitle>
            {isSubscriptionFlow
              ? "Verifying your subscription..."
              : "Verifying your payment..."}
          </CardTitle>
          <CardDescription>
            Confirming{" "}
            {isSubscriptionFlow
              ? `subscription ${referenceId || "status"}`
              : `order ${referenceId || "status"}`}{" "}
            with Cashfree.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="max-w-md w-full shadow-none">
        <CardHeader className="text-center items-center">
          <XCircleIcon className="size-10 text-destructive mb-2" />
          <CardTitle>Verification failed</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-2">
          {referenceId && (
            <Button
              variant="outline"
              className="w-full"
              onClick={verifyPayment}
            >
              <RefreshCwIcon className="size-4" />
              Retry Verification
            </Button>
          )}
          <Button asChild className="w-full">
            <Link href="/pricing">Back to Pricing</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const normalizedStatus = result?.status?.toUpperCase();
  const isConfirmed =
    normalizedStatus === "PAID" || normalizedStatus === "ACTIVE";
  const isPending = normalizedStatus === "PENDING";
  const isByokUnlock =
    !isSubscriptionFlow &&
    (result?.productType === "BYOK_LIFETIME" ||
      (typeParam === "byok" && result?.byokUnlocked));

  return (
    <Card className="max-w-md w-full shadow-none">
      <CardHeader className="text-center items-center">
        {isConfirmed ? (
          isByokUnlock ? (
            <>
              <CheckCircle2Icon className="size-12 text-primary mb-2" />
              <Badge className="gap-1 mb-1">
                <KeyRoundIcon className="size-3" />
                Lifetime BYOK Unlocked
              </Badge>
              <CardTitle>BYOK Access Unlocked</CardTitle>
              <CardDescription>
                Your one-time payment was verified. Add your Anthropic, Gemini,
                or OpenAI API key to run unlimited generations and export full
                ZIP source code.
              </CardDescription>
            </>
          ) : (
            <>
              <CheckCircle2Icon className="size-12 text-primary mb-2" />
              <Badge className="gap-1 mb-1">
                <CrownIcon className="size-3" />
                {isSubscriptionFlow ? "Pro Monthly Active" : "Pro Unlocked"}
              </Badge>
              <CardTitle>Welcome to Omnivibe Pro</CardTitle>
              <CardDescription>
                {isSubscriptionFlow
                  ? "Your monthly Pro subscription is active. You now have 100 hosted credits per month and 1-click ZIP project export."
                  : "Your payment was verified. You now have 100 credits per 30 days and 1-click ZIP project export."}
              </CardDescription>
            </>
          )
        ) : isPending ? (
          <>
            <ClockIcon className="size-12 text-amber-500 mb-2" />
            <CardTitle>
              {isSubscriptionFlow
                ? "Subscription pending"
                : "Payment pending"}
            </CardTitle>
            <CardDescription>
              Your payment is still being processed by Cashfree. Check again in
              a moment.
            </CardDescription>
          </>
        ) : (
          <>
            <XCircleIcon className="size-12 text-destructive mb-2" />
            <CardTitle>
              {isSubscriptionFlow
                ? "Subscription not activated"
                : "Payment not completed"}
            </CardTitle>
            <CardDescription>
              Status: {result?.subscriptionStatus ?? result?.status ?? "UNKNOWN"}
              . Your account has not been upgraded.
            </CardDescription>
          </>
        )}
      </CardHeader>

      {result && (
        <CardContent>
          <div className="rounded-lg border bg-muted/40 p-3 text-sm space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">
                {isSubscriptionFlow ? "Subscription ID" : "Order ID"}
              </span>
              <span className="font-mono text-xs truncate max-w-[200px]">
                {result.subscriptionId ?? result.orderId ?? referenceId}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-medium">
                {result.currency} {result.amount}
                {isSubscriptionFlow ? "/mo" : ""}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Status</span>
              <span className="font-medium">
                {result.subscriptionStatus ?? result.status}
              </span>
            </div>
            {isByokUnlock ? (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">BYOK Access</span>
                <span className="font-medium">
                  {result.byokUnlocked ? "Unlocked" : "Locked"}
                </span>
              </div>
            ) : (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Current Plan</span>
                <span className="font-medium">{result.plan}</span>
              </div>
            )}
            {isSubscriptionFlow && result.currentPeriodEnd && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Next Cycle</span>
                <span className="font-medium">
                  {new Date(result.currentPeriodEnd).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </CardContent>
      )}

      <CardFooter className="flex flex-col gap-2">
        {isConfirmed ? (
          isByokUnlock ? (
            <>
              <Button asChild className="w-full">
                <Link href="/pricing#byok">Add API Key in BYOK Settings</Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href="/">Go to Dashboard</Link>
              </Button>
            </>
          ) : (
            <Button asChild className="w-full">
              <Link href="/">Go to Dashboard</Link>
            </Button>
          )
        ) : isPending ? (
          <>
            <Button
              className="w-full"
              onClick={verifyPayment}
              disabled={isLoading}
            >
              <RefreshCwIcon className="size-4" />
              Check again
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/pricing">Back to Pricing</Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild className="w-full">
              <Link href="/pricing">Try Again</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/">Back to Dashboard</Link>
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
};

const Page = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full px-4 pt-16">
      <Suspense
        fallback={
          <Card className="max-w-md w-full shadow-none">
            <CardHeader className="text-center items-center">
              <Loader2Icon className="size-10 animate-spin text-primary mb-2" />
              <CardTitle>Loading payment status...</CardTitle>
            </CardHeader>
          </Card>
        }
      >
        <VerifyReturnContent />
      </Suspense>
    </div>
  );
};

export default Page;

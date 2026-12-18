"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  ClockIcon,
  CrownIcon,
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
  plan: "FREE" | "PRO";
  orderId: string;
  amount: number;
  currency: string;
  error?: string;
}

const VerifyOrderContent = () => {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id")?.trim() ?? "";

  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const [isLoading, setIsLoading] = useState(true);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const verifyOrder = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!orderId) {
      setResult(null);
      setError("Missing order_id in return URL.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/cashfree/verify?order_id=${encodeURIComponent(orderId)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const data = (await response.json().catch(() => ({}))) as Partial<VerifyResponse>;

      if (requestId !== requestIdRef.current) return;

      if (!response.ok || typeof data?.status !== "string" || !data.status.trim()) {
        setResult(null);
        setError(data?.error || "Could not verify payment status.");
        return;
      }

      const verified = data as VerifyResponse;
      setResult(verified);

      if (verified.status.toUpperCase() === "PAID") {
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
  }, [orderId, queryClient, trpc]);

  useEffect(() => {
    verifyOrder();
  }, [verifyOrder]);

  if (isLoading) {
    return (
      <Card className="max-w-md w-full shadow-none">
        <CardHeader className="text-center items-center">
          <Loader2Icon className="size-10 animate-spin text-primary mb-2" />
          <CardTitle>Verifying your payment...</CardTitle>
          <CardDescription>
            Confirming order {orderId || "status"} with Cashfree.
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
          {orderId && (
            <Button variant="outline" className="w-full" onClick={verifyOrder}>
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
  const isPaid = normalizedStatus === "PAID";
  const isPending = normalizedStatus === "PENDING";

  return (
    <Card className="max-w-md w-full shadow-none">
      <CardHeader className="text-center items-center">
        {isPaid ? (
          <>
            <CheckCircle2Icon className="size-12 text-primary mb-2" />
            <Badge className="gap-1 mb-1">
              <CrownIcon className="size-3" />
              Pro Unlocked
            </Badge>
            <CardTitle>Welcome to Omnivibe Pro</CardTitle>
            <CardDescription>
              Your payment was verified. You now have 100 credits per 30 days
              and 1-click ZIP project export.
            </CardDescription>
          </>
        ) : isPending ? (
          <>
            <ClockIcon className="size-12 text-amber-500 mb-2" />
            <CardTitle>Payment pending</CardTitle>
            <CardDescription>
              Your payment is still being processed by Cashfree. Check again in
              a moment.
            </CardDescription>
          </>
        ) : (
          <>
            <XCircleIcon className="size-12 text-destructive mb-2" />
            <CardTitle>Payment not completed</CardTitle>
            <CardDescription>
              Order status: {result?.status ?? "UNKNOWN"}. You have not been
              upgraded to Pro.
            </CardDescription>
          </>
        )}
      </CardHeader>

      {result && (
        <CardContent>
          <div className="rounded-lg border bg-muted/40 p-3 text-sm space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Order ID</span>
              <span className="font-mono text-xs truncate max-w-[200px]">
                {result.orderId}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-medium">
                {result.currency} {result.amount}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Status</span>
              <span className="font-medium">{result.status}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Current Plan</span>
              <span className="font-medium">{result.plan}</span>
            </div>
          </div>
        </CardContent>
      )}

      <CardFooter className="flex flex-col gap-2">
        {isPaid ? (
          <Button asChild className="w-full">
            <Link href="/">Go to Dashboard</Link>
          </Button>
        ) : isPending ? (
          <>
            <Button className="w-full" onClick={verifyOrder} disabled={isLoading}>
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
              <CardTitle>Loading order status...</CardTitle>
            </CardHeader>
          </Card>
        }
      >
        <VerifyOrderContent />
      </Suspense>
    </div>
  );
};

export default Page;

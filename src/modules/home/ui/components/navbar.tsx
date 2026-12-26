"use client";

import Link from "next/link";
import Image from "next/image";
import { CrownIcon, KeyRoundIcon } from "lucide-react";
import { Show, SignInButton, SignUpButton, useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";

import { cn } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import { useScroll } from "@/hooks/use-scroll";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserControl } from "@/components/user-control";

export const Navbar = () => {
  const isScrolled = useScroll();
  const trpc = useTRPC();
  const { isSignedIn } = useUser();

  const { data: usage } = useQuery({
    ...trpc.usage.status.queryOptions(),
    enabled: !!isSignedIn,
  });

  const isPro = Boolean(usage?.hasActivePro || usage?.plan === "PRO");
  const byokUnlocked = Boolean(usage?.byokUnlocked);

  return (
    <nav
      className={cn(
        "p-4 bg-transparent fixed top-0 left-0 right-0 z-50 transition-all duration-200 border-b border-transparent",
        isScrolled && "bg-background/95 backdrop-blur-sm border-border",
      )}
    >
      <div className="max-w-5xl mx-auto w-full flex justify-between items-center">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/logo.svg" alt="Omnivibe" width={24} height={24} />
          <span className="font-semibold text-lg">Omnivibe</span>
        </Link>
        <Show when="signed-out">
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/learn/workspace">Learn</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/pricing">Pricing</Link>
            </Button>
            <SignUpButton>
              <Button variant="outline" size="sm">
                Sign up
              </Button>
            </SignUpButton>
            <SignInButton>
              <Button size="sm">Sign in</Button>
            </SignInButton>
          </div>
        </Show>
        <Show when="signed-in">
          <div className="flex items-center gap-2.5">
            <Button asChild variant="ghost" size="sm">
              <Link href="/learn/workspace">Learn</Link>
            </Button>
            {isPro && (
              <Link href="/pricing">
                <Badge className="gap-1 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/20">
                  <CrownIcon className="size-3" /> Pro
                </Badge>
              </Link>
            )}
            {byokUnlocked && (
              <Link href="/pricing#byok">
                <Badge
                  variant="outline"
                  className="gap-1 border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
                >
                  <KeyRoundIcon className="size-3" /> BYOK
                </Badge>
              </Link>
            )}
            {!isPro && !byokUnlocked && (
              <Button asChild size="sm" variant="tertiary">
                <Link href="/pricing">
                  <CrownIcon className="size-3.5" /> Upgrade
                </Link>
              </Button>
            )}
            <UserControl showName />
          </div>
        </Show>
      </div>
    </nav>
  );
};

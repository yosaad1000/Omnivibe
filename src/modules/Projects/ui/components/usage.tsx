import Link from "next/link";
import { useMemo } from "react";
import { CrownIcon, KeyRoundIcon } from "lucide-react";
import { formatDuration, intervalToDuration } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Props {
  points: number;
  msBeforeNext: number;
  plan?: "FREE" | "PRO";
  hasActivePro?: boolean;
  byokUnlocked?: boolean;
  hasByokKey?: boolean;
  byokProvider?: string | null;
}

export const Usage = ({
  points,
  msBeforeNext,
  plan = "FREE",
  hasActivePro = false,
  byokUnlocked = false,
  hasByokKey = false,
  byokProvider = null,
}: Props) => {
  const hasProAccess = hasActivePro || plan === "PRO";
  const isByokActive = !hasProAccess && byokUnlocked && hasByokKey;

  const resetTime = useMemo(() => {
    try {
      return formatDuration(
        intervalToDuration({
          start: new Date(),
          end: new Date(Date.now() + msBeforeNext),
        }),
        { format: ["months", "days", "hours"] },
      );
    } catch (error) {
      console.error("Error formatting duration ", error);
      return "unknown";
    }
  }, [msBeforeNext]);

  return (
    <div className="rounded-t-xl bg-background border border-b-0 p-2.5">
      <div className="flex items-center gap-x-2">
        <div>
          <div className="flex items-center gap-2">
            {isByokActive ? (
              <>
                <p className="text-sm font-medium">BYOK Active (Own Key)</p>
                <Badge
                  variant="outline"
                  className="gap-1 border-primary/30 bg-primary/10 text-primary"
                >
                  <KeyRoundIcon className="size-3" />
                  {byokProvider ? byokProvider.toUpperCase() : "BYOK"}
                </Badge>
              </>
            ) : (
              <>
                <p className="text-sm">
                  {points} {hasProAccess ? "" : "free "}credits remaining
                </p>
                {hasProAccess && (
                  <Badge className="gap-1 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/20">
                    <CrownIcon className="size-3" /> Pro
                  </Badge>
                )}
                {!hasProAccess && byokUnlocked && (
                  <Badge
                    variant="outline"
                    className="gap-1 border-primary/30 bg-primary/10 text-primary"
                  >
                    <KeyRoundIcon className="size-3" /> BYOK
                  </Badge>
                )}
              </>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {isByokActive
              ? "Unlimited generations on your API key"
              : `Resets in ${resetTime || "soon"}`}
          </p>
        </div>

        {isByokActive ? (
          <Button asChild size="sm" variant="outline" className="ml-auto">
            <Link href="/pricing#byok">
              <KeyRoundIcon className="size-3.5" /> Key Settings
            </Link>
          </Button>
        ) : !hasProAccess && byokUnlocked && !hasByokKey ? (
          <Button asChild size="sm" variant="tertiary" className="ml-auto">
            <Link href="/pricing#byok">
              <KeyRoundIcon className="size-3.5" /> Add Key
            </Link>
          </Button>
        ) : !hasProAccess ? (
          <Button asChild size="sm" variant="tertiary" className="ml-auto">
            <Link href="/pricing">
              <CrownIcon /> Upgrade
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
};

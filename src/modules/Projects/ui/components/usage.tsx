import Link from "next/link";
import { useMemo } from "react";
import { CrownIcon } from "lucide-react";
import { formatDuration, intervalToDuration } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Props {
  points: number;
  msBeforeNext: number;
  plan?: "FREE" | "PRO";
};

export const Usage = ({ points, msBeforeNext, plan = "FREE" }: Props) => {
  const hasProAccess = plan === "PRO";

  const resetTime = useMemo(() => {
    try {
      return formatDuration(
        intervalToDuration({
          start: new Date(),
          end: new Date(Date.now() + msBeforeNext),
        }),
        { format: ["months", "days", "hours"] }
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
            <p className="text-sm">
              {points} {hasProAccess ? "" : "free "}credits remaining
            </p>
            {hasProAccess && (
              <Badge className="gap-1 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/20">
                <CrownIcon className="size-3" /> Pro
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Resets in {resetTime || "soon"}
          </p>
        </div>
        {!hasProAccess && (
          <Button
            asChild
            size="sm"
            variant="tertiary"
            className="ml-auto"
          >
            <Link href="/pricing">
              <CrownIcon /> Upgrade
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
};

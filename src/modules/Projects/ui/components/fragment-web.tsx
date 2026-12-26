"use client";

import type { ComponentType } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  ArchiveIcon,
  ExternalLinkIcon,
  FileWarningIcon,
  Loader2Icon,
  RefreshCcwIcon,
  SquareIcon,
} from "lucide-react";

import { Hint } from "@/components/hint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Fragment } from "@/generated/prisma/client";
import { useTRPC } from "@/trpc/client";
import {
  SANDBOX_ACTIVE_WINDOW_MS,
  SANDBOX_KEEPALIVE_INTERVAL_MS,
} from "@/lib/sandbox-constants";
import {
  DefaultBrowserFallbackPlaceholder,
  getRegisteredBrowserFallbackPreview,
  type BrowserFallbackPreviewProps,
  type FallbackPreviewReason,
} from "./preview-fallback";

interface Props {
  data: Fragment;
  /** Optional OV-017 browser-based fallback preview renderer. */
  fallbackPreview?: ComponentType<BrowserFallbackPreviewProps>;
  /** Optional callback triggered when a sandbox URL or status updates. */
  onSandboxUpdated?: (update: {
    fragmentId: string;
    sandboxUrl: string;
    sandboxStatus: string;
    sandboxId?: string | null;
  }) => void;
  /** Optional override for saved files (e.g. unsaved live edits from workspace). */
  savedFilesOverride?: Record<string, string>;
}

type PreviewViewState =
  | "checking"
  | "restoring"
  | "ready"
  | "missing_files"
  | "stopped"
  | "unavailable"
  | "error"
  | "fallback";

function extractFilesMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const map: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") {
      map[k] = v;
    }
  }
  return map;
}

function formatRemainingMinutes(expiresAtIso: string | null, nowMs: number): string | null {
  if (!expiresAtIso) return null;
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "Expiring";
  const mins = Math.ceil(diffMs / 60_000);
  return `${mins}m left`;
}

export function FragmentWeb({
  data,
  fallbackPreview,
  onSandboxUpdated,
  savedFilesOverride,
}: Props) {
  const trpc = useTRPC();
  const [copied, setCopied] = useState(false);
  const [fragmentKey, setFragmentKey] = useState(0);
  const [liveUrl, setLiveUrl] = useState(data.sandboxUrl);
  const [expiresAt, setExpiresAt] = useState<string | null>(
    data.sandboxExpiresAt ? new Date(data.sandboxExpiresAt).toISOString() : null,
  );
  const [extensionsInfo, setExtensionsInfo] = useState<{ used: number; max: number } | null>(
    null,
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [wasRestored, setWasRestored] = useState(false);
  const [viewState, setViewState] = useState<PreviewViewState>("checking");
  const [fallbackReason, setFallbackReason] = useState<FallbackPreviewReason>("expired");
  const [clockMs, setClockMs] = useState(() => Date.now());

  const ensuredFragmentRef = useRef<string | null>(null);
  const lastUserActivityRef = useRef<number>(Date.now());
  const inFlightEnsureRef = useRef(false);

  const savedFiles = useMemo(
    () => savedFilesOverride ?? extractFilesMap(data.files),
    [savedFilesOverride, data.files],
  );
  const savedFileCount = Object.keys(savedFiles).length;

  const { mutateAsync: ensureSandboxAsync, isPending: isEnsuring } = useMutation(
    trpc.sandboxes.ensure.mutationOptions(),
  );
  const { mutateAsync: heartbeatAsync } = useMutation(
    trpc.sandboxes.heartbeat.mutationOptions(),
  );
  const { mutateAsync: stopSandboxAsync, isPending: isStopping } = useMutation(
    trpc.sandboxes.stop.mutationOptions(),
  );

  const onSandboxUpdatedRef = useRef(onSandboxUpdated);
  onSandboxUpdatedRef.current = onSandboxUpdated;

  const runEnsure = useCallback(
    async (forceRestore = false) => {
      if (inFlightEnsureRef.current) return;
      inFlightEnsureRef.current = true;
      setViewState(forceRestore ? "restoring" : "checking");
      setStatusMessage(
        forceRestore
          ? "Restoring your project into a fresh preview sandbox..."
          : "Checking preview sandbox status...",
      );

      try {
        const result = await ensureSandboxAsync({
          fragmentId: data.id,
          forceRestore,
        });

        if (result.status === "ready") {
          setLiveUrl(result.sandboxUrl);
          setExpiresAt(result.expiresAt);
          setExtensionsInfo({ used: result.extensionsUsed, max: result.maxExtensions });
          setWasRestored(result.restored);
          setStatusMessage(result.message);
          setViewState("ready");
          setFragmentKey((prev) => prev + 1);
          onSandboxUpdatedRef.current?.({
            fragmentId: data.id,
            sandboxUrl: result.sandboxUrl,
            sandboxStatus: result.sandboxStatus,
            sandboxId: result.sandboxId,
          });
        } else if (result.status === "missing_files") {
          setStatusMessage(result.message);
          setViewState("missing_files");
          onSandboxUpdatedRef.current?.({
            fragmentId: data.id,
            sandboxUrl: result.sandboxUrl,
            sandboxStatus: result.sandboxStatus,
          });
        } else if (result.status === "unavailable") {
          setStatusMessage(result.message);
          setFallbackReason("unavailable");
          setViewState("unavailable");
        } else {
          setStatusMessage(result.message);
          setFallbackReason("error");
          setViewState("error");
        }
      } catch (error) {
        const msg =
          error instanceof Error
            ? error.message
            : "Could not verify or restore the preview sandbox. Please retry.";
        setStatusMessage(msg);
        setFallbackReason("error");
        setViewState("error");
      } finally {
        inFlightEnsureRef.current = false;
      }
    },
    [data.id, ensureSandboxAsync],
  );

  // Reset state and automatically check/restore once per fragment ID.
  useEffect(() => {
    if (ensuredFragmentRef.current === data.id) {
      return;
    }
    ensuredFragmentRef.current = data.id;

    setLiveUrl(data.sandboxUrl);
    setExpiresAt(
      data.sandboxExpiresAt ? new Date(data.sandboxExpiresAt).toISOString() : null,
    );
    setWasRestored(false);
    setStatusMessage(null);
    setExtensionsInfo(null);

    if (data.sandboxStatus === "STOPPED") {
      setFallbackReason("stopped");
      setViewState("stopped");
      return;
    }

    const expiresMs = data.sandboxExpiresAt ? new Date(data.sandboxExpiresAt).getTime() : 0;
    const isFreshRunning =
      data.sandboxStatus === "RUNNING" && expiresMs > Date.now() && Boolean(data.sandboxUrl);

    if (isFreshRunning) {
      setViewState("ready");
      return;
    }

    void runEnsure(false);
  }, [data.id, data.sandboxExpiresAt, data.sandboxStatus, data.sandboxUrl, runEnsure]);

  // Track genuine user interaction so we never extend idle sandboxes.
  useEffect(() => {
    const markActive = () => {
      if (document.visibilityState === "visible") {
        lastUserActivityRef.current = Date.now();
      }
    };
    window.addEventListener("pointerdown", markActive, { passive: true });
    window.addEventListener("keydown", markActive, { passive: true });
    window.addEventListener("scroll", markActive, { passive: true });
    document.addEventListener("visibilitychange", markActive);
    return () => {
      window.removeEventListener("pointerdown", markActive);
      window.removeEventListener("keydown", markActive);
      window.removeEventListener("scroll", markActive);
      document.removeEventListener("visibilitychange", markActive);
    };
  }, []);

  // Update remaining-time display once a minute while ready.
  useEffect(() => {
    if (viewState !== "ready") return;
    const timer = window.setInterval(() => setClockMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [viewState]);

  // Active-only keepalive heartbeat (bounded server-side by max extensions & hard lifetime cap).
  useEffect(() => {
    if (viewState !== "ready") return;
    const interval = window.setInterval(() => {
      const isVisible = document.visibilityState === "visible";
      const isRecentlyActive =
        isVisible && Date.now() - lastUserActivityRef.current <= SANDBOX_ACTIVE_WINDOW_MS;

      void heartbeatAsync({
        fragmentId: data.id,
        userActive: isRecentlyActive,
      })
        .then((res) => {
          setExpiresAt(res.expiresAt);
          setExtensionsInfo({ used: res.extensionsUsed, max: res.maxExtensions });
          if (res.action === "stopped") {
            setStatusMessage(res.message);
            setFallbackReason("stopped");
            setViewState("stopped");
          } else if (res.action === "expired") {
            setStatusMessage(res.message);
            setFallbackReason("expired");
            setViewState("error");
          } else if (res.action === "limit_reached") {
            setStatusMessage(res.message);
          }
        })
        .catch(() => {
          // Heartbeat errors are non-fatal; user can still restore manually.
        });
    }, SANDBOX_KEEPALIVE_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [data.id, heartbeatAsync, viewState]);

  const handleStopSandbox = async () => {
    try {
      await stopSandboxAsync({ fragmentId: data.id });
      setFallbackReason("stopped");
      setStatusMessage("Sandbox stopped to avoid idle usage. Saved files are still safe.");
      setExpiresAt(null);
      setViewState("stopped");
      onSandboxUpdatedRef.current?.({
        fragmentId: data.id,
        sandboxUrl: liveUrl,
        sandboxStatus: "STOPPED",
        sandboxId: null,
      });
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Could not stop the sandbox.",
      );
    }
  };

  const onRefresh = () => {
    if (viewState === "ready") {
      setFragmentKey((prev) => prev + 1);
    } else {
      void runEnsure(false);
    }
  };

  const handleCopy = () => {
    if (!liveUrl) return;
    navigator.clipboard.writeText(liveUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const FallbackRenderer =
    fallbackPreview ?? getRegisteredBrowserFallbackPreview() ?? DefaultBrowserFallbackPlaceholder;

  const remainingLabel = viewState === "ready" ? formatRemainingMinutes(expiresAt, clockMs) : null;
  const isBusy = viewState === "checking" || viewState === "restoring" || isEnsuring;

  return (
    <div className="flex flex-col w-full h-full min-h-0">
      <div className="p-2 border-b bg-sidebar flex items-center gap-x-2 shrink-0 flex-wrap gap-y-1.5">
        <Hint text={viewState === "ready" ? "Refresh preview" : "Check / restore preview"} side="bottom" align="start">
          <Button size="sm" variant="outline" onClick={onRefresh} disabled={isBusy}>
            <RefreshCcwIcon className={isBusy ? "animate-spin" : undefined} />
          </Button>
        </Hint>

        <Hint text="Click to copy preview URL" side="bottom">
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopy}
            disabled={!liveUrl || copied || viewState !== "ready"}
            className="flex-1 min-w-[140px] justify-start text-start font-normal"
          >
            <span className="truncate">{liveUrl || "No active sandbox URL"}</span>
          </Button>
        </Hint>

        {viewState === "ready" && (
          <Badge variant="secondary" className="text-[11px] shrink-0">
            {wasRestored ? "Restored" : "Live"}
            {remainingLabel ? ` · ${remainingLabel}` : ""}
            {extensionsInfo && extensionsInfo.used > 0
              ? ` · ext ${extensionsInfo.used}/${extensionsInfo.max}`
              : ""}
          </Badge>
        )}

        {viewState === "ready" && (
          <Hint text="Stop sandbox to save cost" side="bottom">
            <Button
              size="sm"
              variant="outline"
              onClick={handleStopSandbox}
              disabled={isStopping}
              aria-label="Stop sandbox"
            >
              <SquareIcon className="size-3.5" />
            </Button>
          </Hint>
        )}

        {savedFileCount > 0 && viewState !== "fallback" && viewState !== "missing_files" && (
          <Hint text="Open saved-files fallback preview slot (OV-017)" side="bottom">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFallbackReason("user_requested");
                setViewState("fallback");
              }}
              aria-label="Saved preview"
            >
              <ArchiveIcon className="size-3.5" />
              <span className="hidden lg:inline ml-1 text-xs">Saved</span>
            </Button>
          </Hint>
        )}

        <Hint text="Open in a new tab" side="bottom" align="start">
          <Button
            size="sm"
            disabled={!liveUrl || viewState !== "ready"}
            variant="outline"
            onClick={() => {
              if (!liveUrl) return;
              window.open(liveUrl, "_blank", "noopener,noreferrer");
            }}
          >
            <ExternalLinkIcon />
          </Button>
        </Hint>
      </div>

      {statusMessage && viewState === "ready" && (
        <div className="px-3 py-1.5 text-xs bg-muted/50 border-b text-muted-foreground flex items-center justify-between gap-2 shrink-0">
          <span className="truncate">{statusMessage}</span>
          <button
            type="button"
            className="text-foreground underline shrink-0"
            onClick={() => void runEnsure(true)}
          >
            Rebuild sandbox
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 relative">
        {(viewState === "checking" || viewState === "restoring") && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <Loader2Icon className="size-7 animate-spin text-primary" />
            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-medium">
                {viewState === "restoring"
                  ? "Restoring project from saved files..."
                  : "Checking preview sandbox..."}
              </p>
              <p className="text-xs text-muted-foreground">
                {statusMessage ||
                  "If the previous sandbox expired, Omnivibe will restore your saved files into a fresh one."}
              </p>
            </div>
          </div>
        )}

        {viewState === "missing_files" && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl border bg-muted">
              <FileWarningIcon className="size-6 text-muted-foreground" />
            </div>
            <div className="space-y-1 max-w-md">
              <h3 className="text-base font-semibold">Saved project files are missing</h3>
              <p className="text-sm text-muted-foreground">
                {statusMessage ||
                  "This project version's sandbox expired and no saved files were found in the database to restore it."}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void runEnsure(false)}>
              <RefreshCcwIcon className="size-4" />
              Check again
            </Button>
          </div>
        )}

        {(viewState === "stopped" || viewState === "unavailable" || viewState === "fallback") && (
          <FallbackRenderer
            fragmentId={data.id}
            title={data.title}
            files={savedFiles}
            reason={fallbackReason}
            message={statusMessage ?? undefined}
            onRestoreSandbox={() => void runEnsure(true)}
            isRestoring={isBusy}
          />
        )}

        {viewState === "error" && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10">
              <AlertTriangleIcon className="size-6 text-destructive" />
            </div>
            <div className="space-y-1 max-w-md">
              <h3 className="text-base font-semibold">Preview sandbox couldn&apos;t load</h3>
              <p className="text-sm text-muted-foreground">
                {statusMessage || "Something went wrong while restoring this preview."}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <Button size="sm" onClick={() => void runEnsure(true)} disabled={isBusy}>
                <RefreshCcwIcon className="size-4" />
                Retry restore
              </Button>
              {savedFileCount > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setFallbackReason("error");
                    setViewState("fallback");
                  }}
                >
                  <ArchiveIcon className="size-4" />
                  Open saved preview ({savedFileCount} files)
                </Button>
              )}
            </div>
          </div>
        )}

        {viewState === "ready" && liveUrl && (
          <iframe
            key={fragmentKey}
            className="h-full w-full border-0"
            sandbox="allow-forms allow-scripts allow-same-origin"
            loading="lazy"
            src={liveUrl}
            title={data.title || "Omnivibe live preview"}
          />
        )}
      </div>
    </div>
  );
}

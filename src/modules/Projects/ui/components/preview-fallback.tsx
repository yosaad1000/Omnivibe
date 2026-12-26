"use client";

import type { ComponentType } from "react";
import { ArchiveIcon, RefreshCcwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export type FallbackPreviewReason =
  | "expired"
  | "stopped"
  | "unavailable"
  | "error"
  | "user_requested";

export interface BrowserFallbackPreviewProps {
  /** Fragment ID in the database whose saved files are being previewed. */
  fragmentId: string;
  /** Human-readable title of the fragment/project version. */
  title: string;
  /** Complete saved project files keyed by relative POSIX path (e.g. "app/page.tsx"). */
  files: Record<string, string>;
  /** Why the browser fallback preview is shown instead of the live E2B sandbox. */
  reason: FallbackPreviewReason;
  /** Optional status message describing the sandbox failure/expiry. */
  message?: string;
  /** Optional callback to request restoring a live E2B sandbox. */
  onRestoreSandbox?: () => void;
  /** Whether a live sandbox restore is currently in progress. */
  isRestoring?: boolean;
}

type FallbackComponent = ComponentType<BrowserFallbackPreviewProps>;

let registeredFallbackComponent: FallbackComponent | null = null;

/**
 * Integration hook for OV-017 (Popya's browser-based persistent preview module).
 *
 * Call this once on client startup (or pass `fallbackPreview` directly to `FragmentWeb`)
 * to render saved project files directly in the browser whenever an E2B sandbox
 * is expired, stopped, unavailable, or fails to restore.
 *
 * See `docs/OV-017-fallback-preview-integration.md` for full wiring details.
 */
export function registerBrowserFallbackPreview(component: FallbackComponent | null) {
  registeredFallbackComponent = component;
}

export function getRegisteredBrowserFallbackPreview(): FallbackComponent | null {
  return registeredFallbackComponent;
}

export function DefaultBrowserFallbackPlaceholder({
  files,
  reason,
  message,
  onRestoreSandbox,
  isRestoring,
}: BrowserFallbackPreviewProps) {
  const fileCount = Object.keys(files).length;

  const headingByReason: Record<FallbackPreviewReason, string> = {
    expired: "Sandbox expired — saved files are ready",
    stopped: "Sandbox stopped to save resources",
    unavailable: "Live sandbox unavailable",
    error: "Couldn't start the live preview sandbox",
    user_requested: "Viewing saved files fallback",
  };

  return (
    <div
      data-slot="browser-fallback-preview"
      className="flex h-full w-full flex-col items-center justify-center gap-4 bg-muted/30 p-6 text-center"
    >
      <div className="flex size-12 items-center justify-center rounded-xl border bg-background shadow-sm">
        <ArchiveIcon className="size-6 text-muted-foreground" />
      </div>
      <div className="max-w-md space-y-1.5">
        <h3 className="text-base font-semibold">{headingByReason[reason]}</h3>
        <p className="text-sm text-muted-foreground">
          {message ||
            "Your project files are safely saved in the database. Restore a live preview sandbox to interact with the running Next.js app."}
        </p>
        <p className="text-xs text-muted-foreground">
          {fileCount} saved file{fileCount === 1 ? "" : "s"} available for browser-based fallback preview (OV-017 hook).
        </p>
      </div>
      {onRestoreSandbox && (
        <Button onClick={onRestoreSandbox} disabled={isRestoring} size="sm">
          <RefreshCcwIcon className={isRestoring ? "size-4 animate-spin" : "size-4"} />
          {isRestoring ? "Restoring sandbox..." : "Restore live preview"}
        </Button>
      )}
    </div>
  );
}

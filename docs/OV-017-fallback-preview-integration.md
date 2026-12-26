# Connecting OV-017 Browser-Based Fallback Preview

OV-016 restores expired E2B sandboxes from the complete project files stored in PostgreSQL (`Fragment.files`).
It intentionally does **not** duplicate the browser-based preview renderer that Popya is building in **OV-017** (`feature/persistent-browser-preview`).

Instead, OV-016 exposes a clean integration slot in:

- `src/modules/Projects/ui/components/preview-fallback.tsx`
- `src/modules/Projects/ui/components/fragment-web.tsx`

## Fallback Component Contract

```ts
export interface BrowserFallbackPreviewProps {
  fragmentId: string;
  title: string;
  files: Record<string, string>; // relative POSIX paths, e.g. "app/page.tsx"
  reason: "expired" | "stopped" | "unavailable" | "error" | "user_requested";
  message?: string;
  onRestoreSandbox?: () => void;
  isRestoring?: boolean;
}
```

## Two Ways to Connect OV-017

### Option 1: Direct prop on `FragmentWeb` (recommended for testing or page-level wiring)

In `src/modules/Projects/ui/views/project-view.tsx` (or any parent rendering `FragmentWeb`):

```tsx
import { PersistentBrowserPreview } from "@/modules/persistent-preview"; // from OV-017

<FragmentWeb
  data={activeFragment}
  fallbackPreview={PersistentBrowserPreview}
/>
```

### Option 2: Global registration hook

Register the component once from a client bootstrap component:

```ts
import { registerBrowserFallbackPreview } from "@/modules/Projects/ui/components/preview-fallback";
import { PersistentBrowserPreview } from "@/modules/persistent-preview";

registerBrowserFallbackPreview(PersistentBrowserPreview);
```

When `fallbackPreview` is not passed directly, `FragmentWeb` checks `getRegisteredBrowserFallbackPreview()`.
If neither is provided, it renders `DefaultBrowserFallbackPlaceholder`, which shows the saved file count and a **Restore live preview** button.

## When the Fallback Activates

`FragmentWeb` renders the fallback slot automatically when:

1. `sandboxes.ensure` returns `status: "unavailable"` (e.g., `E2B_API_KEY` is missing) and `fallbackEligible` is `true` (saved files exist).
2. `sandboxes.ensure` returns `status: "error"` and `fallbackEligible` is `true`.
3. The user explicitly clicks **Stop** on the active sandbox (cost control) — saved files remain viewable without booting a new sandbox.
4. The user explicitly clicks **Saved preview** in the toolbar to view the fallback renderer even while a sandbox is idle/expired.

If `status === "missing_files"` (no saved files exist in `Fragment.files`), `FragmentWeb` shows an explicit missing-files message instead of mounting the fallback.

## Sandbox File Persistence API (Shared with OV-014 / OV-017)

- `trpc.sandboxes.getStatus({ fragmentId })` — ownership-checked status, expiry, `fileCount`, `hasSavedFiles`.
- `trpc.sandboxes.ensure({ fragmentId, forceRestore? })` — single-flight restore from DB `Fragment.files`.
- `trpc.sandboxes.heartbeat({ fragmentId, userActive })` — active-only timeout extension with hard caps and idle shutdown.
- `trpc.sandboxes.stop({ fragmentId })` — gracefully stops the running sandbox and saves cost.
- `trpc.sandboxes.saveFiles({ fragmentId, files, deletedPaths?, replaceAll? })` — saves complete project files to DB and best-effort syncs to the running E2B sandbox.

## Required Database Migration (Manual / Do Not Auto-Apply)

OV-016 adds an additive migration in:

`prisma/migrations/20261227000000_sandbox_lifecycle/migration.sql`

It adds `SandboxStatus` enum and nullable/defaulted columns on `Fragment`:
`sandboxId`, `sandboxStatus`, `sandboxCreatedAt`, `sandboxExpiresAt`, `sandboxLastActiveAt`, `sandboxRestoredAt`, `sandboxExtensions`.
All existing rows remain intact and can be restored from their existing `files` JSON.

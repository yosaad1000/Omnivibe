import { Sandbox, SandboxNotFoundError } from "e2b";

import {
  SANDBOX_DEFAULT_PORT_FALLBACK,
  SANDBOX_EXTENSION_STEP_MS,
  SANDBOX_IDLE_THRESHOLD_MS,
  SANDBOX_MAX_EXTENSIONS,
  SANDBOX_MAX_LIFETIME_MS,
  SANDBOX_PORT,
  SANDBOX_PROJECT_ROOT,
  SANDBOX_READY_TIMEOUT_MS,
  SANDBOX_RENEW_WINDOW_MS,
  SANDBOX_RESTORE_LOCK_STALE_MS,
  SANDBOX_TEMPLATE,
  SANDBOX_TIMEOUT,
} from "./sandbox-constants";

export * from "./sandbox-constants";

export type ProjectFilesMap = Record<string, string>;

export type SandboxLifecycleStatus =
  | "UNKNOWN"
  | "RUNNING"
  | "RESTORING"
  | "STOPPED"
  | "EXPIRED"
  | "ERROR";

export type EnsureSandboxOutcome =
  | {
      status: "ready";
      sandboxId: string;
      sandboxUrl: string;
      restored: boolean;
      sandboxStatus: "RUNNING";
      expiresAt: string | null;
      lastActiveAt: string | null;
      extensionsUsed: number;
      maxExtensions: number;
      restoredFileCount: number;
      skippedFiles: string[];
      installedPackages: string[];
      message: string;
    }
  | {
      status: "missing_files";
      sandboxUrl: string;
      sandboxStatus: SandboxLifecycleStatus;
      fileCount: 0;
      fallbackEligible: false;
      message: string;
    }
  | {
      status: "unavailable";
      sandboxUrl: string;
      sandboxStatus: SandboxLifecycleStatus;
      fileCount: number;
      fallbackEligible: boolean;
      message: string;
    }
  | {
      status: "error";
      sandboxUrl: string;
      sandboxStatus: SandboxLifecycleStatus;
      fileCount: number;
      fallbackEligible: boolean;
      message: string;
    };

export interface FragmentLifecycleRecord {
  id: string;
  sandboxUrl: string;
  title: string;
  files: unknown;
  sandboxId: string | null;
  sandboxStatus: SandboxLifecycleStatus;
  sandboxCreatedAt: Date | null;
  sandboxExpiresAt: Date | null;
  sandboxLastActiveAt: Date | null;
  sandboxRestoredAt: Date | null;
  sandboxExtensions: number;
  updatedAt: Date;
  ownerUserId: string;
}

export interface SandboxHandle {
  sandboxId: string;
  isRunning(): Promise<boolean>;
  setTimeout(timeoutMs: number): Promise<void>;
  kill(): Promise<void>;
  getHost(port: number): string;
  writeFiles(entries: Array<{ path: string; data: string }>): Promise<void>;
  removeFile?(path: string): Promise<void>;
  runCommand(command: string): Promise<{ stdout: string; stderr: string; exitCode: number }>;
}

export interface SandboxAdapter {
  isConfigured(): boolean;
  connect(sandboxId: string): Promise<SandboxHandle>;
  create(template: string, timeoutMs: number): Promise<SandboxHandle>;
  killById(sandboxId: string): Promise<boolean>;
}

export interface SandboxRepository {
  findFragmentWithOwner(fragmentId: string): Promise<FragmentLifecycleRecord | null>;
  tryAcquireRestoreLock(fragmentId: string, now: Date, staleBefore: Date): Promise<boolean>;
  updateFragment(
    fragmentId: string,
    data: Partial<{
      sandboxId: string | null;
      sandboxUrl: string;
      sandboxStatus: SandboxLifecycleStatus;
      sandboxCreatedAt: Date | null;
      sandboxExpiresAt: Date | null;
      sandboxLastActiveAt: Date | null;
      sandboxRestoredAt: Date | null;
      sandboxExtensions: number;
      files: ProjectFilesMap;
    }>,
  ): Promise<void>;
  findIdleRunningFragments(idleBefore: Date, limit: number): Promise<FragmentLifecycleRecord[]>;
}

export interface SandboxServiceDeps {
  adapter?: SandboxAdapter;
  repo?: SandboxRepository;
  now?: () => Date;
  readyTimeoutMs?: number;
}

export const MAX_PROJECT_FILES = 250;
export const MAX_SINGLE_FILE_BYTES = 1_000_000;
export const MAX_TOTAL_PROJECT_BYTES = 8_000_000;

const KNOWN_INSTALLABLE_PACKAGES = [
  "three",
  "@types/three",
  "@react-three/fiber",
  "@react-three/drei",
  "framer-motion",
  "clsx",
  "tailwind-merge",
  "class-variance-authority",
  "lucide-react",
  "recharts",
  "zod",
];

const SAFE_NPM_PACKAGE_REGEX = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/i;

const E2B_HOST_SANDBOX_ID_REGEX = /^https?:\/\/\d+-([a-z0-9]+(?:-[a-z0-9]+)*)\.(?:e2b\.(?:app|dev)|localhost)/i;

// Single-flight lock so concurrent requests (multiple tabs / StrictMode) never create duplicate sandboxes.
const inFlightRestores = new Map<string, Promise<EnsureSandboxOutcome>>();

export function resetInFlightRestoresForTest() {
  inFlightRestores.clear();
}

export function normalizeSandboxPath(rawPath: string): string | null {
  if (typeof rawPath !== "string") return null;

  let cleaned = rawPath.replace(/\\/g, "/").trim();
  if (!cleaned || cleaned.includes("\0")) return null;

  if (cleaned.startsWith(`${SANDBOX_PROJECT_ROOT}/`)) {
    cleaned = cleaned.slice(SANDBOX_PROJECT_ROOT.length + 1);
  } else if (cleaned === SANDBOX_PROJECT_ROOT) {
    return null;
  } else if (cleaned.startsWith("/")) {
    // Strip leading slashes only for relative project paths (e.g. "/app/page.tsx"),
    // reject absolute OS paths such as "/etc/passwd" or "/tmp/foo".
    const stripped = cleaned.replace(/^\/+/, "");
    const firstSegment = stripped.split("/")[0]?.toLowerCase() ?? "";
    const blockedRoots = new Set(["etc", "usr", "var", "proc", "sys", "dev", "root", "tmp", "bin", "sbin", "boot"]);
    if (blockedRoots.has(firstSegment)) return null;
    cleaned = stripped;
  }

  cleaned = cleaned.replace(/^(?:\.\/)+/, "").replace(/\/{2,}/g, "/");

  if (!cleaned || cleaned.endsWith("/")) return null;

  const segments = cleaned.split("/");
  if (segments.some((seg) => !seg || seg === "." || seg === "..")) {
    return null;
  }

  return cleaned;
}

export function normalizeSandboxFiles(rawFiles: unknown): {
  files: ProjectFilesMap;
  skipped: string[];
} {
  const files: ProjectFilesMap = {};
  const skipped: string[] = [];

  if (!rawFiles || typeof rawFiles !== "object" || Array.isArray(rawFiles)) {
    return { files, skipped };
  }

  let totalBytes = 0;
  let count = 0;

  for (const [rawPath, rawContent] of Object.entries(rawFiles as Record<string, unknown>)) {
    const normalizedPath = normalizeSandboxPath(rawPath);
    if (!normalizedPath) {
      skipped.push(rawPath);
      continue;
    }

    if (typeof rawContent !== "string") {
      skipped.push(rawPath);
      continue;
    }

    const bytes = Buffer.byteLength(rawContent, "utf8");
    if (bytes > MAX_SINGLE_FILE_BYTES) {
      skipped.push(rawPath);
      continue;
    }

    if (count >= MAX_PROJECT_FILES || totalBytes + bytes > MAX_TOTAL_PROJECT_BYTES) {
      skipped.push(rawPath);
      continue;
    }

    const content = rawContent.startsWith("use client")
      ? `"use client"` + rawContent.slice("use client".length)
      : rawContent;

    if (!(normalizedPath in files)) {
      count += 1;
    }
    totalBytes += bytes;
    files[normalizedPath] = content;
  }

  return { files, skipped };
}

export function mergeProjectFiles(
  baseFiles: unknown,
  changes: unknown,
  deletedPaths?: string[],
): ProjectFilesMap {
  const { files: merged } = normalizeSandboxFiles(baseFiles);
  const { files: updated } = normalizeSandboxFiles(changes);

  for (const [path, content] of Object.entries(updated)) {
    merged[path] = content;
  }

  if (Array.isArray(deletedPaths)) {
    for (const rawPath of deletedPaths) {
      const normalized = normalizeSandboxPath(rawPath);
      if (normalized) {
        delete merged[normalized];
      }
    }
  }

  return merged;
}

export function hasRestorableFiles(rawFiles: unknown): boolean {
  return Object.keys(normalizeSandboxFiles(rawFiles).files).length > 0;
}

export function parseSandboxIdFromUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;
  const match = url.trim().match(E2B_HOST_SANDBOX_ID_REGEX);
  return match?.[1] ?? null;
}

export function detectMissingPackages(files: ProjectFilesMap): string[] {
  const needed = new Set<string>();

  const packageJsonContent = files["package.json"];
  if (typeof packageJsonContent === "string") {
    try {
      const parsed = JSON.parse(packageJsonContent) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const allDeps = {
        ...(parsed.dependencies ?? {}),
        ...(parsed.devDependencies ?? {}),
      };
      for (const pkg of Object.keys(allDeps)) {
        if (KNOWN_INSTALLABLE_PACKAGES.includes(pkg) && SAFE_NPM_PACKAGE_REGEX.test(pkg)) {
          needed.add(pkg);
        }
      }
    } catch {
      // Ignore malformed package.json during package detection
    }
  }

  const importRegex = /(?:from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|require\s*\(\s*["']([^"']+)["']\s*\))/g;

  for (const [filePath, content] of Object.entries(files)) {
    if (!/\.(?:[cm]?[jt]sx?)$/i.test(filePath)) continue;
    let match: RegExpExecArray | null;
    while ((match = importRegex.exec(content)) !== null) {
      const specifier = match[1] || match[2] || match[3];
      if (!specifier || specifier.startsWith(".") || specifier.startsWith("@/")) continue;

      const pkgName = specifier.startsWith("@")
        ? specifier.split("/").slice(0, 2).join("/")
        : specifier.split("/")[0];

      if (KNOWN_INSTALLABLE_PACKAGES.includes(pkgName) && SAFE_NPM_PACKAGE_REGEX.test(pkgName)) {
        needed.add(pkgName);
        if (pkgName === "three") {
          needed.add("@types/three");
        }
      }
    }
  }

  return Array.from(needed).filter((pkg) => SAFE_NPM_PACKAGE_REGEX.test(pkg));
}

export function isSandboxExpiredError(error: unknown): boolean {
  if (error instanceof SandboxNotFoundError) return true;
  if (!error || typeof error !== "object") {
    return typeof error === "string" && /not\s*found|expired|stopped|closed|404|410/i.test(error);
  }

  const maybeError = error as { name?: string; message?: string; status?: number; statusCode?: number };
  if (maybeError.name === "SandboxNotFoundError" || maybeError.name === "NotFoundError") {
    return true;
  }
  if (maybeError.status === 404 || maybeError.status === 410) return true;
  if (maybeError.statusCode === 404 || maybeError.statusCode === 410) return true;

  const message = maybeError.message ?? "";
  return /sandbox.*(?:not\s*found|expired|stopped|paused|killed|closed)|404|410/i.test(message);
}

export type TimeoutDecision =
  | { action: "extend"; newExpiresAt: Date; newTimeoutMs: number; newExtensions: number; reason: string }
  | { action: "noop"; reason: string }
  | { action: "limit_reached"; reason: string }
  | { action: "stop_idle"; reason: string };

export function computeTimeoutExtension(params: {
  now: Date;
  userActive: boolean;
  sandboxCreatedAt: Date | null;
  sandboxExpiresAt: Date | null;
  sandboxLastActiveAt: Date | null;
  extensionCount: number;
  extensionStepMs?: number;
  idleThresholdMs?: number;
  renewWindowMs?: number;
  maxExtensions?: number;
  maxLifetimeMs?: number;
}): TimeoutDecision {
  const stepMs = params.extensionStepMs ?? SANDBOX_EXTENSION_STEP_MS;
  const idleThresholdMs = params.idleThresholdMs ?? SANDBOX_IDLE_THRESHOLD_MS;
  const renewWindowMs = params.renewWindowMs ?? SANDBOX_RENEW_WINDOW_MS;
  const maxExtensions = params.maxExtensions ?? SANDBOX_MAX_EXTENSIONS;
  const maxLifetimeMs = params.maxLifetimeMs ?? SANDBOX_MAX_LIFETIME_MS;

  const nowMs = params.now.getTime();
  const lastActiveMs = params.sandboxLastActiveAt?.getTime() ?? params.sandboxCreatedAt?.getTime() ?? nowMs;

  if (!params.userActive && nowMs - lastActiveMs >= idleThresholdMs) {
    return {
      action: "stop_idle",
      reason: "Sandbox has been idle beyond the allowed threshold.",
    };
  }

  if (!params.userActive) {
    return {
      action: "noop",
      reason: "User is not currently active; sandbox timeout will not be extended.",
    };
  }

  const sessionStartMs = params.sandboxCreatedAt?.getTime() ?? nowMs;
  const hardCapMs = sessionStartMs + maxLifetimeMs;

  if (params.sandboxExpiresAt) {
    const remainingMs = params.sandboxExpiresAt.getTime() - nowMs;
    if (remainingMs > renewWindowMs) {
      return {
        action: "noop",
        reason: "Sandbox still has enough remaining time.",
      };
    }
  }

  if (params.extensionCount >= maxExtensions) {
    return {
      action: "limit_reached",
      reason: `Maximum sandbox extension limit (${maxExtensions}) reached. Reopen or restore to start a fresh sandbox.`,
    };
  }

  const proposedExpiryMs = Math.min(nowMs + stepMs, hardCapMs);
  const currentExpiryMs = params.sandboxExpiresAt?.getTime() ?? nowMs;

  if (proposedExpiryMs <= currentExpiryMs || proposedExpiryMs <= nowMs + 60_000) {
    return {
      action: "limit_reached",
      reason: "Maximum sandbox lifetime reached. Reopen or restore to start a fresh sandbox.",
    };
  }

  return {
    action: "extend",
    newExpiresAt: new Date(proposedExpiryMs),
    newTimeoutMs: proposedExpiryMs - nowMs,
    newExtensions: params.extensionCount + 1,
    reason: "Sandbox timeout extended while user is active.",
  };
}

export function isFragmentExpiredByTime(
  fragment: Pick<FragmentLifecycleRecord, "sandboxStatus" | "sandboxExpiresAt">,
  now: Date = new Date(),
): boolean {
  if (
    fragment.sandboxStatus === "EXPIRED" ||
    fragment.sandboxStatus === "STOPPED" ||
    fragment.sandboxStatus === "ERROR"
  ) {
    return true;
  }
  if (fragment.sandboxExpiresAt && fragment.sandboxExpiresAt.getTime() <= now.getTime()) {
    return true;
  }
  return false;
}

function wrapSandbox(sandbox: Sandbox): SandboxHandle {
  return {
    sandboxId: sandbox.sandboxId,
    isRunning: () => sandbox.isRunning(),
    setTimeout: (timeoutMs: number) => sandbox.setTimeout(timeoutMs),
    kill: () => sandbox.kill(),
    getHost: (port: number) => sandbox.getHost(port),
    writeFiles: async (entries) => {
      if (entries.length === 0) return;
      await sandbox.files.write(entries);
    },
    removeFile: async (path: string) => {
      await sandbox.files.remove(path);
    },
    runCommand: async (command: string) => {
      const result = await sandbox.commands.run(command);
      return {
        stdout: result.stdout ?? "",
        stderr: result.stderr ?? "",
        exitCode: result.exitCode ?? 0,
      };
    },
  };
}

export function createE2BSandboxAdapter(): SandboxAdapter {
  return {
    isConfigured: () => Boolean(process.env.E2B_API_KEY?.trim()),
    connect: async (sandboxId: string) => {
      const sandbox = await Sandbox.connect(sandboxId);
      return wrapSandbox(sandbox);
    },
    create: async (template: string, timeoutMs: number) => {
      const sandbox = await Sandbox.create(template, { timeoutMs });
      return wrapSandbox(sandbox);
    },
    killById: async (sandboxId: string) => {
      return await Sandbox.kill(sandboxId);
    },
  };
}

export async function restoreFilesIntoSandbox(
  sandbox: SandboxHandle,
  files: ProjectFilesMap,
): Promise<{ restoredFileCount: number; installedPackages: string[] }> {
  const entries = Object.entries(files).map(([relativePath, data]) => ({
    path: `${SANDBOX_PROJECT_ROOT}/${relativePath}`,
    data,
  }));

  if (entries.length > 0) {
    await sandbox.writeFiles(entries);
  }

  const candidatePackages = detectMissingPackages(files);
  const installedPackages: string[] = [];

  if (candidatePackages.length > 0) {
    const checkList = JSON.stringify(candidatePackages);
    const checkScript = `node -e 'const pkgs=${checkList}; const missing=pkgs.filter(p=>{try{require.resolve(p,{paths:["${SANDBOX_PROJECT_ROOT}"]});return false}catch{return true}}); console.log(missing.join(" "));'`;
    try {
      const checkRes = await sandbox.runCommand(checkScript);
      const missing = checkRes.stdout
        .trim()
        .split(/\s+/)
        .filter((pkg) => pkg && SAFE_NPM_PACKAGE_REGEX.test(pkg) && candidatePackages.includes(pkg));

      if (missing.length > 0) {
        const installCmd = `cd ${SANDBOX_PROJECT_ROOT} && npm install ${missing.join(" ")} --legacy-peer-deps --yes`;
        const installRes = await sandbox.runCommand(installCmd);
        if (installRes.exitCode === 0) {
          installedPackages.push(...missing);
        }
      }
    } catch {
      // Best-effort package check; template already ships core dependencies.
    }
  }

  return {
    restoredFileCount: entries.length,
    installedPackages,
  };
}

export async function waitForSandboxServer(
  sandbox: SandboxHandle,
  port: number = SANDBOX_PORT,
  timeoutMs: number = SANDBOX_READY_TIMEOUT_MS,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  const safePort = Number.isInteger(port) && port > 0 && port < 65536 ? port : SANDBOX_DEFAULT_PORT_FALLBACK;

  while (Date.now() < deadline) {
    try {
      const res = await sandbox.runCommand(
        `curl -s -o /dev/null -w "%{http_code}" http://localhost:${safePort} || echo 000`,
      );
      const code = Number.parseInt(res.stdout.trim(), 10);
      if (code >= 200 && code < 500) {
        return true;
      }
    } catch {
      // Continue retrying until deadline
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  return false;
}

export class SandboxOwnershipError extends Error {
  readonly code: "NOT_FOUND" | "FORBIDDEN";
  constructor(code: "NOT_FOUND" | "FORBIDDEN", message: string) {
    super(message);
    this.name = "SandboxOwnershipError";
    this.code = code;
  }
}

export function createPrismaSandboxRepository(
  prismaClient: {
    fragment: {
      findUnique: (...args: never[]) => Promise<unknown>;
      updateMany: (...args: never[]) => Promise<{ count: number }>;
      update: (...args: never[]) => Promise<unknown>;
      findMany: (...args: never[]) => Promise<unknown[]>;
    };
  },
): SandboxRepository {
  type RawFragment = {
    id: string;
    sandboxUrl: string;
    title: string;
    files: unknown;
    sandboxId: string | null;
    sandboxStatus: SandboxLifecycleStatus;
    sandboxCreatedAt: Date | null;
    sandboxExpiresAt: Date | null;
    sandboxLastActiveAt: Date | null;
    sandboxRestoredAt: Date | null;
    sandboxExtensions: number;
    updatedAt: Date;
    message: { project: { userId: string } };
  };

  const toRecord = (row: RawFragment): FragmentLifecycleRecord => ({
    id: row.id,
    sandboxUrl: row.sandboxUrl,
    title: row.title,
    files: row.files,
    sandboxId: row.sandboxId ?? null,
    sandboxStatus: row.sandboxStatus ?? "UNKNOWN",
    sandboxCreatedAt: row.sandboxCreatedAt ?? null,
    sandboxExpiresAt: row.sandboxExpiresAt ?? null,
    sandboxLastActiveAt: row.sandboxLastActiveAt ?? null,
    sandboxRestoredAt: row.sandboxRestoredAt ?? null,
    sandboxExtensions: row.sandboxExtensions ?? 0,
    updatedAt: row.updatedAt,
    ownerUserId: row.message.project.userId,
  });

  const findUnique = prismaClient.fragment.findUnique as unknown as (args: unknown) => Promise<RawFragment | null>;
  const updateMany = prismaClient.fragment.updateMany as unknown as (args: unknown) => Promise<{ count: number }>;
  const update = prismaClient.fragment.update as unknown as (args: unknown) => Promise<unknown>;
  const findMany = prismaClient.fragment.findMany as unknown as (args: unknown) => Promise<RawFragment[]>;

  return {
    findFragmentWithOwner: async (fragmentId) => {
      const row = await findUnique({
        where: { id: fragmentId },
        select: {
          id: true,
          sandboxUrl: true,
          title: true,
          files: true,
          sandboxId: true,
          sandboxStatus: true,
          sandboxCreatedAt: true,
          sandboxExpiresAt: true,
          sandboxLastActiveAt: true,
          sandboxRestoredAt: true,
          sandboxExtensions: true,
          updatedAt: true,
          message: {
            select: {
              project: {
                select: { userId: true },
              },
            },
          },
        },
      });
      return row ? toRecord(row) : null;
    },
    tryAcquireRestoreLock: async (fragmentId, now, staleBefore) => {
      const res = await updateMany({
        where: {
          id: fragmentId,
          OR: [
            { sandboxStatus: { not: "RESTORING" } },
            { sandboxLastActiveAt: null },
            { sandboxLastActiveAt: { lt: staleBefore } },
          ],
        },
        data: {
          sandboxStatus: "RESTORING",
          sandboxLastActiveAt: now,
        },
      });
      return res.count > 0;
    },
    updateFragment: async (fragmentId, data) => {
      await update({
        where: { id: fragmentId },
        data,
      });
    },
    findIdleRunningFragments: async (idleBefore, limit) => {
      const rows = await findMany({
        where: {
          sandboxStatus: "RUNNING",
          sandboxId: { not: null },
          OR: [
            { sandboxLastActiveAt: { lt: idleBefore } },
            {
              AND: [
                { sandboxLastActiveAt: null },
                { updatedAt: { lt: idleBefore } },
              ],
            },
          ],
        },
        take: limit,
        select: {
          id: true,
          sandboxUrl: true,
          title: true,
          files: true,
          sandboxId: true,
          sandboxStatus: true,
          sandboxCreatedAt: true,
          sandboxExpiresAt: true,
          sandboxLastActiveAt: true,
          sandboxRestoredAt: true,
          sandboxExtensions: true,
          updatedAt: true,
          message: {
            select: {
              project: {
                select: { userId: true },
              },
            },
          },
        },
      });
      return rows.map(toRecord);
    },
  };
}

async function getDefaultDeps(): Promise<Required<Pick<SandboxServiceDeps, "adapter" | "repo" | "now" | "readyTimeoutMs">>> {
  const { prisma } = await import("./db");
  return {
    adapter: createE2BSandboxAdapter(),
    repo: createPrismaSandboxRepository(prisma as never),
    now: () => new Date(),
    readyTimeoutMs: SANDBOX_READY_TIMEOUT_MS,
  };
}

async function resolveDeps(deps?: SandboxServiceDeps) {
  if (deps?.adapter && deps?.repo) {
    return {
      adapter: deps.adapter,
      repo: deps.repo,
      now: deps.now ?? (() => new Date()),
      readyTimeoutMs: deps.readyTimeoutMs ?? SANDBOX_READY_TIMEOUT_MS,
    };
  }
  const defaults = await getDefaultDeps();
  return {
    adapter: deps?.adapter ?? defaults.adapter,
    repo: deps?.repo ?? defaults.repo,
    now: deps?.now ?? defaults.now,
    readyTimeoutMs: deps?.readyTimeoutMs ?? defaults.readyTimeoutMs,
  };
}

async function verifyOwnership(
  repo: SandboxRepository,
  fragmentId: string,
  userId: string,
): Promise<FragmentLifecycleRecord> {
  const record = await repo.findFragmentWithOwner(fragmentId);
  if (!record) {
    throw new SandboxOwnershipError("NOT_FOUND", "Project version not found.");
  }
  if (record.ownerUserId !== userId) {
    throw new SandboxOwnershipError("FORBIDDEN", "You do not have access to this project.");
  }
  return record;
}

export async function ensureProjectSandbox(
  params: {
    fragmentId: string;
    userId: string;
    forceRestore?: boolean;
  },
  deps?: SandboxServiceDeps,
): Promise<EnsureSandboxOutcome> {
  const resolved = await resolveDeps(deps);
  // Always check ownership BEFORE joining any in-flight restore promise!
  const initialRecord = await verifyOwnership(resolved.repo, params.fragmentId, params.userId);

  const existingPromise = inFlightRestores.get(params.fragmentId);
  if (existingPromise) {
    return await existingPromise;
  }

  const runRestore = async (): Promise<EnsureSandboxOutcome> => {
    const now = resolved.now();
    const { files: savedFiles, skipped: skippedFiles } = normalizeSandboxFiles(initialRecord.files);
    const fileCount = Object.keys(savedFiles).length;

    if (!resolved.adapter.isConfigured()) {
      return {
        status: "unavailable",
        sandboxUrl: initialRecord.sandboxUrl,
        sandboxStatus: initialRecord.sandboxStatus,
        fileCount,
        fallbackEligible: fileCount > 0,
        message:
          "Live sandbox previews are currently unavailable because E2B is not configured. Saved project files remain intact in the database.",
      };
    }

    const candidateSandboxId =
      initialRecord.sandboxId || parseSandboxIdFromUrl(initialRecord.sandboxUrl);

    // Try reusing the existing sandbox if it is still running and not explicitly force-restored.
    if (
      !params.forceRestore &&
      candidateSandboxId &&
      initialRecord.sandboxStatus !== "STOPPED"
    ) {
      try {
        const existingSandbox = await resolved.adapter.connect(candidateSandboxId);
        const running = await existingSandbox.isRunning();
        if (running) {
          const liveUrl = `https://${existingSandbox.getHost(SANDBOX_PORT)}`;
          const expiresAt = initialRecord.sandboxExpiresAt && initialRecord.sandboxExpiresAt.getTime() > now.getTime()
            ? initialRecord.sandboxExpiresAt
            : new Date(now.getTime() + SANDBOX_TIMEOUT);

          await resolved.repo.updateFragment(initialRecord.id, {
            sandboxId: existingSandbox.sandboxId,
            sandboxUrl: liveUrl,
            sandboxStatus: "RUNNING",
            sandboxLastActiveAt: now,
            sandboxCreatedAt: initialRecord.sandboxCreatedAt ?? now,
            sandboxExpiresAt: expiresAt,
          });

          return {
            status: "ready",
            sandboxId: existingSandbox.sandboxId,
            sandboxUrl: liveUrl,
            restored: false,
            sandboxStatus: "RUNNING",
            expiresAt: expiresAt.toISOString(),
            lastActiveAt: now.toISOString(),
            extensionsUsed: initialRecord.sandboxExtensions,
            maxExtensions: SANDBOX_MAX_EXTENSIONS,
            restoredFileCount: 0,
            skippedFiles,
            installedPackages: [],
            message: "Connected to your running preview sandbox.",
          };
        }
      } catch (err) {
        if (!isSandboxExpiredError(err)) {
          // Non-expiry connection failure: fall through to restore if we have saved files.
          console.warn("[sandbox-lifecycle] Failed connecting to existing sandbox:", err);
        }
      }
    }

    // Cannot restore without saved project files; never boot an empty paid sandbox.
    if (fileCount === 0) {
      await resolved.repo.updateFragment(initialRecord.id, {
        sandboxStatus: "EXPIRED",
      });
      return {
        status: "missing_files",
        sandboxUrl: initialRecord.sandboxUrl,
        sandboxStatus: "EXPIRED",
        fileCount: 0,
        fallbackEligible: false,
        message:
          "This preview's sandbox expired and no saved project files were found in the database to restore it.",
      };
    }

    // Acquire DB-level restore lock to prevent duplicate sandboxes across serverless instances.
    const staleBefore = new Date(now.getTime() - SANDBOX_RESTORE_LOCK_STALE_MS);
    const acquired = await resolved.repo.tryAcquireRestoreLock(initialRecord.id, now, staleBefore);
    if (!acquired) {
      const latest = await resolved.repo.findFragmentWithOwner(initialRecord.id);
      if (latest?.sandboxStatus === "RUNNING" && latest.sandboxId) {
        return {
          status: "ready",
          sandboxId: latest.sandboxId,
          sandboxUrl: latest.sandboxUrl,
          restored: false,
          sandboxStatus: "RUNNING",
          expiresAt: latest.sandboxExpiresAt?.toISOString() ?? null,
          lastActiveAt: latest.sandboxLastActiveAt?.toISOString() ?? null,
          extensionsUsed: latest.sandboxExtensions,
          maxExtensions: SANDBOX_MAX_EXTENSIONS,
          restoredFileCount: 0,
          skippedFiles,
          installedPackages: [],
          message: "Preview sandbox is already running.",
        };
      }
      return {
        status: "error",
        sandboxUrl: initialRecord.sandboxUrl,
        sandboxStatus: "RESTORING",
        fileCount,
        fallbackEligible: true,
        message:
          "A restore for this project is already in progress. Please wait a moment and try again.",
      };
    }

    let createdSandbox: SandboxHandle | null = null;
    try {
      createdSandbox = await resolved.adapter.create(SANDBOX_TEMPLATE, SANDBOX_TIMEOUT);
      const { restoredFileCount, installedPackages } = await restoreFilesIntoSandbox(
        createdSandbox,
        savedFiles,
      );
      await waitForSandboxServer(createdSandbox, SANDBOX_PORT, resolved.readyTimeoutMs);

      const newUrl = `https://${createdSandbox.getHost(SANDBOX_PORT)}`;
      const expiresAt = new Date(now.getTime() + SANDBOX_TIMEOUT);

      await resolved.repo.updateFragment(initialRecord.id, {
        sandboxId: createdSandbox.sandboxId,
        sandboxUrl: newUrl,
        sandboxStatus: "RUNNING",
        sandboxCreatedAt: now,
        sandboxRestoredAt: now,
        sandboxExpiresAt: expiresAt,
        sandboxLastActiveAt: now,
        sandboxExtensions: 0,
      });

      return {
        status: "ready",
        sandboxId: createdSandbox.sandboxId,
        sandboxUrl: newUrl,
        restored: true,
        sandboxStatus: "RUNNING",
        expiresAt: expiresAt.toISOString(),
        lastActiveAt: now.toISOString(),
        extensionsUsed: 0,
        maxExtensions: SANDBOX_MAX_EXTENSIONS,
        restoredFileCount,
        skippedFiles,
        installedPackages,
        message: `Restored ${restoredFileCount} saved file${restoredFileCount === 1 ? "" : "s"} into a fresh preview sandbox.`,
      };
    } catch (error) {
      // Prevent leaking a paid orphan sandbox if restoring files fails.
      if (createdSandbox) {
        await createdSandbox.kill().catch(() => undefined);
      }

      await resolved.repo.updateFragment(initialRecord.id, {
        sandboxStatus: "ERROR",
        sandboxId: null,
        sandboxExpiresAt: null,
      });

      return {
        status: "error",
        sandboxUrl: initialRecord.sandboxUrl,
        sandboxStatus: "ERROR",
        fileCount,
        fallbackEligible: true,
        message:
          error instanceof Error
            ? `Failed to restore preview sandbox: ${error.message}`
            : "Failed to restore preview sandbox. Your saved files are safe; please retry.",
      };
    }
  };

  const promise = runRestore().finally(() => {
    inFlightRestores.delete(params.fragmentId);
  });

  inFlightRestores.set(params.fragmentId, promise);
  return await promise;
}

export async function recordActivityAndExtendSandbox(
  params: {
    fragmentId: string;
    userId: string;
    userActive: boolean;
  },
  deps?: SandboxServiceDeps,
): Promise<{
  action: "extended" | "noop" | "limit_reached" | "stopped" | "expired" | "unavailable";
  expiresAt: string | null;
  extensionsUsed: number;
  maxExtensions: number;
  message: string;
}> {
  const resolved = await resolveDeps(deps);
  const record = await verifyOwnership(resolved.repo, params.fragmentId, params.userId);
  const now = resolved.now();

  if (!resolved.adapter.isConfigured()) {
    return {
      action: "unavailable",
      expiresAt: record.sandboxExpiresAt?.toISOString() ?? null,
      extensionsUsed: record.sandboxExtensions,
      maxExtensions: SANDBOX_MAX_EXTENSIONS,
      message: "E2B is not configured.",
    };
  }

  if (!record.sandboxId || record.sandboxStatus !== "RUNNING") {
    return {
      action: "expired",
      expiresAt: record.sandboxExpiresAt?.toISOString() ?? null,
      extensionsUsed: record.sandboxExtensions,
      maxExtensions: SANDBOX_MAX_EXTENSIONS,
      message: "Sandbox is not currently running.",
    };
  }

  const decision = computeTimeoutExtension({
    now,
    userActive: params.userActive,
    sandboxCreatedAt: record.sandboxCreatedAt,
    sandboxExpiresAt: record.sandboxExpiresAt,
    sandboxLastActiveAt: record.sandboxLastActiveAt,
    extensionCount: record.sandboxExtensions,
  });

  if (decision.action === "stop_idle") {
    await resolved.adapter.killById(record.sandboxId).catch(() => false);
    await resolved.repo.updateFragment(record.id, {
      sandboxStatus: "STOPPED",
      sandboxId: null,
      sandboxExpiresAt: null,
    });
    return {
      action: "stopped",
      expiresAt: null,
      extensionsUsed: record.sandboxExtensions,
      maxExtensions: SANDBOX_MAX_EXTENSIONS,
      message: decision.reason,
    };
  }

  if (decision.action === "noop") {
    if (params.userActive) {
      await resolved.repo.updateFragment(record.id, {
        sandboxLastActiveAt: now,
      });
    }
    return {
      action: "noop",
      expiresAt: record.sandboxExpiresAt?.toISOString() ?? null,
      extensionsUsed: record.sandboxExtensions,
      maxExtensions: SANDBOX_MAX_EXTENSIONS,
      message: decision.reason,
    };
  }

  if (decision.action === "limit_reached") {
    await resolved.repo.updateFragment(record.id, {
      sandboxLastActiveAt: now,
    });
    return {
      action: "limit_reached",
      expiresAt: record.sandboxExpiresAt?.toISOString() ?? null,
      extensionsUsed: record.sandboxExtensions,
      maxExtensions: SANDBOX_MAX_EXTENSIONS,
      message: decision.reason,
    };
  }

  try {
    const sandbox = await resolved.adapter.connect(record.sandboxId);
    const running = await sandbox.isRunning();
    if (!running) {
      await resolved.repo.updateFragment(record.id, {
        sandboxStatus: "EXPIRED",
        sandboxId: null,
        sandboxExpiresAt: null,
      });
      return {
        action: "expired",
        expiresAt: null,
        extensionsUsed: record.sandboxExtensions,
        maxExtensions: SANDBOX_MAX_EXTENSIONS,
        message: "Sandbox has already expired.",
      };
    }

    await sandbox.setTimeout(decision.newTimeoutMs);
    await resolved.repo.updateFragment(record.id, {
      sandboxExpiresAt: decision.newExpiresAt,
      sandboxLastActiveAt: now,
      sandboxExtensions: decision.newExtensions,
    });

    return {
      action: "extended",
      expiresAt: decision.newExpiresAt.toISOString(),
      extensionsUsed: decision.newExtensions,
      maxExtensions: SANDBOX_MAX_EXTENSIONS,
      message: decision.reason,
    };
  } catch (error) {
    if (isSandboxExpiredError(error)) {
      await resolved.repo.updateFragment(record.id, {
        sandboxStatus: "EXPIRED",
        sandboxId: null,
        sandboxExpiresAt: null,
      });
      return {
        action: "expired",
        expiresAt: null,
        extensionsUsed: record.sandboxExtensions,
        maxExtensions: SANDBOX_MAX_EXTENSIONS,
        message: "Sandbox has already expired.",
      };
    }
    throw error;
  }
}

export async function stopProjectSandbox(
  params: { fragmentId: string; userId: string },
  deps?: SandboxServiceDeps,
): Promise<{ stopped: boolean; sandboxStatus: "STOPPED" }> {
  const resolved = await resolveDeps(deps);
  const record = await verifyOwnership(resolved.repo, params.fragmentId, params.userId);

  let stopped = false;
  if (record.sandboxId && resolved.adapter.isConfigured()) {
    stopped = await resolved.adapter.killById(record.sandboxId).catch(() => false);
  }

  await resolved.repo.updateFragment(record.id, {
    sandboxStatus: "STOPPED",
    sandboxId: null,
    sandboxExpiresAt: null,
  });

  return { stopped, sandboxStatus: "STOPPED" };
}

export async function stopIdleSandboxes(
  deps?: SandboxServiceDeps & { limit?: number; idleThresholdMs?: number },
): Promise<{ checked: number; stopped: number; errors: number }> {
  const resolved = await resolveDeps(deps);
  const now = resolved.now();
  const idleBefore = new Date(now.getTime() - (deps?.idleThresholdMs ?? SANDBOX_IDLE_THRESHOLD_MS));
  const limit = deps?.limit ?? 50;

  const idleFragments = await resolved.repo.findIdleRunningFragments(idleBefore, limit);
  let stopped = 0;
  let errors = 0;

  for (const fragment of idleFragments) {
    try {
      if (fragment.sandboxId && resolved.adapter.isConfigured()) {
        await resolved.adapter.killById(fragment.sandboxId).catch(() => false);
      }
      await resolved.repo.updateFragment(fragment.id, {
        sandboxStatus: "STOPPED",
        sandboxId: null,
        sandboxExpiresAt: null,
      });
      stopped += 1;
    } catch {
      errors += 1;
    }
  }

  return { checked: idleFragments.length, stopped, errors };
}

export async function saveFragmentProjectFiles(
  params: {
    fragmentId: string;
    userId: string;
    files: ProjectFilesMap;
    deletedPaths?: string[];
    replaceAll?: boolean;
  },
  deps?: SandboxServiceDeps,
): Promise<{
  files: ProjectFilesMap;
  skipped: string[];
  syncedToSandbox: boolean;
  sandboxExpired: boolean;
}> {
  const resolved = await resolveDeps(deps);
  const record = await verifyOwnership(resolved.repo, params.fragmentId, params.userId);
  const now = resolved.now();

  const normalizedIncoming = normalizeSandboxFiles(params.files);
  const completeFiles = params.replaceAll
    ? normalizedIncoming.files
    : mergeProjectFiles(record.files, normalizedIncoming.files, params.deletedPaths);

  await resolved.repo.updateFragment(record.id, {
    files: completeFiles,
    sandboxLastActiveAt: record.sandboxStatus === "RUNNING" ? now : record.sandboxLastActiveAt,
  });

  let syncedToSandbox = false;
  let sandboxExpired = false;

  if (record.sandboxId && record.sandboxStatus === "RUNNING" && resolved.adapter.isConfigured()) {
    try {
      const sandbox = await resolved.adapter.connect(record.sandboxId);
      const running = await sandbox.isRunning();
      if (!running) {
        sandboxExpired = true;
        await resolved.repo.updateFragment(record.id, {
          sandboxStatus: "EXPIRED",
          sandboxId: null,
          sandboxExpiresAt: null,
        });
      } else {
        const writeEntries = Object.entries(normalizedIncoming.files).map(([rel, data]) => ({
          path: `${SANDBOX_PROJECT_ROOT}/${rel}`,
          data,
        }));
        if (writeEntries.length > 0) {
          await sandbox.writeFiles(writeEntries);
        }
        if (params.deletedPaths && sandbox.removeFile) {
          for (const rawPath of params.deletedPaths) {
            const rel = normalizeSandboxPath(rawPath);
            if (rel) {
              await sandbox.removeFile(`${SANDBOX_PROJECT_ROOT}/${rel}`).catch(() => undefined);
            }
          }
        }
        syncedToSandbox = true;
      }
    } catch (error) {
      if (isSandboxExpiredError(error)) {
        sandboxExpired = true;
        await resolved.repo.updateFragment(record.id, {
          sandboxStatus: "EXPIRED",
          sandboxId: null,
          sandboxExpiresAt: null,
        });
      }
    }
  }

  return {
    files: completeFiles,
    skipped: normalizedIncoming.skipped,
    syncedToSandbox,
    sandboxExpired,
  };
}

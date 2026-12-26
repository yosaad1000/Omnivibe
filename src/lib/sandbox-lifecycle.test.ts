import assert from "node:assert/strict";
import test from "node:test";

import {
  SANDBOX_EXTENSION_STEP_MS,
  SANDBOX_IDLE_THRESHOLD_MS,
  SANDBOX_MAX_EXTENSIONS,
  SANDBOX_MAX_LIFETIME_MS,
  SandboxOwnershipError,
  computeTimeoutExtension,
  detectMissingPackages,
  ensureProjectSandbox,
  isSandboxExpiredError,
  mergeProjectFiles,
  normalizeSandboxFiles,
  normalizeSandboxPath,
  parseSandboxIdFromUrl,
  recordActivityAndExtendSandbox,
  resetInFlightRestoresForTest,
  saveFragmentProjectFiles,
  stopIdleSandboxes,
  stopProjectSandbox,
  type FragmentLifecycleRecord,
  type SandboxAdapter,
  type SandboxHandle,
  type SandboxRepository,
} from "./sandbox-lifecycle";

function createFakeRecord(overrides: Partial<FragmentLifecycleRecord> = {}): FragmentLifecycleRecord {
  const now = new Date("2026-12-27T00:00:00.000Z");
  return {
    id: "frag-1",
    sandboxUrl: "https://3000-old-sbx-123.e2b.app",
    title: "Test App",
    files: {
      "app/page.tsx": `"use client"\nimport * as THREE from "three";\nexport default function Page() { return <div>Hi</div>; }`,
      "app/components/card.tsx": "export function Card() { return <div />; }",
    },
    sandboxId: "old-sbx-123",
    sandboxStatus: "EXPIRED",
    sandboxCreatedAt: new Date(now.getTime() - 40 * 60_000),
    sandboxExpiresAt: new Date(now.getTime() - 10 * 60_000),
    sandboxLastActiveAt: new Date(now.getTime() - 20 * 60_000),
    sandboxRestoredAt: null,
    sandboxExtensions: 0,
    updatedAt: new Date(now.getTime() - 20 * 60_000),
    ownerUserId: "user-1",
    ...overrides,
  };
}

function createFakeHarness(initialRecords: FragmentLifecycleRecord[], options?: {
  configured?: boolean;
  runningIds?: Set<string>;
  failWrite?: boolean;
  now?: Date;
}) {
  const records = new Map(initialRecords.map((r) => [r.id, { ...r }]));
  const runningIds = new Set(options?.runningIds ?? []);
  const createdIds: string[] = [];
  const killedIds: string[] = [];
  const writtenEntries: Array<{ sandboxId: string; path: string; data: string }> = [];
  const removedPaths: Array<{ sandboxId: string; path: string }> = [];
  const commandsRun: Array<{ sandboxId: string; command: string }> = [];
  const timeoutUpdates: Array<{ sandboxId: string; timeoutMs: number }> = [];
  let seq = 0;

  const makeHandle = (sandboxId: string): SandboxHandle => ({
    sandboxId,
    isRunning: async () => runningIds.has(sandboxId),
    setTimeout: async (timeoutMs: number) => {
      timeoutUpdates.push({ sandboxId, timeoutMs });
    },
    kill: async () => {
      runningIds.delete(sandboxId);
      killedIds.push(sandboxId);
    },
    getHost: (port: number) => `${port}-${sandboxId}.e2b.app`,
    writeFiles: async (entries) => {
      if (options?.failWrite) {
        throw new Error("Disk write failed");
      }
      for (const e of entries) {
        writtenEntries.push({ sandboxId, path: e.path, data: e.data });
      }
    },
    removeFile: async (path: string) => {
      removedPaths.push({ sandboxId, path });
    },
    runCommand: async (command: string) => {
      commandsRun.push({ sandboxId, command });
      if (command.includes("require.resolve")) {
        return { stdout: "three @types/three\n", stderr: "", exitCode: 0 };
      }
      if (command.includes("curl")) {
        return { stdout: "200", stderr: "", exitCode: 0 };
      }
      return { stdout: "", stderr: "", exitCode: 0 };
    },
  });

  const adapter: SandboxAdapter = {
    isConfigured: () => options?.configured ?? true,
    connect: async (sandboxId) => {
      if (!runningIds.has(sandboxId)) {
        const err = new Error(`Sandbox ${sandboxId} not found`);
        err.name = "SandboxNotFoundError";
        throw err;
      }
      return makeHandle(sandboxId);
    },
    create: async () => {
      seq += 1;
      const newId = `new-sbx-${seq}`;
      await new Promise((resolve) => setTimeout(resolve, 10));
      runningIds.add(newId);
      createdIds.push(newId);
      return makeHandle(newId);
    },
    killById: async (sandboxId) => {
      const existed = runningIds.delete(sandboxId);
      killedIds.push(sandboxId);
      return existed;
    },
  };

  const repo: SandboxRepository = {
    findFragmentWithOwner: async (fragmentId) => {
      const rec = records.get(fragmentId);
      return rec ? { ...rec } : null;
    },
    tryAcquireRestoreLock: async (fragmentId, now, staleBefore) => {
      const rec = records.get(fragmentId);
      if (!rec) return false;
      const lockStale =
        rec.sandboxStatus !== "RESTORING" ||
        !rec.sandboxLastActiveAt ||
        rec.sandboxLastActiveAt.getTime() < staleBefore.getTime();
      if (!lockStale) return false;
      rec.sandboxStatus = "RESTORING";
      rec.sandboxLastActiveAt = now;
      return true;
    },
    updateFragment: async (fragmentId, data) => {
      const rec = records.get(fragmentId);
      if (!rec) return;
      Object.assign(rec, data);
    },
    findIdleRunningFragments: async (idleBefore, limit) => {
      const list = Array.from(records.values())
        .filter((r) => r.sandboxStatus === "RUNNING" && r.sandboxId)
        .filter((r) => (r.sandboxLastActiveAt ?? r.updatedAt).getTime() < idleBefore.getTime())
        .slice(0, limit);
      return list.map((r) => ({ ...r }));
    },
  };

  const nowDate = options?.now ?? new Date("2026-12-27T00:00:00.000Z");

  return {
    records,
    createdIds,
    killedIds,
    writtenEntries,
    removedPaths,
    commandsRun,
    timeoutUpdates,
    deps: {
      adapter,
      repo,
      now: () => nowDate,
      readyTimeoutMs: 2_000,
    },
  };
}

test("normalizeSandboxPath blocks traversal and OS paths while normalizing relative paths", () => {
  assert.equal(normalizeSandboxPath("./app/page.tsx"), "app/page.tsx");
  assert.equal(normalizeSandboxPath("/home/user/app/page.tsx"), "app/page.tsx");
  assert.equal(normalizeSandboxPath("/app/scene.tsx"), "app/scene.tsx");
  assert.equal(normalizeSandboxPath("../secret.env"), null);
  assert.equal(normalizeSandboxPath("/etc/passwd"), null);
  assert.equal(normalizeSandboxPath("app/foo/../../bar.ts"), null);
  assert.equal(normalizeSandboxPath("app/"), null);
  assert.equal(normalizeSandboxPath("file\0.ts"), null);
});

test("mergeProjectFiles preserves existing files and supports updates and deletions", () => {
  const merged = mergeProjectFiles(
    { "app/page.tsx": "old", "app/hero.tsx": "keep", "app/remove.tsx": "bye" },
    { "app/page.tsx": "new", "app/footer.tsx": "added" },
    ["app/remove.tsx"],
  );
  assert.deepEqual(merged, {
    "app/page.tsx": "new",
    "app/hero.tsx": "keep",
    "app/footer.tsx": "added",
  });
});

test("detectMissingPackages only returns allowlisted safe npm packages", () => {
  const pkgs = detectMissingPackages({
    "package.json": JSON.stringify({
      dependencies: {
        three: "^0.187.0",
        "evil; rm -rf /": "1.0.0",
      },
    }),
    "app/page.tsx": `import { motion } from "framer-motion";`,
  });
  assert.ok(pkgs.includes("three"));
  assert.ok(pkgs.includes("framer-motion"));
  assert.ok(!pkgs.some((p) => p.includes("rm -rf")));
});

test("parseSandboxIdFromUrl extracts IDs from legacy E2B URLs", () => {
  assert.equal(parseSandboxIdFromUrl("https://3000-abc123def.e2b.app"), "abc123def");
  assert.equal(parseSandboxIdFromUrl("https://3000-i9x-test.e2b.dev/"), "i9x-test");
  assert.equal(parseSandboxIdFromUrl("https://example.com"), null);
});

test("isSandboxExpiredError detects expiry errors accurately", () => {
  const err = new Error("Sandbox xyz not found");
  err.name = "SandboxNotFoundError";
  assert.equal(isSandboxExpiredError(err), true);
  assert.equal(isSandboxExpiredError({ status: 404 }), true);
  assert.equal(isSandboxExpiredError(new Error("Network timeout")), false);
});

test("computeTimeoutExtension enforces active-only, renew window, idle stop, and hard limits", () => {
  const base = new Date("2026-12-27T00:00:00.000Z");

  // Active within renew window -> extend
  const ext = computeTimeoutExtension({
    now: base,
    userActive: true,
    sandboxCreatedAt: new Date(base.getTime() - 25 * 60_000),
    sandboxExpiresAt: new Date(base.getTime() + 5 * 60_000),
    sandboxLastActiveAt: new Date(base.getTime() - 2 * 60_000),
    extensionCount: 0,
  });
  assert.equal(ext.action, "extend");
  if (ext.action === "extend") {
    assert.equal(ext.newExtensions, 1);
    assert.equal(ext.newTimeoutMs, SANDBOX_EXTENSION_STEP_MS);
  }

  // Enough time left -> noop
  const noop = computeTimeoutExtension({
    now: base,
    userActive: true,
    sandboxCreatedAt: base,
    sandboxExpiresAt: new Date(base.getTime() + 25 * 60_000),
    sandboxLastActiveAt: base,
    extensionCount: 0,
  });
  assert.equal(noop.action, "noop");

  // Idle past threshold -> stop_idle
  const idle = computeTimeoutExtension({
    now: base,
    userActive: false,
    sandboxCreatedAt: new Date(base.getTime() - 30 * 60_000),
    sandboxExpiresAt: new Date(base.getTime() + 5 * 60_000),
    sandboxLastActiveAt: new Date(base.getTime() - SANDBOX_IDLE_THRESHOLD_MS - 1000),
    extensionCount: 0,
  });
  assert.equal(idle.action, "stop_idle");

  // Max extensions reached -> limit_reached
  const cappedExt = computeTimeoutExtension({
    now: base,
    userActive: true,
    sandboxCreatedAt: new Date(base.getTime() - 30 * 60_000),
    sandboxExpiresAt: new Date(base.getTime() + 5 * 60_000),
    sandboxLastActiveAt: base,
    extensionCount: SANDBOX_MAX_EXTENSIONS,
  });
  assert.equal(cappedExt.action, "limit_reached");

  // Hard max lifetime reached -> limit_reached
  const cappedLife = computeTimeoutExtension({
    now: base,
    userActive: true,
    sandboxCreatedAt: new Date(base.getTime() - SANDBOX_MAX_LIFETIME_MS),
    sandboxExpiresAt: new Date(base.getTime() + 1_000),
    sandboxLastActiveAt: base,
    extensionCount: 1,
  });
  assert.equal(cappedLife.action, "limit_reached");
});

test("ensureProjectSandbox enforces ownership before restoring", async () => {
  resetInFlightRestoresForTest();
  const harness = createFakeHarness([createFakeRecord()]);

  await assert.rejects(
    () => ensureProjectSandbox({ fragmentId: "frag-1", userId: "other-user" }, harness.deps),
    (err: unknown) => err instanceof SandboxOwnershipError && err.code === "FORBIDDEN",
  );
  assert.equal(harness.createdIds.length, 0);
});

test("ensureProjectSandbox restores expired legacy project and writes all saved files", async () => {
  resetInFlightRestoresForTest();
  const legacy = createFakeRecord({
    sandboxId: null,
    sandboxStatus: "UNKNOWN",
    sandboxExpiresAt: null,
  });
  const harness = createFakeHarness([legacy]);

  const result = await ensureProjectSandbox({ fragmentId: "frag-1", userId: "user-1" }, harness.deps);
  assert.equal(result.status, "ready");
  if (result.status === "ready") {
    assert.equal(result.restored, true);
    assert.equal(result.restoredFileCount, 2);
    assert.equal(result.sandboxUrl, "https://3000-new-sbx-1.e2b.app");
  }
  assert.equal(harness.createdIds.length, 1);
  assert.equal(harness.writtenEntries.length, 2);
  assert.equal(harness.records.get("frag-1")?.sandboxStatus, "RUNNING");
});

test("ensureProjectSandbox deduplicates concurrent restore requests", async () => {
  resetInFlightRestoresForTest();
  const harness = createFakeHarness([createFakeRecord()]);

  const [a, b] = await Promise.all([
    ensureProjectSandbox({ fragmentId: "frag-1", userId: "user-1" }, harness.deps),
    ensureProjectSandbox({ fragmentId: "frag-1", userId: "user-1" }, harness.deps),
  ]);

  assert.equal(harness.createdIds.length, 1);
  assert.equal(a.status, "ready");
  assert.equal(b.status, "ready");
  if (a.status === "ready" && b.status === "ready") {
    assert.equal(a.sandboxId, b.sandboxId);
  }
});

test("ensureProjectSandbox returns missing_files and does not boot a sandbox when files are empty", async () => {
  resetInFlightRestoresForTest();
  const harness = createFakeHarness([createFakeRecord({ files: {} })]);

  const result = await ensureProjectSandbox({ fragmentId: "frag-1", userId: "user-1" }, harness.deps);
  assert.equal(result.status, "missing_files");
  assert.equal(harness.createdIds.length, 0);
});

test("ensureProjectSandbox cleans up created sandbox if restoring files fails", async () => {
  resetInFlightRestoresForTest();
  const harness = createFakeHarness([createFakeRecord()], { failWrite: true });

  const result = await ensureProjectSandbox({ fragmentId: "frag-1", userId: "user-1" }, harness.deps);
  assert.equal(result.status, "error");
  assert.equal(harness.createdIds.length, 1);
  assert.deepEqual(harness.killedIds, ["new-sbx-1"]);
  assert.equal(harness.records.get("frag-1")?.sandboxStatus, "ERROR");
});

test("saveFragmentProjectFiles persists complete project files and syncs active sandbox", async () => {
  const running = createFakeRecord({
    sandboxId: "live-1",
    sandboxStatus: "RUNNING",
  });
  const harness = createFakeHarness([running], { runningIds: new Set(["live-1"]) });

  const res = await saveFragmentProjectFiles(
    {
      fragmentId: "frag-1",
      userId: "user-1",
      files: { "app/new-file.tsx": "export const X = 1;" },
      deletedPaths: ["app/components/card.tsx"],
    },
    harness.deps,
  );

  assert.equal(res.syncedToSandbox, true);
  assert.ok("app/page.tsx" in res.files);
  assert.ok("app/new-file.tsx" in res.files);
  assert.ok(!("app/components/card.tsx" in res.files));
  assert.equal(harness.removedPaths[0]?.path, "/home/user/app/components/card.tsx");
});

test("recordActivityAndExtendSandbox stops idle sandboxes and stopIdleSandboxes cleans up", async () => {
  const now = new Date("2026-12-27T01:00:00.000Z");
  const idleRec = createFakeRecord({
    id: "frag-idle",
    sandboxId: "idle-sbx",
    sandboxStatus: "RUNNING",
    sandboxCreatedAt: new Date(now.getTime() - 40 * 60_000),
    sandboxExpiresAt: new Date(now.getTime() + 5 * 60_000),
    sandboxLastActiveAt: new Date(now.getTime() - 25 * 60_000),
  });
  const activeRec = createFakeRecord({
    id: "frag-active",
    sandboxId: "active-sbx",
    sandboxStatus: "RUNNING",
    sandboxCreatedAt: new Date(now.getTime() - 10 * 60_000),
    sandboxExpiresAt: new Date(now.getTime() + 20 * 60_000),
    sandboxLastActiveAt: new Date(now.getTime() - 1 * 60_000),
  });

  const harness = createFakeHarness([idleRec, activeRec], {
    now,
    runningIds: new Set(["idle-sbx", "active-sbx"]),
  });

  const cleanup = await stopIdleSandboxes(harness.deps);
  assert.equal(cleanup.checked, 1);
  assert.equal(cleanup.stopped, 1);
  assert.deepEqual(harness.killedIds, ["idle-sbx"]);
  assert.equal(harness.records.get("frag-idle")?.sandboxStatus, "STOPPED");
  assert.equal(harness.records.get("frag-active")?.sandboxStatus, "RUNNING");

  const manualStop = await stopProjectSandbox(
    { fragmentId: "frag-active", userId: "user-1" },
    harness.deps,
  );
  assert.equal(manualStop.stopped, true);
  assert.equal(harness.records.get("frag-active")?.sandboxStatus, "STOPPED");
});

test("recordActivityAndExtendSandbox extends active sandbox within renew window", async () => {
  const now = new Date("2026-12-27T01:00:00.000Z");
  const rec = createFakeRecord({
    sandboxId: "live-ext",
    sandboxStatus: "RUNNING",
    sandboxCreatedAt: new Date(now.getTime() - 25 * 60_000),
    sandboxExpiresAt: new Date(now.getTime() + 5 * 60_000),
    sandboxLastActiveAt: new Date(now.getTime() - 1 * 60_000),
  });
  const harness = createFakeHarness([rec], { now, runningIds: new Set(["live-ext"]) });

  const res = await recordActivityAndExtendSandbox(
    { fragmentId: "frag-1", userId: "user-1", userActive: true },
    harness.deps,
  );
  assert.equal(res.action, "extended");
  assert.equal(res.extensionsUsed, 1);
  assert.equal(harness.timeoutUpdates.length, 1);
  assert.equal(harness.timeoutUpdates[0]?.timeoutMs, SANDBOX_EXTENSION_STEP_MS);
});

test("ensureProjectSandbox returns unavailable with fallbackEligible when E2B is not configured", async () => {
  resetInFlightRestoresForTest();
  const harness = createFakeHarness([createFakeRecord()], { configured: false });

  const res = await ensureProjectSandbox({ fragmentId: "frag-1", userId: "user-1" }, harness.deps);
  assert.equal(res.status, "unavailable");
  if (res.status === "unavailable") {
    assert.equal(res.fallbackEligible, true);
    assert.equal(res.fileCount, 2);
  }
});

test("normalizeSandboxFiles fixes missing opening quote on use client", () => {
  const { files } = normalizeSandboxFiles({
    "app/page.tsx": `use client\nexport default function A() { return null; }`,
  });
  assert.ok(files["app/page.tsx"].startsWith(`"use client"`));
});

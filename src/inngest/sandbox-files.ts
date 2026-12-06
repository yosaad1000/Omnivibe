import { Sandbox } from "e2b";

import { getSandbox } from "./utils";
import { SANDBOX_TIMEOUT } from "./types";

const DEFAULT_TEMPLATE = "yosaad1000/vibe-nextjs-test3";

export async function openSandbox(existingId: string | null) {
  if (!process.env.E2B_API_KEY) {
    throw new Error("E2B_API_KEY is required to create a sandbox");
  }

  if (existingId) {
    try {
      const sandbox = await Sandbox.connect(existingId);
      await sandbox.setTimeout(SANDBOX_TIMEOUT);
      return sandbox.sandboxId;
    } catch {
      // The previous sandbox expired. A new one is created below.
    }
  }

  const sandbox = await Sandbox.create(process.env.E2B_TEMPLATE || DEFAULT_TEMPLATE);
  await sandbox.setTimeout(SANDBOX_TIMEOUT);
  return sandbox.sandboxId;
}

export async function writeFiles(sandboxId: string, files: Record<string, string>) {
  const sandbox = await getSandbox(sandboxId);
  for (const [filePath, content] of Object.entries(files)) {
    await sandbox.files.write(filePath, content);
  }
}

export async function ensureAnimationLibs(sandboxId: string) {
  const sandbox = await getSandbox(sandboxId);
  await sandbox.commands.run(
    "test -d node_modules/gsap && test -d node_modules/motion && test -d node_modules/lenis && test -d node_modules/three && test -d node_modules/@react-three/fiber && test -d node_modules/@react-three/drei || npm install gsap motion lenis three @react-three/fiber @react-three/drei --yes",
    { timeoutMs: 180_000 },
  );
}

export async function sandboxHost(sandboxId: string) {
  const sandbox = await getSandbox(sandboxId);
  await sandbox.setTimeout(SANDBOX_TIMEOUT);
  return `https://${sandbox.getHost(3000)}`;
}

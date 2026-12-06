import { anthropic, createAgent, createNetwork, createState, createTool, type Message, type Tool } from "@inngest/agent-kit";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { assembleSite, mergePersistedCustom } from "@/registry/assemble";
import { replyFromSpec, titleFromSpec } from "@/registry/plan";
import { resolvePlan } from "@/registry/resolve-plan";
import type { Gap, SiteSpec } from "@/registry/schema";
import { validateSiteSpec } from "@/registry/validate";
import { GAP_PROMPT } from "@/prompt";

import { inngest } from "./client";
import { refundOnce } from "./refund";
import { ensureAnimationLibs, openSandbox, sandboxHost, writeFiles } from "./sandbox-files";
import { getSandbox, lastAssistantTextMessageContent } from "./utils";

interface AgentState {
  files: Record<string, string>;
  summary: string;
}

type RunData = {
  value?: string;
  text?: string;
  projectId?: string;
  userId?: string;
  isPro?: boolean;
};

const UNCHANGED_COPY = "I kept the current site. I can change the theme, add or remove pricing, a quiz, a gallery, or a 3D scene, or set a new headline in quotes. Open-ended rewrites use the planner when ANTHROPIC_API_KEY is set.";

export const codeAgentfunction = inngest.createFunction(
  {
    id: "code-agent",
    retries: 1,
    triggers: [{ event: "code-agent/run" }],
    onFailure: async ({ event, error }) => {
      const original = (event.data as { event?: { id?: string; data?: RunData } }).event;
      const data = original?.data;
      if (!data?.projectId) return;
      await refundOnce({
        eventId: original?.id || event.data.run_id,
        userId: data.userId,
        projectId: data.projectId,
        isPro: Boolean(data.isPro),
      });
      await prisma.message.create({
        data: {
          projectId: data.projectId,
          content: "The generation failed and the credit was returned. Try the prompt again.",
          role: "ASSISTANT",
          type: "ERROR",
        },
      });
      console.error("code-agent failed", error instanceof Error ? error.message : error);
    },
  },
  async ({ event, step }) => {
    const data = event.data as RunData;
    const promptText = data.text || data.value || "";
    const projectId = data.projectId;
    if (!projectId) throw new Error("projectId is required");

    const context = await step.run("load-context", async () => {
      const latest = await prisma.fragment.findFirst({
        where: { message: { projectId } },
        orderBy: { createdAt: "desc" },
      });
      const project = await prisma.project.findUnique({ where: { id: projectId } });
      return {
        previousSpec: latest?.siteSpec ?? project?.siteSpec ?? null,
        previousFiles: asFiles(latest?.files),
        sandboxId: project?.sandboxId ?? null,
        version: (latest?.version ?? 0) + 1,
      };
    });

    const planned = await step.run("plan", async () => {
      const previous = asSpec(context.previousSpec);
      const resolved = await resolvePlan(promptText, previous);
      return {
        spec: resolved.spec,
        source: resolved.source,
        modelUsed: resolved.modelUsed,
      };
    });

    const spec = asSpec(planned.spec);
    if (!spec) throw new Error("Planner returned a spec that failed validation");

    if (planned.source === "unchanged") {
      await step.run("save-unchanged", async () => {
        await refundOnce({
          eventId: event.id ?? "",
          userId: data.userId,
          projectId,
          isPro: Boolean(data.isPro),
        });
        await prisma.message.create({
          data: {
            projectId,
            content: UNCHANGED_COPY,
            role: "ASSISTANT",
            type: "RESULT",
          },
        });
      });
      return { source: "unchanged" };
    }

    let files = mergePersistedCustom(assembleSite(spec), context.previousFiles, spec.gaps);
    const missing = spec.gaps.filter((gap) => !files[`components/custom/${gap.id}.tsx`]);
    let liveSandboxUrl: string | null = null;
    let sandboxId = context.sandboxId;
    let gapNote = "";

    if (missing.length > 0) {
      if (!process.env.ANTHROPIC_API_KEY || !process.env.E2B_API_KEY) {
        gapNote = " A custom section was skipped because the planner key or sandbox key is not set.";
      } else {
        try {
          sandboxId = await step.run("sandbox", async () => openSandbox(context.sandboxId));
          await step.run("write-assembled", async () => {
            await writeFiles(sandboxId!, files);
            await ensureAnimationLibs(sandboxId!);
          });
          files = await runGapAgent(sandboxId!, files, missing);
          liveSandboxUrl = await step.run("sandbox-url", async () => sandboxHost(sandboxId!));
        } catch (error) {
          gapNote = " The custom section could not be built, so the library sections were kept.";
          console.error("gap fill skipped", error instanceof Error ? error.message : error);
        }
      }
    }

    await step.run("save", async () => {
      const message = await prisma.message.create({
        data: {
          projectId,
          content: `${replyFromSpec(spec, planned.source)}${gapNote}`,
          role: "ASSISTANT",
          type: "RESULT",
          fragment: {
            create: {
              sandboxUrl: "pending",
              liveSandboxUrl,
              title: titleFromSpec(spec),
              files,
              siteSpec: spec,
              version: context.version,
            },
          },
        },
        include: { fragment: true },
      });
      const fragmentId = message.fragment?.id;
      if (fragmentId) {
        await prisma.fragment.update({
          where: { id: fragmentId },
          data: { sandboxUrl: `/preview/${fragmentId}` },
        });
      }
      await prisma.project.update({
        where: { id: projectId },
        data: {
          siteSpec: spec,
          sandboxId,
          ...(context.version === 1 ? { name: spec.brief.name } : {}),
        },
      });
      return { fragmentId };
    });

    return { source: planned.source, modelUsed: planned.modelUsed, title: titleFromSpec(spec) };
  },
);

export const bootPreviewFunction = inngest.createFunction(
  {
    id: "boot-preview",
    retries: 0,
    triggers: [{ event: "preview/boot" }],
  },
  async ({ event, step }) => {
    const fragmentId = String(event.data.fragmentId || "");
    const projectId = String(event.data.projectId || "");
    const sandboxId = await step.run("sandbox", async () => {
      const project = await prisma.project.findUnique({ where: { id: projectId } });
      return openSandbox(project?.sandboxId ?? null);
    });
    await step.run("write", async () => {
      const fragment = await prisma.fragment.findUnique({ where: { id: fragmentId } });
      if (!fragment) throw new Error("Fragment not found");
      await writeFiles(sandboxId, asFiles(fragment.files));
      await ensureAnimationLibs(sandboxId);
    });
    const url = await step.run("url", async () => sandboxHost(sandboxId));
    await step.run("save-url", async () => {
      await prisma.fragment.update({ where: { id: fragmentId }, data: { liveSandboxUrl: url } });
      await prisma.project.update({ where: { id: projectId }, data: { sandboxId } });
    });
    return { url };
  },
);

async function runGapAgent(sandboxId: string, seedFiles: Record<string, string>, gaps: Gap[]) {
  const state = createState<AgentState>({ summary: "", files: { ...seedFiles } }, { messages: [] as Message[] });
  const agent = createAgent<AgentState>({
    name: "Gap filler",
    system: GAP_PROMPT,
    model: anthropic({
      model: "claude-haiku-4-5",
      defaultParameters: { max_tokens: 8000 },
    }),
    tools: [
      createTool({
        name: "terminal",
        description: "Run a command in the sandbox",
        parameters: z.object({ command: z.string() }),
        handler: async ({ command }, { step: toolStep }) => {
          return toolStep?.run("terminal", async () => {
            try {
              const sandbox = await getSandbox(sandboxId);
              return await sandbox.commands.run(command, { timeoutMs: 60_000 });
            } catch (error) {
              return error instanceof Error ? error.message : String(error);
            }
          });
        },
      }),
      createTool({
        name: "createOrUpdateFiles",
        description: "Create or modify files in the sandbox",
        parameters: z.object({
          files: z.array(z.object({ path: z.string(), content: z.string() })),
        }),
        handler: async ({ files: writes }, { step: toolStep, network }: Tool.Options<AgentState>) => {
          const updated = await toolStep?.run("createOrUpdateFiles", async () => {
            const next = { ...seedFiles, ...(network?.state.data.files || {}) };
            const sandbox = await getSandbox(sandboxId);
            for (const file of writes) {
              const content = file.content.startsWith("use client")
                ? `"use client"${file.content.slice("use client".length)}`
                : file.content;
              await sandbox.files.write(file.path, content);
              next[file.path] = content;
            }
            return next;
          });
          if (updated && typeof updated === "object" && network) {
            network.state.data.files = updated as Record<string, string>;
          }
          return updated;
        },
      }),
      createTool({
        name: "readFiles",
        description: "Read files from the sandbox",
        parameters: z.object({ files: z.array(z.string()) }),
        handler: async ({ files: paths }, { step: toolStep }) => {
          return toolStep?.run("readFiles", async () => {
            const sandbox = await getSandbox(sandboxId);
            const contents = [];
            for (const filePath of paths) {
              contents.push({ path: filePath, content: await sandbox.files.read(filePath) });
            }
            return JSON.stringify(contents);
          });
        },
      }),
    ],
    lifecycle: {
      onResponse: async ({ result, network }) => {
        const text = lastAssistantTextMessageContent(result);
        if (text?.includes("<task_summary>") && network) {
          network.state.data.summary = text;
        }
        return result;
      },
    },
  });

  const network = createNetwork<AgentState>({
    name: "gap-fill",
    agents: [agent],
    maxIter: 4,
    defaultState: state,
    defaultRouter: ({ network: net }) => {
      const summary = net.state.data.summary;
      if (summary?.includes("<task_summary>")) return undefined;
      return agent;
    },
  });

  const request = gaps.map((gap) => `${gap.id}: ${gap.brief}`).join("\n");
  const result = await network.run(`Add only these custom sections:\n${request}`, { state });
  const written = result.state.data.files;
  return written && Object.keys(written).length > 0 ? written : seedFiles;
}

function asFiles(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const files: Record<string, string> = {};
  for (const [filePath, content] of Object.entries(value)) {
    if (typeof content === "string") files[filePath] = content;
  }
  return files;
}

function asSpec(value: unknown): SiteSpec | null {
  const validated = validateSiteSpec(value);
  return validated.ok ? validated.spec : null;
}

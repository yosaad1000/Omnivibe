import { inngest } from "./client";
import {
    createAgent,
    createNetwork,
    anthropic,
    gemini,
    openai,
    createTool,
    type Tool,
    type Message,
    createState,
} from "@inngest/agent-kit";
import { Sandbox } from "e2b";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { isProSubscriptionActive } from "@/lib/usage";
import { z } from "zod";
import {
    getSandbox,
    lastAssistantTextMessageContent,
    getLastAssistantMessage,
    parseAgentOutput,
} from "./utils";
import { FRAGMENT_TITLE_PROMPT, PROMPT, RESPONSE_PROMPT } from "@/prompt";
import {
    SANDBOX_PORT,
    SANDBOX_PROJECT_ROOT,
    SANDBOX_TEMPLATE,
    SANDBOX_TIMEOUT,
} from "./types";
import {
    createE2BSandboxAdapter,
    mergeProjectFiles,
    normalizeSandboxFiles,
    normalizeSandboxPath,
    restoreFilesIntoSandbox,
    stopIdleSandboxes,
} from "@/lib/sandbox-lifecycle";

interface AgentState {
    files: { [path: string]: string };
    summary: string;
}

function buildByokModel(provider: string, apiKey: string) {
    switch (provider) {
        case "gemini":
            return gemini({
                model: "gemini-2.5-flash",
                apiKey,
                defaultParameters: {
                    generationConfig: { maxOutputTokens: 16000 },
                },
            });
        case "openai":
            return openai({
                model: "gpt-4o-mini",
                apiKey,
                defaultParameters: { max_completion_tokens: 16000 },
            });
        case "anthropic":
        default:
            return anthropic({
                model: "claude-haiku-4-5",
                apiKey,
                defaultParameters: { max_tokens: 16000 },
            });
    }
}

async function resolveAgentModel(eventData: {
    projectId?: string;
    userId?: string;
    executionMode?: string;
}) {
    let resolvedUserId =
        typeof eventData.userId === "string" && eventData.userId.trim()
            ? eventData.userId.trim()
            : undefined;

    if (!resolvedUserId && eventData.projectId) {
        const project = await prisma.project.findUnique({
            where: { id: eventData.projectId },
            select: { userId: true },
        });
        resolvedUserId = project?.userId;
    }

    const explicitMode = eventData.executionMode;
    let shouldUseByok = explicitMode === "BYOK";

    if (
        !shouldUseByok &&
        explicitMode !== "HOSTED_PRO" &&
        explicitMode !== "HOSTED_FREE" &&
        resolvedUserId
    ) {
        const [userPlan, userKey] = await Promise.all([
            prisma.userPlan.findUnique({
                where: { userId: resolvedUserId },
                select: {
                    plan: true,
                    proSubscriptionStatus: true,
                    proCurrentPeriodEnd: true,
                    byokUnlocked: true,
                },
            }),
            prisma.userApiKey.findUnique({
                where: { userId: resolvedUserId },
                select: { userId: true },
            }),
        ]);

        if (
            userPlan &&
            !isProSubscriptionActive(userPlan) &&
            userPlan.byokUnlocked &&
            userKey
        ) {
            shouldUseByok = true;
        }
    }

    if (shouldUseByok) {
        if (!resolvedUserId) {
            throw new Error("BYOK execution requires a valid userId");
        }

        const [userPlan, userApiKey] = await Promise.all([
            prisma.userPlan.findUnique({
                where: { userId: resolvedUserId },
                select: { byokUnlocked: true },
            }),
            prisma.userApiKey.findUnique({
                where: { userId: resolvedUserId },
                select: {
                    provider: true,
                    encryptedKey: true,
                },
            }),
        ]);

        if (!userPlan?.byokUnlocked || !userApiKey) {
            throw new Error("BYOK key is not configured for this user");
        }

        const plaintextKey = decryptSecret(userApiKey.encryptedKey);
        return buildByokModel(userApiKey.provider, plaintextKey);
    }

    return anthropic({
        model: "claude-haiku-4-5",
        defaultParameters: { max_tokens: 16000 },
    });
}

export const codeAgentfunction = inngest.createFunction(
    { id: "code-agent", triggers: [{ event: "code-agent/run" }] },
    async ({ event, step }) => {
        if (!process.env.E2B_API_KEY) {
            throw new Error("E2B_API_KEY is required to create a sandbox");
        }

        // Resolve and decrypt any BYOK key strictly in-memory so plaintext keys
        // are never returned from step.run or serialized into durable step state.
        const activeModel = await resolveAgentModel({
            projectId: event.data.projectId,
            userId: event.data.userId,
            executionMode: event.data.executionMode,
        });

        const previousFiles = await step.run("get-previous-files", async () => {
            const latestMessage = await prisma.message.findFirst({
                where: {
                    projectId: event.data.projectId,
                    role: "ASSISTANT",
                    type: "RESULT",
                    fragment: { isNot: null },
                },
                orderBy: { createdAt: "desc" },
                select: {
                    fragment: {
                        select: { files: true },
                    },
                },
            });

            return normalizeSandboxFiles(latestMessage?.fragment?.files).files;
        });

        const sandboxId = await step.run("get-sandbox-id", async () => {
            const sandbox = await Sandbox.create(SANDBOX_TEMPLATE, {
                timeoutMs: SANDBOX_TIMEOUT,
            });
            if (Object.keys(previousFiles).length > 0) {
                const adapter = createE2BSandboxAdapter();
                const handle = await adapter.connect(sandbox.sandboxId);
                await restoreFilesIntoSandbox(handle, previousFiles);
            }
            return sandbox.sandboxId;
        });

        const previousMessages = await step.run("get-previous-messages", async () => {
            const formattedMessages: Message[] = [];

            const messages = await prisma.message.findMany({
                where: {
                    projectId: event.data.projectId,
                },
                orderBy: {
                    createdAt: "desc",
                },
                take: 5,
            });

            for (const message of messages) {
                formattedMessages.push({
                    type: "text",
                    role: message.role === "ASSISTANT" ? "assistant" : "user",
                    content: message.content,
                });
            }

            return formattedMessages.reverse();
        });

        const state = createState<AgentState>(
            {
                summary: "",
                files: { ...previousFiles },
            },
            {
                messages: previousMessages,
            },
        );

        const agent = createAgent<AgentState>({
            name: "Code writer",
            system: PROMPT,
            model: activeModel,

            tools: [
                createTool({
                    name: "terminal",
                    description: "use the terminal to run commands",
                    parameters: z.object({
                        commands: z.string(),
                    }),
                    handler: async ({ commands }, { step }) => {
                        return await step?.run("terminal", async () => {
                            const buffers = { stdout: "", stderr: "" };
                            try {
                                const sandbox = await getSandbox(sandboxId);
                                const result = await sandbox.commands.run(commands, {
                                    onStdout: (data: string) => {
                                        buffers.stdout += data;
                                    },
                                    onStderr: (data: string) => {
                                        buffers.stderr += data;
                                    },
                                });
                                return result;
                            } catch (e) {
                                return String(e);
                            }
                        });
                    },
                }),
                createTool({
                    name: "createOrUpdateFiles",
                    description: "create or modify files in the sandbox",
                    parameters: z.object({
                        files: z.array(
                            z.object({
                                path: z.string(),
                                content: z.string(),
                            }),
                        ),
                    }),
                    handler: async ({ files }, { step, network }: Tool.Options<AgentState>) => {
                        console.log(
                            `[createOrUpdateFiles] received ${files?.length ?? 0} files:`,
                            files?.map((f) => f.path),
                        );
                        const newFiles = await step?.run("createOrUpdateFiles", async () => {
                            try {
                                const updatedFiles = { ...(network?.state.data.files || {}) };
                                const sandbox = await getSandbox(sandboxId);
                                for (const file of files) {
                                    const normalizedPath = normalizeSandboxPath(file.path);
                                    if (!normalizedPath) {
                                        console.warn(`[write] skipped invalid path:`, file.path);
                                        continue;
                                    }
                                    // Claude sometimes drops the opening quote of "use client"
                                    // when it's the first thing in a file content string
                                    const content = file.content.startsWith("use client")
                                        ? `"use client"` + file.content.slice("use client".length)
                                        : file.content;
                                    console.log(
                                        `[write] ${normalizedPath} first 30 chars:`,
                                        JSON.stringify(content.slice(0, 30)),
                                    );
                                    await sandbox.files.write(
                                        `${SANDBOX_PROJECT_ROOT}/${normalizedPath}`,
                                        content,
                                    );
                                    updatedFiles[normalizedPath] = content;
                                }
                                if (network) network.state.data.files = updatedFiles;
                                return updatedFiles;
                            } catch (e) {
                                return String(e);
                            }
                        });
                        if (typeof newFiles === "object") {
                            network.state.data.files = newFiles;
                        }
                    },
                }),
                createTool({
                    name: "readFiles",
                    description: "Read the contents of a file",
                    parameters: z.object({
                        files: z.array(z.string()),
                    }),
                    handler: async ({ files }, { step }) => {
                        return await step?.run("readFiles", async () => {
                            try {
                                const sandbox = await getSandbox(sandboxId);
                                const contents: { path: string; content: string }[] = [];
                                for (const file of files) {
                                    const content = await sandbox.files.read(file);
                                    contents.push({ path: file, content });
                                }
                                return JSON.stringify(contents);
                            } catch (e) {
                                return String(e);
                            }
                        });
                    },
                }),
            ],
            lifecycle: {
                onResponse: async ({ result, network }) => {
                    const iter = network?.state.results.length ?? 0;
                    console.log(
                        `[agent iter ${iter}] output:`,
                        JSON.stringify(result.output, null, 2),
                    );
                    const lastAssistantmessagetext = lastAssistantTextMessageContent(result);
                    if (lastAssistantmessagetext && network) {
                        if (lastAssistantmessagetext.includes("<task_summary>")) {
                            network.state.data.summary = lastAssistantmessagetext;
                        }
                    }
                    return result;
                },
            },
        });

        const network = createNetwork<AgentState>({
            name: "coding-agent-network",
            agents: [agent],
            maxIter: 15,
            defaultState: state,
            defaultRouter: ({ network }) => {
                const iter = network.state.results.length;
                const lastResult = network.state.results.at(-1);
                console.log(
                    `[router] iteration ${iter}, last output:`,
                    lastResult?.output.map((m) => m.type).join(", "),
                );
                if (!lastResult) return agent;
                const summary = getLastAssistantMessage(lastResult);
                if (summary?.includes("<task_summary>")) return undefined;
                return agent;
            },
        });

        const promptText = event.data.text || event.data.value || "";
        const result = await network.run(promptText, { state });

        const fragmentTitleGenerator = createAgent({
            name: "fragment-title-generator",
            description: "A fragment title generator",
            system: FRAGMENT_TITLE_PROMPT,
            model: activeModel,
        });

        const responseGenerator = createAgent({
            name: "response-generator",
            description: "A response generator",
            system: RESPONSE_PROMPT,
            model: activeModel,
        });

        const { output: fragmentTitleOuput } = await fragmentTitleGenerator.run(
            result.state.data.summary,
        );
        const { output: responseOutput } = await responseGenerator.run(
            result.state.data.summary,
        );

        const completeProjectFiles = mergeProjectFiles(
            previousFiles,
            result.state.data.files || {},
        );
        const isError =
            !result.state.data.summary ||
            Object.keys(completeProjectFiles).length === 0;
        const sandboxUrl = isError
            ? ""
            : await step.run("get-sandbox-url", async () => {
                  const sandbox = await getSandbox(sandboxId);
                  const host = sandbox.getHost(SANDBOX_PORT);
                  return `https://${host}`;
              });

        await step.run("save-summary", async () => {
            if (isError) {
                await Sandbox.kill(sandboxId).catch(() => undefined);
                return await prisma.message.create({
                    data: {
                        projectId: event.data.projectId,
                        content: "An error occurred, but no summary was provided.",
                        role: "ASSISTANT",
                        type: "ERROR",
                    },
                });
            }
            const now = new Date();
            const expiresAt = new Date(now.getTime() + SANDBOX_TIMEOUT);
            return await prisma.message.create({
                data: {
                    projectId: event.data.projectId,
                    content: parseAgentOutput(responseOutput),
                    role: "ASSISTANT",
                    type: "RESULT",
                    fragment: {
                        create: {
                            sandboxUrl,
                            title: parseAgentOutput(fragmentTitleOuput),
                            files: completeProjectFiles,
                            sandboxId,
                            sandboxStatus: "RUNNING",
                            sandboxCreatedAt: now,
                            sandboxExpiresAt: expiresAt,
                            sandboxLastActiveAt: now,
                            sandboxExtensions: 0,
                        },
                    },
                },
            });
        });

        return {
            url: sandboxUrl,
            sandboxId: isError ? null : sandboxId,
            title: "Fragment",
            files: completeProjectFiles,
            summary: result.state.data.summary,
        };
    },
);

export const cleanupIdleSandboxesFunction = inngest.createFunction(
    {
        id: "cleanup-idle-sandboxes",
        triggers: [
            { cron: "*/10 * * * *" },
            { event: "sandbox/cleanup-idle" },
        ],
    },
    async ({ step }) => {
        return await step.run("stop-idle-sandboxes", async () => {
            return await stopIdleSandboxes();
        });
    },
);

import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { prisma } from "@/lib/db";
import { protectedProcedure, createTRPCRouter } from "@/trpc/init";
import {
  SANDBOX_MAX_EXTENSIONS,
  SandboxOwnershipError,
  ensureProjectSandbox,
  hasRestorableFiles,
  isFragmentExpiredByTime,
  normalizeSandboxFiles,
  recordActivityAndExtendSandbox,
  saveFragmentProjectFiles,
  stopProjectSandbox,
} from "@/lib/sandbox-lifecycle";

function rethrowOwnershipError(error: unknown): never {
  if (error instanceof SandboxOwnershipError) {
    throw new TRPCError({
      code: error.code,
      message: error.message,
    });
  }
  throw error;
}

export const sandboxesRouter = createTRPCRouter({
  getStatus: protectedProcedure
    .input(
      z.object({
        fragmentId: z.string().min(1, { message: "Fragment ID is required" }),
      }),
    )
    .query(async ({ input, ctx }) => {
      const fragment = await prisma.fragment.findUnique({
        where: { id: input.fragmentId },
        select: {
          id: true,
          sandboxId: true,
          sandboxUrl: true,
          sandboxStatus: true,
          sandboxCreatedAt: true,
          sandboxExpiresAt: true,
          sandboxLastActiveAt: true,
          sandboxRestoredAt: true,
          sandboxExtensions: true,
          files: true,
          message: {
            select: {
              project: {
                select: {
                  userId: true,
                },
              },
            },
          },
        },
      });

      if (!fragment) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Project version not found." });
      }
      if (fragment.message.project.userId !== ctx.auth.userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You do not have access to this project." });
      }

      const { files } = normalizeSandboxFiles(fragment.files);
      const fileCount = Object.keys(files).length;
      const expiredByTime = isFragmentExpiredByTime({
        sandboxStatus: fragment.sandboxStatus,
        sandboxExpiresAt: fragment.sandboxExpiresAt,
      });

      return {
        fragmentId: fragment.id,
        sandboxId: fragment.sandboxId,
        sandboxUrl: fragment.sandboxUrl,
        sandboxStatus: expiredByTime && fragment.sandboxStatus === "RUNNING"
          ? ("EXPIRED" as const)
          : fragment.sandboxStatus,
        sandboxCreatedAt: fragment.sandboxCreatedAt?.toISOString() ?? null,
        sandboxExpiresAt: fragment.sandboxExpiresAt?.toISOString() ?? null,
        sandboxLastActiveAt: fragment.sandboxLastActiveAt?.toISOString() ?? null,
        sandboxRestoredAt: fragment.sandboxRestoredAt?.toISOString() ?? null,
        extensionsUsed: fragment.sandboxExtensions,
        maxExtensions: SANDBOX_MAX_EXTENSIONS,
        fileCount,
        hasSavedFiles: hasRestorableFiles(fragment.files),
        expiredByTime,
        e2bConfigured: Boolean(process.env.E2B_API_KEY?.trim()),
      };
    }),

  ensure: protectedProcedure
    .input(
      z.object({
        fragmentId: z.string().min(1, { message: "Fragment ID is required" }),
        forceRestore: z.boolean().optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      try {
        return await ensureProjectSandbox({
          fragmentId: input.fragmentId,
          userId: ctx.auth.userId,
          forceRestore: input.forceRestore,
        });
      } catch (error) {
        rethrowOwnershipError(error);
      }
    }),

  heartbeat: protectedProcedure
    .input(
      z.object({
        fragmentId: z.string().min(1, { message: "Fragment ID is required" }),
        userActive: z.boolean(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      try {
        return await recordActivityAndExtendSandbox({
          fragmentId: input.fragmentId,
          userId: ctx.auth.userId,
          userActive: input.userActive,
        });
      } catch (error) {
        rethrowOwnershipError(error);
      }
    }),

  stop: protectedProcedure
    .input(
      z.object({
        fragmentId: z.string().min(1, { message: "Fragment ID is required" }),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      try {
        return await stopProjectSandbox({
          fragmentId: input.fragmentId,
          userId: ctx.auth.userId,
        });
      } catch (error) {
        rethrowOwnershipError(error);
      }
    }),

  saveFiles: protectedProcedure
    .input(
      z.object({
        fragmentId: z.string().min(1, { message: "Fragment ID is required" }),
        files: z.record(z.string(), z.string()),
        deletedPaths: z.array(z.string()).optional(),
        replaceAll: z.boolean().optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      try {
        return await saveFragmentProjectFiles({
          fragmentId: input.fragmentId,
          userId: ctx.auth.userId,
          files: input.files,
          deletedPaths: input.deletedPaths,
          replaceAll: input.replaceAll,
        });
      } catch (error) {
        rethrowOwnershipError(error);
      }
    }),
});

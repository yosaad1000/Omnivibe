import { z } from "zod";
import { generateSlug } from "random-word-slugs";

import { prisma } from "@/lib/db";
import { TRPCError } from "@trpc/server";
import { inngest } from "@/inngest/client";
import { consumeCredits, isOutOfCredits, refundCredits } from "@/lib/usage";
import { validateSiteSpec } from "@/registry/validate";
import { protectedProcedure, createTRPCRouter } from "@/trpc/init";

export const ProjectsRouter = createTRPCRouter({
  getOne: protectedProcedure
    .input(z.object({
      id: z.string().min(1, { message: "Id is required" }),
    }))
    .query(async ({ input, ctx }) => {
      const existingProject = await prisma.project.findUnique({
        where: {
          id: input.id,
          userId: ctx.auth.userId,
        },
      });

      if (!existingProject) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
      }

      return existingProject;
    }),
  getMany: protectedProcedure
    .query(async ({ ctx }) => {
      const projects = await prisma.project.findMany({
        where: {
          userId: ctx.auth.userId,
        },
        orderBy: {
          updatedAt: "desc",
        },
      });

      return projects;
    }),
  create: protectedProcedure
    .input(
      z.object({
        value: z.string()
          .min(1, { message: "Value is required" })
          .max(10000, { message: "Value is too long" })
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const isPro = hasPro(ctx.auth.has);
      await chargeCredit();

      try {
        const createdProject = await prisma.project.create({
          data: {
            userId: ctx.auth.userId,
            name: generateSlug(2, { format: "kebab" }),
            messages: {
              create: {
                content: input.value,
                role: "USER",
                type: "RESULT",
              },
            },
          },
        });

        await inngest.send({
          name: "code-agent/run",
          data: {
            value: input.value,
            projectId: createdProject.id,
            userId: ctx.auth.userId,
            isPro,
          },
        });

        return createdProject;
      } catch (error) {
        await refundCredits(ctx.auth.userId, isPro).catch(() => undefined);
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not start generation" });
      }
    }),
  publish: protectedProcedure
    .input(z.object({
      projectId: z.string().min(1),
      fragmentId: z.string().min(1),
    }))
    .mutation(async ({ input, ctx }) => {
      const project = await prisma.project.findUnique({
        where: { id: input.projectId, userId: ctx.auth.userId },
      });
      if (!project) throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });

      const fragment = await prisma.fragment.findFirst({
        where: { id: input.fragmentId, message: { projectId: project.id } },
      });
      if (!fragment?.siteSpec) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This version has no site plan" });
      }

      const validated = validateSiteSpec(fragment.siteSpec);
      if (!validated.ok) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This version could not be published" });
      }

      const isPro = hasPro(ctx.auth.has);
      const spec = {
        ...validated.spec,
        global: { ...validated.spec.global, badge: !isPro },
      };
      const files = asFiles(fragment.files);
      if (files["app/page.tsx"]) {
        files["app/page.tsx"] = files["app/page.tsx"].replace(/"badge":\s*(true|false)/, `"badge":${!isPro}`);
      }
      files["site-spec.json"] = JSON.stringify(spec, null, 2);
      const publishedSlug = project.publishedSlug ?? slugify(spec.brief.name, project.id);

      await prisma.fragment.update({
        where: { id: fragment.id },
        data: { siteSpec: spec, files },
      });
      await prisma.project.update({
        where: { id: project.id },
        data: {
          siteSpec: spec,
          publishedSlug,
          publishedAt: new Date(),
          publishedFragmentId: fragment.id,
          showBadge: !isPro,
        },
      });

      return { slug: publishedSlug, path: `/p/${publishedSlug}` };
    }),
  bootPreview: protectedProcedure
    .input(z.object({
      projectId: z.string().min(1),
      fragmentId: z.string().min(1),
    }))
    .mutation(async ({ input, ctx }) => {
      const project = await prisma.project.findUnique({
        where: { id: input.projectId, userId: ctx.auth.userId },
      });
      if (!project) throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });

      const fragment = await prisma.fragment.findFirst({
        where: { id: input.fragmentId, message: { projectId: project.id } },
      });
      if (!fragment) throw new TRPCError({ code: "NOT_FOUND", message: "Version not found" });

      await inngest.send({
        name: "preview/boot",
        data: { projectId: project.id, fragmentId: fragment.id },
      });
      return { started: true };
    }),
});

function hasPro(has: { (args: { plan: string }): boolean } | undefined) {
  return typeof has === "function" && has({ plan: "pro" });
}

async function chargeCredit() {
  try {
    await consumeCredits();
  } catch (error) {
    if (isOutOfCredits(error)) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "You have run out of credits" });
    }
    throw new TRPCError({ code: "BAD_REQUEST", message: "Something went wrong" });
  }
}

function slugify(name: string, id: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "site";
  return `${base}-${id.slice(0, 6)}`;
}

function asFiles(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const files: Record<string, string> = {};
  for (const [filePath, content] of Object.entries(value)) {
    if (typeof content === "string") files[filePath] = content;
  }
  return files;
}
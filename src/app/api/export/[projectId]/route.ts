import { auth } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";
import { zipTextFiles } from "@/registry/zip";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ projectId: string }>;
}

export async function GET(request: Request, { params }: Props) {
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { projectId } = await params;
  const project = await prisma.project.findUnique({
    where: { id: projectId, userId },
  });
  if (!project) return new Response("Not found", { status: 404 });

  const fragmentId = new URL(request.url).searchParams.get("fragmentId");
  const fragment = fragmentId
    ? await prisma.fragment.findFirst({ where: { id: fragmentId, message: { projectId: project.id } } })
    : await prisma.fragment.findFirst({
        where: { message: { projectId: project.id } },
        orderBy: { createdAt: "desc" },
      });
  if (!fragment) return new Response("Nothing to export yet", { status: 404 });

  const files = asFiles(fragment.files);
  if (Object.keys(files).length === 0) return new Response("This version has no files", { status: 404 });

  const zipped = zipTextFiles(files);
  const filename = `${project.name.replace(/[^\w.-]+/g, "-").slice(0, 40) || "omnivibe-site"}.zip`;
  return new Response(Buffer.from(zipped), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

function asFiles(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const files: Record<string, string> = {};
  for (const [filePath, content] of Object.entries(value)) {
    if (typeof content === "string") files[filePath] = content;
  }
  return files;
}

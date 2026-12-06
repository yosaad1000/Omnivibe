import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/db";
import { SiteRenderer } from "@/registry/render-site";
import { validateSiteSpec } from "@/registry/validate";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await prisma.project.findUnique({ where: { publishedSlug: slug } });
  return { title: project?.name ? `${project.name} · Omnivibe` : "Published site" };
}

export default async function PublishedPage({ params }: Props) {
  const { slug } = await params;
  const project = await prisma.project.findUnique({ where: { publishedSlug: slug } });
  if (!project) notFound();

  const fragment = project.publishedFragmentId
    ? await prisma.fragment.findUnique({ where: { id: project.publishedFragmentId } })
    : null;
  const validated = validateSiteSpec(fragment?.siteSpec ?? project.siteSpec);
  if (!validated.ok) notFound();

  return (
    <main style={{ background: validated.spec.theme.cssVars.background, minHeight: "100vh" }}>
      <SiteRenderer spec={validated.spec} badge={project.showBadge} />
    </main>
  );
}

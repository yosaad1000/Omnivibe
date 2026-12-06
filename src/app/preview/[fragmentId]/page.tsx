import { notFound } from "next/navigation";

import { prisma } from "@/lib/db";
import { SiteRenderer } from "@/registry/render-site";
import { validateSiteSpec } from "@/registry/validate";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ fragmentId: string }>;
}

export default async function PreviewPage({ params }: Props) {
  const { fragmentId } = await params;
  const fragment = await prisma.fragment.findUnique({ where: { id: fragmentId } });
  if (!fragment?.siteSpec) notFound();
  const validated = validateSiteSpec(fragment.siteSpec);
  if (!validated.ok) notFound();

  return (
    <main style={{ background: validated.spec.theme.cssVars.background, minHeight: "100vh" }}>
      <SiteRenderer spec={validated.spec} />
    </main>
  );
}

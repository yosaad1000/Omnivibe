import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SiteRenderer } from "@/registry/render-site";
import { sampleList } from "@/registry/samples";

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return sampleList.map((sample) => ({ slug: sample.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const sample = sampleList.find((item) => item.slug === slug);
  return { title: sample ? `${sample.title} · Omnivibe` : "Sample · Omnivibe" };
}

export default async function SamplePage({ params }: Props) {
  const { slug } = await params;
  const sample = sampleList.find((item) => item.slug === slug);
  if (!sample) notFound();

  return (
    <main style={{ background: sample.spec.theme.cssVars.background, minHeight: "100vh" }}>
      <SiteRenderer spec={sample.spec} />
    </main>
  );
}

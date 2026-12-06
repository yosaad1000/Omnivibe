import Link from "next/link";

import { SiteRenderer } from "@/registry/render-site";
import { previewSlice, sampleList } from "@/registry/samples";

export default function GalleryPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-32 md:px-8">
      <p className="text-xs uppercase tracking-[0.28em] text-[#e7a27a]">Gallery</p>
      <h1 className="mt-3 max-w-3xl text-5xl text-[#f6efe6] md:text-7xl" style={{ fontFamily: "var(--font-display), serif" }}>
        Four sites, one library.
      </h1>
      <p className="mt-4 max-w-2xl text-[#f3ecdf]/70">
        These are assembled from the same sections a prompt would pick. No login. Open one and scroll it.
      </p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {sampleList.map((sample) => (
          <article key={sample.slug} className="relative flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-white/10">
            <Link href={`/samples/${sample.slug}`} className="absolute inset-0 z-10" aria-label={sample.title} />
            <div className="pointer-events-none h-72 overflow-hidden">
              <SiteRenderer embed spec={previewSlice(sample.spec, ["hero-split-reveal", "marquee-text"])} />
            </div>
            <div className="bg-[#171410] p-5">
              <h2 className="text-2xl" style={{ fontFamily: "var(--font-display), serif" }}>{sample.title}</h2>
              <p className="mt-1 text-sm text-[#f3ecdf]/65">{sample.detail}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

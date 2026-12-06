import Link from "next/link";

import { LandingHero } from "@/modules/home/ui/components/landing-hero";
import { ProjectsList } from "@/modules/home/ui/components/projects-list";
import { SiteRenderer } from "@/registry/render-site";
import { previewSlice, sampleList, samples } from "@/registry/samples";

const Page = () => {
  return (
    <div>
      <LandingHero
        preview={
          <SiteRenderer
            embed
            spec={previewSlice(samples.ember, ["nav-pill", "hero-split-reveal", "marquee-text"])}
          />
        }
      />
      <section className="overflow-hidden border-y border-white/10 py-4 text-sm uppercase tracking-[0.22em] text-[#e7a27a]">
        <p className="ov-landing-marquee whitespace-nowrap">
          Cafes / Portfolios / Studios / Classrooms / Scroll stories / 3D scenes / Quizzes / Cafes / Portfolios / Studios / Classrooms /
        </p>
      </section>
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-20 md:grid-cols-3 md:px-8">
        {[
          ["01 Plan", "A cheap model returns a short JSON plan: theme, sections, and the words. It never sees the component source."],
          ["02 Assemble", "Deterministic code copies original sections into a Next.js page and paints them with one set of theme tokens."],
          ["03 Keep", "The preview is a page in this app, so it does not die with the sandbox. Export the project as a zip when you want the code."],
        ].map(([title, body]) => (
          <article key={title}>
            <h2 className="text-2xl text-[#f6efe6]" style={{ fontFamily: "var(--font-display), serif" }}>{title}</h2>
            <p className="mt-3 leading-relaxed text-[#f3ecdf]/70">{body}</p>
          </article>
        ))}
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-24 md:px-8">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-4xl text-[#f6efe6]" style={{ fontFamily: "var(--font-display), serif" }}>Made from the library</h2>
          <Link href="/gallery" className="text-sm text-[#e7a27a]">Open the gallery</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {sampleList.filter((sample) => sample.slug !== "nia").map((sample) => (
            <article key={sample.slug} className="relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-white/10">
              <Link href={`/samples/${sample.slug}`} className="absolute inset-0 z-10" aria-label={sample.title} />
              <div className="pointer-events-none h-72 overflow-hidden">
                <SiteRenderer embed spec={previewSlice(sample.spec, ["hero-split-reveal"])} />
              </div>
              <div className="bg-[#171410] p-4">
                <h3 className="text-xl" style={{ fontFamily: "var(--font-display), serif" }}>{sample.title}</h3>
                <p className="mt-1 text-sm text-[#f3ecdf]/65">{sample.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <div className="mx-auto w-full max-w-6xl px-4 pb-24 md:px-8">
        <ProjectsList />
      </div>
      <style>{`
        .ov-landing-marquee { display: inline-block; animation: ov-landing-marquee 28s linear infinite; }
        @keyframes ov-landing-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .ov-landing-marquee { animation: none; } }
      `}</style>
    </div>
  );
};

export default Page;

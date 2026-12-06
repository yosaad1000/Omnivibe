"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ProjectForm } from "@/modules/home/ui/components/project-form";

export function LandingHero({ preview }: { preview: ReactNode }) {
  const glow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = glow.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (event: PointerEvent) => {
      node.style.transform = `translate3d(${event.clientX - 180}px, ${event.clientY - 180}px, 0)`;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return (
    <section className="relative overflow-hidden px-4 pb-16 pt-28 md:px-8 md:pt-32">
      <div
        ref={glow}
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 h-[360px] w-[360px] rounded-full bg-[#e7a27a]/25 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-[#e7a27a]">Prompt to animated site</p>
          <h1
            className="mt-4 text-[14vw] leading-[0.86] tracking-[-0.045em] text-[#f6efe6] sm:text-7xl lg:text-8xl"
            style={{ fontFamily: "var(--font-display), serif" }}
          >
            <span className="ov-rise block overflow-hidden">
              <span className="block">Sites that</span>
            </span>
            <span className="ov-rise block overflow-hidden" style={{ animationDelay: "90ms" }}>
              <span className="block">move first.</span>
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#f3ecdf]/75">
            Describe a cafe, a portfolio, a studio, or a classroom game. Omnivibe writes a small plan,
            then assembles the page from a library of original animated sections.
          </p>
          <div className="mt-8 max-w-xl">
            <ProjectForm appearance="ink" />
          </div>
        </div>
        <div className="ov-float min-w-0 rounded-[28px] border border-white/10 bg-black/40 shadow-[0_30px_80px_rgba(0,0,0,0.35)]">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-xs text-white/50">
            <span className="size-2.5 rounded-full bg-[#e7a27a]" />
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="ml-2">ember-and-oat.site</span>
          </div>
          <div className="h-[540px] overflow-hidden rounded-b-[28px]">{preview}</div>
        </div>
      </div>
      <style>{`
        .ov-rise span { animation: ov-rise 0.9s cubic-bezier(.16,1,.3,1) both; }
        @keyframes ov-rise { from { transform: translateY(110%); } to { transform: none; } }
        .ov-float { animation: ov-float 7s ease-in-out infinite; }
        @keyframes ov-float { 50% { transform: translateY(-8px); } }
        @media (prefers-reduced-motion: reduce) {
          .ov-rise span, .ov-float { animation: none; }
        }
      `}</style>
    </section>
  );
}

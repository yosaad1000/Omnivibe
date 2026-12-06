"use client";

import { useEffect, useRef } from "react";
import { brandLink, displayType, kickerStyle, safeHref, sectionShell } from "./theme-style";
import { usePrefersReducedMotion } from "./use-reduced-motion";

export function HeroSplitReveal({
  eyebrow,
  headline,
  subhead,
  cta,
  ctaHref,
  aside,
}: {
  eyebrow: string;
  headline: string;
  subhead: string;
  cta: string;
  ctaHref: string;
  aside: string;
}) {
  const root = useRef<HTMLElement>(null);
  const reduce = usePrefersReducedMotion();
  const lines = headline.split("\n");

  useEffect(() => {
    if (reduce) return;
    let dead = false;
    let revert: (() => void) | undefined;
    (async () => {
      const { default: gsap } = await import("gsap");
      if (dead || !root.current) return;
      const ctx = gsap.context(() => {
        gsap.from("[data-line]", {
          yPercent: 110,
          duration: 0.95,
          stagger: 0.08,
          ease: "power3.out",
        });
        gsap.from("[data-aside]", {
          y: 28,
          autoAlpha: 0,
          duration: 0.8,
          delay: 0.25,
          ease: "power2.out",
        });
      }, root);
      revert = () => ctx.revert();
    })();
    return () => {
      dead = true;
      revert?.();
    };
  }, [reduce, headline]);

  return (
    <section id="top" ref={root} style={sectionShell}>
      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "3rem",
          alignItems: "end",
        }}
      >
        <div>
          <p style={kickerStyle}>{eyebrow}</p>
          <h1 style={{ ...displayType, fontSize: "clamp(3.4rem, 8vw, 7rem)", marginTop: "1rem" }}>
            {lines.map((line) => (
              <span key={line} style={{ display: "block", overflow: "hidden" }}>
                <span data-line style={{ display: "block" }}>{line}</span>
              </span>
            ))}
          </h1>
          <p style={{ maxWidth: 460, marginTop: "1.5rem", fontSize: "1.125rem", lineHeight: 1.5, color: "var(--ov-muted-fg)" }}>
            {subhead}
          </p>
          <a href={safeHref(ctaHref)} style={{ ...brandLink, marginTop: "1.75rem" }}>
            {cta}
          </a>
        </div>
        <aside
          data-aside
          style={{
            justifySelf: "end",
            width: "min(100%, 320px)",
            background: "var(--ov-card)",
            border: "1px solid var(--ov-border)",
            borderRadius: 28,
            padding: "1.5rem",
            transform: "rotate(-1.5deg)",
          }}
        >
          <p style={{ ...kickerStyle, color: "var(--ov-brand)" }}>Now</p>
          <p style={{ ...displayType, fontSize: "2rem", marginTop: "0.8rem" }}>{aside}</p>
        </aside>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { displayType, kickerStyle, sectionShell } from "./theme-style";
import { usePrefersReducedMotion } from "./use-reduced-motion";

export function ScrollStory({
  kicker,
  title,
  steps,
}: {
  kicker: string;
  title: string;
  steps: { title: string; body: string }[];
}) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const reduce = usePrefersReducedMotion();

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const articles = Array.from(node.querySelectorAll<HTMLElement>("[data-step]"));
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const index = articles.indexOf(visible.target as HTMLElement);
      if (index >= 0) setActive(index);
    }, { rootMargin: "-35% 0px -40% 0px", threshold: [0.2, 0.6] });
    articles.forEach((article) => observer.observe(article));
    return () => observer.disconnect();
  }, [steps.length]);

  useEffect(() => {
    if (reduce) return;
    let dead = false;
    let revert: (() => void) | undefined;
    (async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (dead || !root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        gsap.fromTo("[data-progress]", { scaleY: 0 }, {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top 60%",
            end: "bottom 60%",
            scrub: 0.4,
          },
        });
      }, root);
      revert = () => ctx.revert();
    })();
    return () => {
      dead = true;
      revert?.();
    };
  }, [reduce, steps.length]);

  return (
    <section id="story" ref={root} style={sectionShell}>
      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "3rem",
        }}
      >
        <div style={{ position: "sticky", top: 110, alignSelf: "start" }}>
          <p style={kickerStyle}>{kicker}</p>
          <h2 style={{ ...displayType, fontSize: "clamp(2.6rem, 5vw, 4.6rem)", marginTop: "0.8rem", whiteSpace: "pre-line" }}>
            {title}
          </h2>
          <div style={{ marginTop: "1.5rem", display: "flex", gap: 10, alignItems: "stretch", height: 88 }}>
            <div style={{ width: 2, background: "var(--ov-border)", position: "relative" }}>
              <div
                data-progress
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "var(--ov-brand)",
                  transformOrigin: "top",
                  transform: reduce ? `scaleY(${(active + 1) / steps.length})` : undefined,
                }}
              />
            </div>
            <p style={{ margin: 0, color: "var(--ov-muted-fg)" }}>
              0{active + 1} / 0{steps.length}
              <span style={{ display: "block", color: "var(--ov-fg)", fontWeight: 650, marginTop: 4 }}>{steps[active]?.title}</span>
            </p>
          </div>
        </div>
        <div>
          {steps.map((step, index) => (
            <article key={step.title} data-step style={{ minHeight: "68vh", display: "flex", flexDirection: "column", justifyContent: "center", opacity: index === active ? 1 : 0.38, transition: "opacity 0.4s ease" }}>
              <p style={{ ...kickerStyle, color: "var(--ov-brand)" }}>0{index + 1}</p>
              <h3 style={{ ...displayType, fontSize: "2.4rem", marginTop: "0.6rem" }}>{step.title}</h3>
              <p style={{ fontSize: "1.125rem", lineHeight: 1.55, maxWidth: 440 }}>{step.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

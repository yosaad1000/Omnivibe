"use client";

import { useRef, type MouseEvent } from "react";
import { displayType, kickerStyle, sectionShell } from "./theme-style";
import { usePrefersReducedMotion } from "./use-reduced-motion";

function TiltCard({
  item,
  index,
}: {
  item: { name: string; detail: string; meta: string };
  index: number;
}) {
  const reduce = usePrefersReducedMotion();
  const ref = useRef<HTMLElement>(null);

  const onMove = (event: MouseEvent<HTMLElement>) => {
    if (reduce || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    ref.current.style.transform = `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-6px)`;
  };

  return (
    <article
      ref={ref}
      className="ov-menu-card"
      onMouseMove={onMove}
      onMouseLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
      style={{
        animationDelay: `${index * 60}ms`,
        background: "var(--ov-card)",
        border: "1px solid var(--ov-border)",
        borderRadius: 24,
        padding: "1.35rem 1.35rem 1.2rem",
        minHeight: 180,
        display: "flex",
        flexDirection: "column",
        transformStyle: "preserve-3d",
        transition: "transform 0.25s ease",
      }}
    >
      <p style={{ ...kickerStyle, color: "var(--ov-brand)" }}>0{index + 1}</p>
      <h3 style={{ ...displayType, fontSize: "1.8rem", marginTop: "0.8rem" }}>{item.name}</h3>
      <p style={{ color: "var(--ov-muted-fg)", marginTop: "auto", marginBottom: 0 }}>{item.detail}</p>
      <p style={{ margin: "0.7rem 0 0", fontWeight: 650 }}>{item.meta}</p>
    </article>
  );
}

export function MenuCards({
  kicker,
  title,
  items,
}: {
  kicker: string;
  title: string;
  items: { name: string; detail: string; meta: string }[];
}) {
  return (
    <section id="menu" style={sectionShell}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <p style={kickerStyle}>{kicker}</p>
        <h2 style={{ ...displayType, fontSize: "clamp(2.4rem, 5vw, 4.2rem)", margin: "0.7rem 0 1.8rem" }}>{title}</h2>
        <div className="ov-menu-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, perspective: 900 }}>
          {items.map((item, index) => (
            <TiltCard key={item.name} item={item} index={index} />
          ))}
        </div>
      </div>
    <style>{`
        .ov-menu-card { animation: ov-menu-in 0.55s both; }
        @keyframes ov-menu-in { from { opacity: 0; translate: 0 20px; } to { opacity: 1; translate: 0 0; } }
        @media (prefers-reduced-motion: reduce) { .ov-menu-card { animation: none; } }
      `}</style>
    </section>
  );
}

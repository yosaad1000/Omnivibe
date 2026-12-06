"use client";

import { useEffect, useState } from "react";
import { displayType, sectionShell } from "./theme-style";
import { usePrefersReducedMotion } from "./use-reduced-motion";

function CountUp({ value }: { value: string }) {
  const reduce = usePrefersReducedMotion();
  const match = value.match(/^(\d+(?:\.\d+)?)(.*)$/);
  const target = match ? Number(match[1]) : null;
  const suffix = match?.[2] ?? "";
  const [current, setCurrent] = useState(reduce || target === null ? target : 0);

  useEffect(() => {
    if (reduce || target === null) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(target * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduce, target]);

  if (target === null || current === null) return <>{value}</>;
  const shown = Number.isInteger(target) ? Math.round(current) : current.toFixed(1);
  return <>{shown}{suffix}</>;
}

export function StatStrip({ stats }: { stats: { value: string; label: string }[] }) {
  return (
    <section id="facts" style={{ ...sectionShell, paddingTop: "2.5rem", paddingBottom: "2.5rem" }}>
      <dl
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "1.5rem",
          borderTop: "1px solid var(--ov-border)",
          borderBottom: "1px solid var(--ov-border)",
          padding: "1.6rem 0",
        }}
      >
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt style={{ ...displayType, fontSize: "clamp(2.4rem, 4vw, 3.6rem)" }}>
              <CountUp value={stat.value} />
            </dt>
            <dd style={{ margin: "0.35rem 0 0", color: "var(--ov-muted-fg)" }}>{stat.label}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

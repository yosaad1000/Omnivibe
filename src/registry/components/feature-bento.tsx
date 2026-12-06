"use client";

import { displayType, kickerStyle, sectionShell } from "./theme-style";

export function FeatureBento({
  kicker,
  title,
  tiles,
}: {
  kicker: string;
  title: string;
  tiles: { title: string; body: string; size: "sm" | "lg" }[];
}) {
  return (
    <section id="services" style={sectionShell}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <p style={kickerStyle}>{kicker}</p>
        <h2 style={{ ...displayType, fontSize: "clamp(2.4rem, 5vw, 4.2rem)", margin: "0.7rem 0 1.6rem" }}>{title}</h2>
        <div className="ov-bento">
          {tiles.map((tile) => (
            <article
              key={tile.title}
              className={tile.size === "lg" ? "ov-bento-lg" : undefined}
              style={{
                background: tile.size === "lg" ? "var(--ov-brand)" : "var(--ov-card)",
                color: tile.size === "lg" ? "var(--ov-brand-fg)" : "inherit",
                border: "1px solid var(--ov-border)",
                borderRadius: 28,
                padding: "1.5rem",
                minHeight: tile.size === "lg" ? 240 : 180,
              }}
            >
              <h3 style={{ ...displayType, fontSize: tile.size === "lg" ? "2.6rem" : "1.7rem" }}>{tile.title}</h3>
              <p style={{ maxWidth: 420, lineHeight: 1.5, opacity: 0.86 }}>{tile.body}</p>
            </article>
          ))}
        </div>
      </div>
      <style>{`
        .ov-bento { display: grid; grid-template-columns: 1fr; gap: 12px; }
        @media (min-width: 800px) {
          .ov-bento { grid-template-columns: 1fr 1fr; }
          .ov-bento-lg { grid-column: span 2; }
        }
      `}</style>
    </section>
  );
}

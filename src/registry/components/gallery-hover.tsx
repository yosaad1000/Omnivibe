"use client";

import { displayType, kickerStyle, sectionShell } from "./theme-style";

function toneBackground(tone: string) {
  if (/^(#|rgb|hsl|oklch)/.test(tone)) return tone;
  return "var(--ov-brand)";
}

export function GalleryHover({
  kicker,
  title,
  items,
}: {
  kicker: string;
  title: string;
  items: { title: string; caption: string; tone: string }[];
}) {
  return (
    <section id="work" style={sectionShell}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <p style={kickerStyle}>{kicker}</p>
        <h2 style={{ ...displayType, fontSize: "clamp(2.4rem, 5vw, 4.2rem)", margin: "0.7rem 0 1.6rem" }}>{title}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
          {items.map((item) => (
            <article
              key={item.title}
              className="ov-panel"
              style={{
                position: "relative",
                minHeight: 320,
                borderRadius: 24,
                overflow: "hidden",
                background: toneBackground(item.tone),
                color: "#1a120c",
              }}
            >
              <div className="ov-panel-copy" style={{ position: "absolute", inset: "auto 0 0 0", padding: "1.2rem" }}>
                <h3 style={{ ...displayType, fontSize: "1.8rem" }}>{item.title}</h3>
                <p style={{ margin: "0.35rem 0 0" }}>{item.caption}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
      <style>{`
        .ov-panel-copy { transform: translateY(42%); transition: transform 0.45s cubic-bezier(.16,1,.3,1); }
        .ov-panel:hover .ov-panel-copy, .ov-panel:focus-within .ov-panel-copy { transform: translateY(0); }
        @media (prefers-reduced-motion: reduce) {
          .ov-panel-copy { transform: none; transition: none; }
        }
      `}</style>
    </section>
  );
}

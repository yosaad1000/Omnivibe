"use client";

import { displayType } from "./theme-style";

export function MarqueeText({ text }: { text: string }) {
  const chunk = `${text}  /  `;
  return (
    <section
      aria-label={text}
      className="ov-marquee"
      style={{ borderTop: "1px solid var(--ov-border)", borderBottom: "1px solid var(--ov-border)" }}
    >
      <div className="ov-marquee-track">
        {[0, 1].map((copy) => (
          <p key={copy} style={{ ...displayType, fontSize: "clamp(1.6rem, 3vw, 2.5rem)", padding: "1rem 0", whiteSpace: "nowrap" }}>
            {Array.from({ length: 6 }, () => chunk).join("")}
          </p>
        ))}
      </div>
      <style>{`
        .ov-marquee { display: grid; grid-template-columns: minmax(0, 1fr); overflow: clip; }
        .ov-marquee-track { display: flex; width: max-content; grid-column: 1; grid-row: 1; animation: ov-marquee 36s linear infinite; }
        @keyframes ov-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .ov-marquee-track { animation: none; } }
      `}</style>
    </section>
  );
}

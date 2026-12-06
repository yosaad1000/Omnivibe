"use client";

import { displayType, kickerStyle, sectionShell } from "./theme-style";

export function TestimonialsRow({
  kicker,
  title,
  quotes,
}: {
  kicker: string;
  title: string;
  quotes: { quote: string; name: string; role: string }[];
}) {
  return (
    <section id="notes" style={sectionShell}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <p style={kickerStyle}>{kicker}</p>
        <h2 style={{ ...displayType, fontSize: "clamp(2.4rem, 5vw, 4.2rem)", margin: "0.7rem 0 1.6rem" }}>{title}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 18 }}>
          {quotes.map((quote, index) => (
            <figure key={quote.name} className="ov-quote" style={{ margin: 0, animationDelay: `${index * 90}ms` }}>
              <span aria-hidden style={{ ...displayType, fontSize: "3rem", color: "var(--ov-brand)", lineHeight: 1 }}>&ldquo;</span>
              <blockquote style={{ margin: "0.4rem 0 1rem", fontSize: "1.2rem", lineHeight: 1.4 }}>{quote.quote}</blockquote>
              <figcaption>
                <strong>{quote.name}</strong>
                <span style={{ display: "block", color: "var(--ov-muted-fg)" }}>{quote.role}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
      <style>{`
        .ov-quote { animation: ov-quote-in 0.7s cubic-bezier(.16,1,.3,1) both; }
        @keyframes ov-quote-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .ov-quote { animation: none; } }
      `}</style>
    </section>
  );
}

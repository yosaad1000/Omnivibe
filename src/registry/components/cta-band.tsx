"use client";

import { brandLink, displayType, safeHref, sectionShell } from "./theme-style";

export function CtaBand({
  headline,
  body,
  cta,
  ctaHref,
}: {
  headline: string;
  body: string;
  cta: string;
  ctaHref: string;
}) {
  return (
    <section id="visit" style={{ ...sectionShell, background: "var(--ov-brand)", color: "var(--ov-brand-fg)" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <h2 style={{ ...displayType, fontSize: "clamp(2.8rem, 6vw, 5.2rem)" }}>{headline}</h2>
        <p style={{ maxWidth: 480, fontSize: "1.15rem", lineHeight: 1.5 }}>{body}</p>
        <a href={safeHref(ctaHref)} style={{ ...brandLink, background: "var(--ov-brand-fg)", color: "var(--ov-brand)", marginTop: "0.5rem" }}>
          {cta}
        </a>
      </div>
    </section>
  );
}

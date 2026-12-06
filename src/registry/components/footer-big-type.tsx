"use client";

import { displayType, safeHref, sectionPad } from "./theme-style";

export function FooterBigType({
  wordmark,
  address,
  note,
  links,
}: {
  wordmark: string;
  address: string;
  note: string;
  links: { label: string; href: string }[];
}) {
  return (
    <footer id="footer" style={sectionPad}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <p style={{ ...displayType, fontSize: "clamp(3.4rem, 13vw, 9rem)", lineHeight: 0.84, overflowWrap: "anywhere" }}>
          {wordmark}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "1rem 2rem", marginTop: "1.5rem", color: "var(--ov-muted-fg)" }}>
          <p style={{ margin: 0 }}>
            {address}
            <span style={{ display: "block", color: "var(--ov-fg)" }}>{note}</span>
          </p>
          <nav aria-label="Footer" style={{ display: "flex", gap: "1rem" }}>
            {links.map((link) => (
              <a key={link.label} href={safeHref(link.href)} style={{ color: "inherit" }}>{link.label}</a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

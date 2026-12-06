"use client";

import { safeHref } from "./theme-style";

export function NavPill({
  brand,
  links,
}: {
  brand: string;
  links: { label: string; href: string }[];
}) {
  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        padding: "0.85rem clamp(1rem, 3vw, 2rem)",
      }}
    >
      <nav
        aria-label="Primary"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem 1.25rem",
          maxWidth: 1120,
          margin: "0 auto",
          padding: "0.7rem 0.9rem 0.7rem 1.1rem",
          borderRadius: 999,
          border: "1px solid var(--ov-border)",
          background: "color-mix(in srgb, var(--ov-bg) 78%, transparent)",
          backdropFilter: "blur(16px)",
        }}
      >
        <a href="#top" style={{ color: "inherit", textDecoration: "none", fontWeight: 650, letterSpacing: "-0.03em" }}>
          {brand}
        </a>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem 1rem" }}>
          {links.map((link) => (
            <a
              key={link.href + link.label}
              href={safeHref(link.href)}
              style={{ color: "var(--ov-muted-fg)", textDecoration: "none", fontSize: 14 }}
            >
              {link.label}
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}

"use client";

export function MadeWith({ href }: { href: string }) {
  return (
    <a
      href={href}
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 30,
        background: "var(--ov-fg)",
        color: "var(--ov-bg)",
        textDecoration: "none",
        borderRadius: 999,
        padding: "0.45rem 0.75rem",
        fontSize: 12,
        letterSpacing: "0.04em",
      }}
    >
      Made with Omnivibe
    </a>
  );
}

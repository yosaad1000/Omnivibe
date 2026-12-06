import type { CSSProperties } from "react";

export type ThemeTokens = {
  id: string;
  fonts: { display: string; body: string };
  cssVars: {
    background: string;
    foreground: string;
    brand: string;
    brandForeground: string;
    muted: string;
    mutedForeground: string;
    card: string;
    border: string;
  };
};

export type GlobalConfig = {
  smoothScroll: "lenis" | "off";
  pageTransition: "curtain" | "none";
  cursor: "glow" | "none";
  badge: boolean;
};

export function shellStyle(theme: ThemeTokens): CSSProperties {
  const v = theme.cssVars;
  return {
    background: v.background,
    color: v.foreground,
    fontFamily: `"${theme.fonts.body}", sans-serif`,
    minHeight: "100vh",
    ["--ov-bg" as string]: v.background,
    ["--ov-fg" as string]: v.foreground,
    ["--ov-brand" as string]: v.brand,
    ["--ov-brand-fg" as string]: v.brandForeground,
    ["--ov-muted" as string]: v.muted,
    ["--ov-muted-fg" as string]: v.mutedForeground,
    ["--ov-card" as string]: v.card,
    ["--ov-border" as string]: v.border,
    ["--ov-display" as string]: `"${theme.fonts.display}", serif`,
    ["--ov-body" as string]: `"${theme.fonts.body}", sans-serif`,
  };
}

export function fontHref(display: string, body: string) {
  const family = (name: string) => `family=${encodeURIComponent(name)}:wght@400;500;600;700`;
  return `https://fonts.googleapis.com/css2?${family(display)}&${family(body)}&display=swap`;
}

export function safeHref(href: string) {
  if (href.startsWith("#") || href.startsWith("/")) return href;
  if (href.startsWith("https://")) return href;
  return "#";
}

export const displayType: CSSProperties = {
  fontFamily: "var(--ov-display)",
  letterSpacing: "-0.035em",
  fontWeight: 560,
  lineHeight: 0.95,
  margin: 0,
};

export const kickerStyle: CSSProperties = {
  margin: 0,
  fontSize: 12,
  letterSpacing: "0.22em",
  textTransform: "uppercase",
  color: "var(--ov-muted-fg)",
};

export const brandLink: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "var(--ov-brand)",
  color: "var(--ov-brand-fg)",
  textDecoration: "none",
  borderRadius: 999,
  padding: "0.95rem 1.35rem",
  fontWeight: 600,
  border: "none",
  cursor: "pointer",
  font: "inherit",
  lineHeight: 1,
};

export const sectionPad: CSSProperties = {
  padding: "clamp(4.5rem, 9vw, 8rem) clamp(1.25rem, 4vw, 4.5rem)",
};

export const sectionShell: CSSProperties = {
  ...sectionPad,
  scrollMarginTop: 88,
};

import type { ThemeId } from "./schema";
import type { SiteSpec } from "./schema";

export type ThemeTokens = SiteSpec["theme"];

export const THEMES: Record<ThemeId, ThemeTokens> = {
  "espresso-cream": {
    id: "espresso-cream",
    fonts: { display: "Fraunces", body: "Outfit" },
    cssVars: {
      background: "#f4eee6",
      foreground: "#2a1812",
      brand: "#c4562a",
      brandForeground: "#fff8f3",
      muted: "#eadfd2",
      mutedForeground: "#6f5848",
      card: "#fffaf5",
      border: "#e3d4c4",
    },
  },
  "midnight-neon": {
    id: "midnight-neon",
    fonts: { display: "Syne", body: "Manrope" },
    cssVars: {
      background: "#07080d",
      foreground: "#f4f1ea",
      brand: "#d6ff4a",
      brandForeground: "#14180a",
      muted: "#141824",
      mutedForeground: "#a3a8b8",
      card: "#10141f",
      border: "#262b3a",
    },
  },
  "paper-editorial": {
    id: "paper-editorial",
    fonts: { display: "Newsreader", body: "Figtree" },
    cssVars: {
      background: "#f7f4ee",
      foreground: "#1c1a17",
      brand: "#9a3412",
      brandForeground: "#fff7ed",
      muted: "#efeae2",
      mutedForeground: "#5e584f",
      card: "#fffdf9",
      border: "#e4ddd2",
    },
  },
  "ocean-glass": {
    id: "ocean-glass",
    fonts: { display: "Literata", body: "Nunito Sans" },
    cssVars: {
      background: "#e7f3f2",
      foreground: "#082c33",
      brand: "#0f6e78",
      brandForeground: "#f3fffe",
      muted: "#d5e8e6",
      mutedForeground: "#3d6268",
      card: "#f7fffe",
      border: "#c5dddb",
    },
  },
  "brutalist-ink": {
    id: "brutalist-ink",
    fonts: { display: "Space Grotesk", body: "IBM Plex Sans" },
    cssVars: {
      background: "#f2f2f0",
      foreground: "#111111",
      brand: "#ff3b00",
      brandForeground: "#ffffff",
      muted: "#e6e6e3",
      mutedForeground: "#3a3a3a",
      card: "#ffffff",
      border: "#111111",
    },
  },
  blossom: {
    id: "blossom",
    fonts: { display: "Cormorant Garamond", body: "Outfit" },
    cssVars: {
      background: "#fbf3f4",
      foreground: "#2b1420",
      brand: "#c43b6e",
      brandForeground: "#fff7fa",
      muted: "#f3e3e7",
      mutedForeground: "#7a4d5c",
      card: "#fffafb",
      border: "#efd5dc",
    },
  },
  "forest-night": {
    id: "forest-night",
    fonts: { display: "Fraunces", body: "Figtree" },
    cssVars: {
      background: "#0e1712",
      foreground: "#e7f2ea",
      brand: "#d7e36a",
      brandForeground: "#152015",
      muted: "#17241c",
      mutedForeground: "#b7c7bc",
      card: "#14211a",
      border: "#2a3d32",
    },
  },
  "sand-gold": {
    id: "sand-gold",
    fonts: { display: "Cormorant Garamond", body: "Manrope" },
    cssVars: {
      background: "#f6f0e6",
      foreground: "#241c12",
      brand: "#8a6232",
      brandForeground: "#fff9ef",
      muted: "#efe4d2",
      mutedForeground: "#6d5a42",
      card: "#fffaf2",
      border: "#e6d7c0",
    },
  },
};

export const THEME_NOTES: Record<ThemeId, string> = {
  "espresso-cream": "warm paper, copper, cafe and food",
  "midnight-neon": "near-black with an acid accent, studios and night",
  "paper-editorial": "magazine paper, serif, portfolios",
  "ocean-glass": "cool mineral water, classrooms and calm products",
  "brutalist-ink": "hard black rules and one loud accent",
  blossom: "soft rose, florals, gentle brands",
  "forest-night": "deep green night, outdoor and quiet luxury",
  "sand-gold": "sand, brass, hotels and slow luxury",
};

import { REGISTRY, MOTION_BUDGET, specMotionCost } from "./catalog";
import { INDUSTRIES, THEME_IDS, siteSpecSchema, type SiteSpec } from "./schema";
import { THEMES } from "./themes";

const SINGLETONS = new Set(["nav-pill", "footer-big-type", "scene-orb"]);

export function coerceRawSpec(input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const spec = input as Record<string, unknown>;
  spec.version = 1;
  if (!spec.gaps) spec.gaps = [];

  const brief = (spec.brief && typeof spec.brief === "object" ? spec.brief : {}) as Record<string, unknown>;
  spec.brief = brief;
  if (!INDUSTRIES.includes(brief.industry as never)) brief.industry = "generic";
  if (!["low", "medium", "high"].includes(String(brief.motion))) brief.motion = "medium";
  if (!Array.isArray(brief.mood) || brief.mood.length === 0) brief.mood = ["warm"];
  if (typeof brief.tagline !== "string" || !brief.tagline.trim()) {
    brief.tagline = typeof brief.name === "string" ? `${brief.name} — an animated site` : "An animated site";
  }

  const theme = spec.theme;
  const themeId = typeof theme === "string"
    ? theme
    : theme && typeof theme === "object" && "id" in theme
      ? String((theme as { id: unknown }).id)
      : "";
  if (THEME_IDS.includes(themeId as never)) {
    spec.theme = THEMES[themeId as keyof typeof THEMES];
  }

  const global = (spec.global && typeof spec.global === "object" ? spec.global : {}) as Record<string, unknown>;
  spec.global = {
    smoothScroll: global.smoothScroll === "off" ? "off" : "lenis",
    pageTransition: global.pageTransition === "none" ? "none" : "curtain",
    cursor: global.cursor === "none" ? "none" : "glow",
    badge: global.badge === false ? false : true,
  };

  if (Array.isArray(spec.sections)) {
    const seen = new Set<string>();
    spec.sections = spec.sections.filter((section) => {
      if (!section || typeof section !== "object" || !("item" in section)) return false;
      const id = String((section as { item: unknown }).item);
      if (!SINGLETONS.has(id)) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  return spec;
}

export function validateSiteSpec(input: unknown): { ok: true; spec: SiteSpec } | { ok: false; errors: string[] } {
  const parsed = siteSpecSchema.safeParse(coerceRawSpec(input));
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.slice(0, 8).map((issue) => `${issue.path.join(".") || "spec"}: ${issue.message}`),
    };
  }

  const sections = orderSections(parsed.data.sections);
  const spec: SiteSpec = { ...parsed.data, sections };
  const errors: string[] = [];
  const scenes = sections.filter((section) => section.item === "scene-orb");
  if (scenes.length > 1) errors.push("at most one scene-orb");
  const cost = specMotionCost(spec);
  if (cost > MOTION_BUDGET) errors.push(`motion cost ${cost} exceeds ${MOTION_BUDGET}`);
  const known = new Set(REGISTRY.map((item) => item.id));
  for (const section of sections) {
    if (!known.has(section.item)) errors.push(`unknown item ${section.item}`);
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, spec };
}

function orderSections(sections: SiteSpec["sections"]): SiteSpec["sections"] {
  const nav = sections.filter((section) => section.item === "nav-pill");
  const footer = sections.filter((section) => section.item === "footer-big-type");
  const middle = sections.filter((section) => section.item !== "nav-pill" && section.item !== "footer-big-type");
  return [...nav, ...middle, ...footer];
}

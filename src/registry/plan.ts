import { MOTION_BUDGET, specMotionCost } from "./catalog";
import { sectionById, sectionsFor } from "./copy";
import type { Industry, Section, SectionId, SiteSpec, ThemeId } from "./schema";
import { THEMES } from "./themes";
import { validateSiteSpec } from "./validate";

const DEFAULT_NAMES: Record<Industry, string> = {
  cafe: "Ember & Oat",
  portfolio: "Nia Voss",
  studio: "Northline",
  education: "Orbit Lab",
  generic: "Fieldnote",
};

const TAGLINES: Record<Industry, string> = {
  cafe: "A small roastery with a long bar and a short menu.",
  portfolio: "Identity and sites for small cultural teams.",
  studio: "Animated sites and titles with a job to do.",
  education: "A lesson and a quiz that fit in one period.",
  generic: "An animated page with a point of view.",
};

const MOODS: Record<Industry, string[]> = {
  cafe: ["warm", "artisan"],
  portfolio: ["editorial", "quiet"],
  studio: ["precise", "dark"],
  education: ["playful", "clear"],
  generic: ["warm", "direct"],
};

const THEME_HINTS: Array<[RegExp, ThemeId]> = [
  [/brutal/, "brutalist-ink"],
  [/neon|midnight/, "midnight-neon"],
  [/editorial|magazine/, "paper-editorial"],
  [/ocean|coastal/, "ocean-glass"],
  [/blossom|floral/, "blossom"],
  [/forest/, "forest-night"],
  [/sand|luxury|brass/, "sand-gold"],
  [/dark/, "midnight-neon"],
  [/warm|cozy|espresso|cream/, "espresso-cream"],
];

const DROP_ORDER: SectionId[] = [
  "marquee-text",
  "testimonials-row",
  "gallery-hover",
  "stat-strip",
  "feature-bento",
  "menu-cards",
];

export type PlanSource = "recipe" | "edit" | "unchanged";

export function classifyIndustry(prompt: string): Industry {
  const text = prompt.toLowerCase();
  if (/quiz|classroom|student|lesson|science|trivia|\bgame\b/.test(text)) return "education";
  if (/cafe|coffee|roaster|bakery|bistro|tea shop|pastry/.test(text)) return "cafe";
  if (/portfolio|photographer|case stud|personal site|designer/.test(text)) return "portfolio";
  if (/studio|agency|motion/.test(text)) return "studio";
  return "generic";
}

export function extractName(prompt: string, fallback: string) {
  const called = prompt.match(/\b(?:called|named)\s+([^.,\n]+)/i);
  const quoted = prompt.match(/[“"]([^”"]{2,40})[”"]/);
  const raw = (called?.[1] ?? quoted?.[1] ?? "").trim();
  if (raw.length >= 2 && raw.length <= 40) return raw;
  return fallback;
}

export function themeForPrompt(prompt: string, fallback: ThemeId): ThemeId {
  const text = prompt.toLowerCase();
  for (const [pattern, theme] of THEME_HINTS) {
    if (pattern.test(text)) return theme;
  }
  return fallback;
}

export function quizTopic(prompt: string, industry: Industry): "coffee" | "space" | "design" | "motion" {
  const text = prompt.toLowerCase();
  if (/coffee|cafe|roaster/.test(text)) return "coffee";
  if (industry === "portfolio") return "design";
  if (industry === "studio") return "motion";
  return "space";
}

export function buildRecipe(prompt: string): SiteSpec {
  const industry = classifyIndustry(prompt);
  const name = extractName(prompt, DEFAULT_NAMES[industry]);
  const themeId = themeForPrompt(prompt, defaultTheme(industry));
  const motion = /\b(subtle|calm|quiet motion|low motion)\b/i.test(prompt) ? "low" : industry === "generic" ? "medium" : "high";
  let sections = sectionsFor(industry, name, quizTopic(prompt, industry));
  if (/\b3d\b|webgl|three\.js|3d scene/i.test(prompt) && !sections.some((section) => section.item === "scene-orb")) {
    sections = swapOrInsert(sections, "scroll-story", "scene-orb", industry, name, prompt);
  }
  const spec: SiteSpec = {
    version: 1,
    brief: {
      industry,
      name,
      tagline: TAGLINES[industry],
      mood: MOODS[industry],
      motion,
    },
    theme: THEMES[themeId],
    global: motion === "low"
      ? { smoothScroll: "off", pageTransition: "none", cursor: "none", badge: true }
      : { smoothScroll: "lenis", pageTransition: "curtain", cursor: "glow", badge: true },
    sections,
    gaps: [],
  };
  return fitBudget(spec);
}

function defaultTheme(industry: Industry): ThemeId {
  if (industry === "cafe") return "espresso-cream";
  if (industry === "portfolio") return "paper-editorial";
  if (industry === "studio") return "midnight-neon";
  if (industry === "education") return "ocean-glass";
  return "sand-gold";
}

function swapOrInsert(sections: Section[], replace: SectionId, insert: SectionId, industry: Industry, name: string, prompt: string): Section[] {
  const created = sectionById(insert, industry, name, quizTopic(prompt, industry));
  if (!created) return sections;
  const index = sections.findIndex((section) => section.item === replace);
  if (index >= 0) {
    const next = sections.slice();
    next[index] = created;
    return next;
  }
  const footer = sections.findIndex((section) => section.item === "footer-big-type");
  const next = sections.slice();
  next.splice(footer === -1 ? next.length : footer, 0, created);
  return next;
}

export function fitBudget(spec: SiteSpec): SiteSpec {
  let next = spec;
  for (const id of DROP_ORDER) {
    if (specMotionCost(next) <= MOTION_BUDGET) break;
    if (next.sections.length <= 4) break;
    const filtered = next.sections.filter((section) => section.item !== id);
    if (filtered.length === next.sections.length) continue;
    next = { ...next, sections: filtered };
  }
  return next;
}

export function applyLocalEdit(prompt: string, previous: SiteSpec): SiteSpec | null {
  const text = prompt.toLowerCase();
  let spec: SiteSpec = structuredClone(previous);
  let changed = false;
  const topic = quizTopic(`${previous.brief.industry} ${prompt}`, previous.brief.industry);

  const theme = themeForPrompt(prompt, spec.theme.id);
  if (theme !== spec.theme.id && THEME_HINTS.some(([pattern]) => pattern.test(text))) {
    spec = { ...spec, theme: THEMES[theme] };
    changed = true;
  }

  const ensure = (id: SectionId) => {
    if (spec.sections.some((section) => section.item === id)) return;
    const created = sectionById(id, spec.brief.industry, spec.brief.name, topic);
    if (!created) return;
    const footer = spec.sections.findIndex((section) => section.item === "footer-big-type");
    const sections = spec.sections.slice();
    sections.splice(footer === -1 ? sections.length : footer, 0, created);
    spec = { ...spec, sections };
    changed = true;
  };

  const remove = (id: SectionId) => {
    if (!spec.sections.some((section) => section.item === id)) return;
    if (spec.sections.length <= 4) return;
    spec = { ...spec, sections: spec.sections.filter((section) => section.item !== id) };
    changed = true;
  };

  if (/add (a )?(pricing|prices|plans)/.test(text)) ensure("pricing-stack");
  if (/remove pricing|without pricing|no pricing/.test(text)) remove("pricing-stack");
  if (/add (a )?(quiz|game)|quiz game/.test(text)) ensure("quiz-game");
  if (/remove (the )?(quiz|game)|without (the )?(quiz|game)/.test(text)) remove("quiz-game");
  if (/add (a )?gallery|add (some )?images/.test(text)) ensure("gallery-hover");
  if (/remove (the )?gallery/.test(text)) remove("gallery-hover");
  if (/add (a )?3d|add (a )?scene|webgl/.test(text)) {
    remove("scroll-story");
    ensure("scene-orb");
  }
  if (/remove (the )?3d|remove (the )?scene|no 3d/.test(text)) remove("scene-orb");
  if (/no cursor|cursor off|hide (the )?cursor/.test(text)) {
    spec = { ...spec, global: { ...spec.global, cursor: "none" } };
    changed = true;
  }
  if (/no smooth scroll|disable lenis|stop smooth scroll/.test(text)) {
    spec = { ...spec, global: { ...spec.global, smoothScroll: "off" } };
    changed = true;
  }

  const quoted = prompt.match(/[“"]([^”"]{2,80})[”"]/);
  if (quoted && /headline|title|call it|rename/.test(text)) {
    spec = {
      ...spec,
      sections: spec.sections.map((section) => {
        if (section.item !== "hero-split-reveal") return section;
        return { ...section, props: { ...section.props, headline: quoted[1] } };
      }),
      brief: /rename|call it/.test(text) ? { ...spec.brief, name: quoted[1].slice(0, 40) } : spec.brief,
    };
    changed = true;
  }

  if (!changed) return null;
  spec = fitBudget(spec);
  spec.gaps = previous.gaps;
  const validated = validateSiteSpec(spec);
  return validated.ok ? validated.spec : null;
}

export function looksLikeFreshBrief(prompt: string) {
  return prompt.length > 220 || /\b(build|create|design|make)\b/i.test(prompt);
}

export function planSite(prompt: string, previous?: SiteSpec | null): { spec: SiteSpec; source: PlanSource } {
  const trimmed = prompt.trim();
  if (previous) {
    const edited = applyLocalEdit(trimmed, previous);
    if (edited) return { spec: edited, source: "edit" };
  }
  if (!previous || looksLikeFreshBrief(trimmed)) {
    const validated = validateSiteSpec(buildRecipe(trimmed));
    if (!validated.ok) {
      throw new Error(`Recipe was invalid: ${validated.errors.join("; ")}`);
    }
    return { spec: validated.spec, source: "recipe" };
  }
  return { spec: previous, source: "unchanged" };
}

export function titleFromSpec(spec: SiteSpec) {
  const words = spec.brief.name.replace(/[^\w\s&'-]/g, "").split(/\s+/).filter(Boolean).slice(0, 3);
  return words.join(" ") || "New Site";
}

export function replyFromSpec(spec: SiteSpec, source: string) {
  const names = spec.sections.slice(0, 5).map((section) => section.item.replace(/-/g, " ")).join(", ");
  const via = source === "model" ? "a short plan" : "the section library";
  const custom = spec.gaps.length
    ? ` Custom sections: ${spec.gaps.map((gap) => gap.id).join(", ")}.`
    : "";
  return `Here's ${spec.brief.name}. I composed it from ${via}: ${names}.${custom}`;
}

import type { SectionId, SiteSpec } from "./schema";

type GlobalConfig = SiteSpec["global"];

export const REGISTRY_VERSION = 1;
export const MOTION_BUDGET = 24;

export type RegistryKind =
  | "nav"
  | "hero"
  | "section"
  | "gallery"
  | "footer"
  | "scene-3d"
  | "game-mechanic"
  | "cursor"
  | "transition";

type RegistryRecord = {
  id: string;
  component: string;
  file: string;
  placement: "section" | "global";
  kind: RegistryKind;
  title: string;
  description: string;
  tags: string[];
  moods: string[];
  motion: {
    libs: Array<"gsap" | "motion" | "lenis" | "r3f" | "css">;
    intensity: 1 | 2 | 3;
    cost: number;
    reducedMotion: "handled" | "static-fallback";
    mobile: "ok" | "degrades";
  };
  propsDoc: string;
};

export const REGISTRY: RegistryRecord[] = [
  {
    id: "nav-pill",
    component: "NavPill",
    file: "nav-pill.tsx",
    placement: "section",
    kind: "nav",
    title: "Pill navigation",
    description: "Sticky rounded navigation with a brand and a few text links.",
    tags: ["nav", "sticky"],
    moods: ["warm", "editorial", "playful", "luxury", "brutalist"],
    motion: { libs: ["css"], intensity: 1, cost: 1, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "brand, links[{label,href}]",
  },
  {
    id: "hero-split-reveal",
    component: "HeroSplitReveal",
    file: "hero-split-reveal.tsx",
    placement: "section",
    kind: "hero",
    title: "Split headline reveal",
    description: "Oversized headline that rises into place beside a short aside card.",
    tags: ["hero", "split-text", "reveal"],
    moods: ["warm", "editorial", "luxury", "playful"],
    motion: { libs: ["gsap"], intensity: 3, cost: 3, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "eyebrow, headline (newline splits lines), subhead, cta, ctaHref, aside",
  },
  {
    id: "marquee-text",
    component: "MarqueeText",
    file: "marquee-text.tsx",
    placement: "section",
    kind: "section",
    title: "Text marquee",
    description: "A single looping line of display type. Use it as a palate cleanser between sections.",
    tags: ["marquee", "type"],
    moods: ["playful", "brutalist", "warm"],
    motion: { libs: ["css"], intensity: 2, cost: 2, reducedMotion: "static-fallback", mobile: "ok" },
    propsDoc: "text",
  },
  {
    id: "scroll-story",
    component: "ScrollStory",
    file: "scroll-story.tsx",
    placement: "section",
    kind: "section",
    title: "Pinned scroll story",
    description: "A sticky chapter title while steps advance, with a scroll-linked progress bar.",
    tags: ["scroll", "pinned", "story"],
    moods: ["editorial", "warm", "luxury"],
    motion: { libs: ["gsap"], intensity: 3, cost: 4, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "kicker, title, steps[{title,body}] (2-4)",
  },
  {
    id: "menu-cards",
    component: "MenuCards",
    file: "menu-cards.tsx",
    placement: "section",
    kind: "section",
    title: "Tilt cards",
    description: "A short list of offerings on cards that tilt toward the pointer. Works for menus, services, or lessons.",
    tags: ["cards", "tilt", "menu"],
    moods: ["warm", "playful", "editorial"],
    motion: { libs: ["motion"], intensity: 2, cost: 2, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "kicker, title, items[{name,detail,meta}] (2-4)",
  },
  {
    id: "gallery-hover",
    component: "GalleryHover",
    file: "gallery-hover.tsx",
    placement: "section",
    kind: "gallery",
    title: "Hover gallery",
    description: "Color panels, not stock photos. Captions rise on hover. tone is a hex color.",
    tags: ["gallery", "hover"],
    moods: ["editorial", "warm", "brutalist"],
    motion: { libs: ["css"], intensity: 2, cost: 2, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "kicker, title, items[{title,caption,tone}] (2-4)",
  },
  {
    id: "feature-bento",
    component: "FeatureBento",
    file: "feature-bento.tsx",
    placement: "section",
    kind: "section",
    title: "Bento grid",
    description: "An uneven grid for services, selected work, or reasons to stay. One tile can be size lg.",
    tags: ["bento", "grid"],
    moods: ["editorial", "luxury", "playful"],
    motion: { libs: ["css"], intensity: 1, cost: 1, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "kicker, title, tiles[{title,body,size:sm|lg}] (3-4)",
  },
  {
    id: "stat-strip",
    component: "StatStrip",
    file: "stat-strip.tsx",
    placement: "section",
    kind: "section",
    title: "Counting stats",
    description: "Two to four big figures. Numeric values count up once.",
    tags: ["stats", "count"],
    moods: ["editorial", "luxury", "brutalist"],
    motion: { libs: ["css"], intensity: 1, cost: 1, reducedMotion: "static-fallback", mobile: "ok" },
    propsDoc: "stats[{value,label}] (2-4). value like 14, 6yr, or 2.4k",
  },
  {
    id: "pricing-stack",
    component: "PricingStack",
    file: "pricing-stack.tsx",
    placement: "section",
    kind: "section",
    title: "Pricing stack",
    description: "Two or three plans. Mark one featured.",
    tags: ["pricing"],
    moods: ["luxury", "brutalist", "editorial"],
    motion: { libs: ["css"], intensity: 1, cost: 1, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "kicker, title, plans[{name,price,detail,featured,features[]}]",
  },
  {
    id: "testimonials-row",
    component: "TestimonialsRow",
    file: "testimonials-row.tsx",
    placement: "section",
    kind: "section",
    title: "Quote row",
    description: "Two or three short quotes with a name and a role. No avatars.",
    tags: ["quotes", "social-proof"],
    moods: ["warm", "editorial", "luxury"],
    motion: { libs: ["css"], intensity: 1, cost: 2, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "kicker, title, quotes[{quote,name,role}]",
  },
  {
    id: "quiz-game",
    component: "QuizGame",
    file: "quiz-game.tsx",
    placement: "section",
    kind: "game-mechanic",
    title: "Quiz game",
    description: "A playable multiple-choice quiz with explanations and a score. Use for classrooms and educational games.",
    tags: ["quiz", "game", "interactive"],
    moods: ["playful", "editorial"],
    motion: { libs: ["css"], intensity: 2, cost: 2, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "kicker, title, intro, questions[{prompt,choices[],answer,explain}] (3-4 questions, answer is a 0-based index)",
  },
  {
    id: "scene-orb",
    component: "SceneOrb",
    file: "scene-orb.tsx",
    placement: "section",
    kind: "scene-3d",
    title: "Turning solid",
    description: "One WebGL solid that turns in the brand color. Falls back to a still poster on phones and reduced motion. At most one per page.",
    tags: ["3d", "webgl", "hero-object"],
    moods: ["luxury", "brutalist", "playful"],
    motion: { libs: ["r3f"], intensity: 3, cost: 5, reducedMotion: "static-fallback", mobile: "degrades" },
    propsDoc: "kicker, title, caption",
  },
  {
    id: "cta-band",
    component: "CtaBand",
    file: "cta-band.tsx",
    placement: "section",
    kind: "section",
    title: "Closing band",
    description: "A full-bleed closing invitation in the brand color.",
    tags: ["cta"],
    moods: ["warm", "luxury", "editorial", "playful"],
    motion: { libs: ["css"], intensity: 1, cost: 1, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "headline, body, cta, ctaHref",
  },
  {
    id: "footer-big-type",
    component: "FooterBigType",
    file: "footer-big-type.tsx",
    placement: "section",
    kind: "footer",
    title: "Big-type footer",
    description: "The name set enormous, with an address, a note, and a few links.",
    tags: ["footer", "display-type"],
    moods: ["editorial", "brutalist", "luxury", "warm"],
    motion: { libs: ["css"], intensity: 1, cost: 2, reducedMotion: "handled", mobile: "ok" },
    propsDoc: "wordmark, address, note, links[{label,href}]",
  },
  {
    id: "cursor-glow",
    component: "CursorGlow",
    file: "cursor-glow.tsx",
    placement: "global",
    kind: "cursor",
    title: "Cursor glow",
    description: "A soft brand-colored glow that follows the pointer. Set global.cursor to glow or none.",
    tags: ["cursor"],
    moods: ["luxury", "playful", "warm"],
    motion: { libs: ["css"], intensity: 2, cost: 2, reducedMotion: "static-fallback", mobile: "degrades" },
    propsDoc: "global.cursor = glow | none",
  },
  {
    id: "curtain",
    component: "Curtain",
    file: "curtain.tsx",
    placement: "global",
    kind: "transition",
    title: "Curtain wipe",
    description: "A two-panel wipe on first paint. Set global.pageTransition to curtain or none.",
    tags: ["transition", "load"],
    moods: ["editorial", "luxury", "brutalist"],
    motion: { libs: ["css"], intensity: 2, cost: 1, reducedMotion: "static-fallback", mobile: "ok" },
    propsDoc: "global.pageTransition = curtain | none",
  },
];

const byId = new Map(REGISTRY.map((item) => [item.id, item]));

export function getRegistryItem(id: string) {
  return byId.get(id);
}

export function motionCostOf(id: string) {
  return byId.get(id)?.motion.cost ?? 0;
}

export function specMotionCost(spec: { sections: { item: string }[]; global: GlobalConfig }) {
  let cost = spec.sections.reduce((sum, section) => sum + motionCostOf(section.item), 0);
  if (spec.global.cursor === "glow") cost += motionCostOf("cursor-glow");
  if (spec.global.pageTransition === "curtain") cost += motionCostOf("curtain");
  return cost;
}

export function catalogForPlanner() {
  return REGISTRY.map((item) => {
    return `${item.id} | ${item.placement} ${item.kind} | cost ${item.motion.cost} | ${item.propsDoc} | ${item.description}`;
  }).join("\n");
}

export function isSectionId(id: string): id is SectionId {
  const item = byId.get(id);
  return item?.placement === "section";
}

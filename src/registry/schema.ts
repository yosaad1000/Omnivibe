import { z } from "zod";

export const THEME_IDS = [
  "espresso-cream",
  "midnight-neon",
  "paper-editorial",
  "ocean-glass",
  "brutalist-ink",
  "blossom",
  "forest-night",
  "sand-gold",
] as const;

export const INDUSTRIES = ["cafe", "portfolio", "studio", "education", "generic"] as const;

export const themeSchema = z.object({
  id: z.enum(THEME_IDS),
  fonts: z.object({
    display: z.string().min(1).max(40),
    body: z.string().min(1).max(40),
  }),
  cssVars: z.object({
    background: z.string().min(1).max(40),
    foreground: z.string().min(1).max(40),
    brand: z.string().min(1).max(40),
    brandForeground: z.string().min(1).max(40),
    muted: z.string().min(1).max(40),
    mutedForeground: z.string().min(1).max(40),
    card: z.string().min(1).max(40),
    border: z.string().min(1).max(40),
  }),
});

const linkSchema = z.object({
  label: z.string().min(1).max(32),
  href: z.string().min(1).max(200),
});

export const sectionSchema = z.discriminatedUnion("item", [
  z.object({
    item: z.literal("nav-pill"),
    props: z.object({
      brand: z.string().min(1).max(40),
      links: z.array(linkSchema).min(1).max(5),
    }),
  }),
  z.object({
    item: z.literal("hero-split-reveal"),
    props: z.object({
      eyebrow: z.string().min(1).max(48),
      headline: z.string().min(1).max(90),
      subhead: z.string().min(1).max(220),
      cta: z.string().min(1).max(32),
      ctaHref: z.string().min(1).max(200),
      aside: z.string().min(1).max(180),
    }),
  }),
  z.object({
    item: z.literal("marquee-text"),
    props: z.object({
      text: z.string().min(1).max(180),
    }),
  }),
  z.object({
    item: z.literal("scroll-story"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(80),
      steps: z.array(z.object({
        title: z.string().min(1).max(32),
        body: z.string().min(1).max(180),
      })).min(2).max(4),
    }),
  }),
  z.object({
    item: z.literal("menu-cards"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(60),
      items: z.array(z.object({
        name: z.string().min(1).max(40),
        detail: z.string().min(1).max(80),
        meta: z.string().min(1).max(24),
      })).min(2).max(4),
    }),
  }),
  z.object({
    item: z.literal("gallery-hover"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(60),
      items: z.array(z.object({
        title: z.string().min(1).max(40),
        caption: z.string().min(1).max(80),
        tone: z.string().min(1).max(32),
      })).min(2).max(4),
    }),
  }),
  z.object({
    item: z.literal("feature-bento"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(60),
      tiles: z.array(z.object({
        title: z.string().min(1).max(40),
        body: z.string().min(1).max(140),
        size: z.enum(["sm", "lg"]),
      })).min(3).max(4),
    }),
  }),
  z.object({
    item: z.literal("stat-strip"),
    props: z.object({
      stats: z.array(z.object({
        value: z.string().min(1).max(12),
        label: z.string().min(1).max(32),
      })).min(2).max(4),
    }),
  }),
  z.object({
    item: z.literal("pricing-stack"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(60),
      plans: z.array(z.object({
        name: z.string().min(1).max(24),
        price: z.string().min(1).max(16),
        detail: z.string().min(1).max(120),
        featured: z.boolean(),
        features: z.array(z.string().min(1).max(60)).min(2).max(4),
      })).min(2).max(3),
    }),
  }),
  z.object({
    item: z.literal("testimonials-row"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(60),
      quotes: z.array(z.object({
        quote: z.string().min(1).max(180),
        name: z.string().min(1).max(40),
        role: z.string().min(1).max(40),
      })).min(2).max(3),
    }),
  }),
  z.object({
    item: z.literal("quiz-game"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(60),
      intro: z.string().min(1).max(180),
      questions: z.array(z.object({
        prompt: z.string().min(1).max(160),
        choices: z.array(z.string().min(1).max(80)).min(2).max(4),
        answer: z.number().int().min(0).max(3),
        explain: z.string().min(1).max(200),
      }).refine((question) => question.answer < question.choices.length, {
        message: "answer index is outside choices",
      })).min(3).max(4),
    }),
  }),
  z.object({
    item: z.literal("scene-orb"),
    props: z.object({
      kicker: z.string().min(1).max(40),
      title: z.string().min(1).max(60),
      caption: z.string().min(1).max(180),
    }),
  }),
  z.object({
    item: z.literal("cta-band"),
    props: z.object({
      headline: z.string().min(1).max(90),
      body: z.string().min(1).max(180),
      cta: z.string().min(1).max(32),
      ctaHref: z.string().min(1).max(200),
    }),
  }),
  z.object({
    item: z.literal("footer-big-type"),
    props: z.object({
      wordmark: z.string().min(1).max(40),
      address: z.string().min(1).max(80),
      note: z.string().min(1).max(120),
      links: z.array(linkSchema).min(1).max(5),
    }),
  }),
]);

export const globalSchema = z.object({
  smoothScroll: z.enum(["lenis", "off"]),
  pageTransition: z.enum(["curtain", "none"]),
  cursor: z.enum(["glow", "none"]),
  badge: z.boolean(),
});

export const gapSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  brief: z.string().min(1).max(240),
});

export const siteSpecSchema = z.object({
  version: z.literal(1),
  brief: z.object({
    industry: z.enum(INDUSTRIES),
    name: z.string().min(1).max(40),
    tagline: z.string().min(1).max(160),
    mood: z.array(z.string().min(1).max(24)).min(1).max(4),
    motion: z.enum(["low", "medium", "high"]),
  }),
  theme: themeSchema,
  global: globalSchema,
  sections: z.array(sectionSchema).min(4).max(12),
  gaps: z.array(gapSchema).max(2),
});

export type ThemeId = (typeof THEME_IDS)[number];
export type Industry = (typeof INDUSTRIES)[number];
export type SiteSpec = z.infer<typeof siteSpecSchema>;
export type Section = SiteSpec["sections"][number];
export type SectionId = Section["item"];
export type Gap = z.infer<typeof gapSchema>;

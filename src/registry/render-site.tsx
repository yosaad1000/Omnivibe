"use client";

import dynamic from "next/dynamic";
import { CtaBand } from "./components/cta-band";
import { FeatureBento } from "./components/feature-bento";
import { FooterBigType } from "./components/footer-big-type";
import { GalleryHover } from "./components/gallery-hover";
import { HeroSplitReveal } from "./components/hero-split-reveal";
import { MarqueeText } from "./components/marquee-text";
import { MenuCards } from "./components/menu-cards";
import { NavPill } from "./components/nav-pill";
import { PricingStack } from "./components/pricing-stack";
import { QuizGame } from "./components/quiz-game";
import { ScrollStory } from "./components/scroll-story";
import { SiteShell } from "./components/site-shell";
import { StatStrip } from "./components/stat-strip";
import { TestimonialsRow } from "./components/testimonials-row";
import type { SiteSpec } from "./schema";

const SceneOrb = dynamic(() => import("./components/scene-orb").then((mod) => mod.SceneOrb), {
  ssr: false,
  loading: () => <div style={{ minHeight: 460 }} />,
});

export function SiteRenderer({
  spec,
  embed = false,
  badgeHref = "/",
  badge,
}: {
  spec: SiteSpec;
  embed?: boolean;
  badgeHref?: string;
  badge?: boolean;
}) {
  const globalConfig = badge === undefined ? spec.global : { ...spec.global, badge };
  return (
    <SiteShell theme={spec.theme} globalConfig={globalConfig} embed={embed} badgeHref={badgeHref}>
      {spec.sections.map((section, index) => {
        const key = `${section.item}-${index}`;
        switch (section.item) {
          case "nav-pill":
            return <NavPill key={key} {...section.props} />;
          case "hero-split-reveal":
            return <HeroSplitReveal key={key} {...section.props} />;
          case "marquee-text":
            return <MarqueeText key={key} {...section.props} />;
          case "scroll-story":
            return <ScrollStory key={key} {...section.props} />;
          case "menu-cards":
            return <MenuCards key={key} {...section.props} />;
          case "gallery-hover":
            return <GalleryHover key={key} {...section.props} />;
          case "feature-bento":
            return <FeatureBento key={key} {...section.props} />;
          case "stat-strip":
            return <StatStrip key={key} {...section.props} />;
          case "pricing-stack":
            return <PricingStack key={key} {...section.props} />;
          case "testimonials-row":
            return <TestimonialsRow key={key} {...section.props} />;
          case "quiz-game":
            return <QuizGame key={key} {...section.props} />;
          case "scene-orb":
            return <SceneOrb key={key} {...section.props} />;
          case "cta-band":
            return <CtaBand key={key} {...section.props} />;
          case "footer-big-type":
            return <FooterBigType key={key} {...section.props} />;
          default: {
            const unreachable: never = section;
            return unreachable;
          }
        }
      })}
    </SiteShell>
  );
}

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { assembleSite, injectCustomSections } from "./assemble";
import { REGISTRY } from "./catalog";
import { PROJECT_TEMPLATES } from "../modules/home/constants";
import { applyLocalEdit, planSite } from "./plan";
import { extractJson } from "./plan-model";
import { samples } from "./samples";
import { validateSiteSpec } from "./validate";

describe("registry plans", () => {
  it("builds a valid cafe, portfolio, studio, and classroom from the starter prompts", () => {
    for (const template of PROJECT_TEMPLATES) {
      const planned = planSite(template.prompt);
      assert.equal(planned.source, "recipe");
      assert.ok(planned.spec.sections.some((section) => section.item === "hero-split-reveal"));
      assert.ok(planned.spec.sections.some((section) => section.item === "footer-big-type"));
      assert.equal(planned.spec.sections.filter((section) => section.item === "scene-orb").length <= 1, true);
    }
  });

  it("names the sample sites from the prompt", () => {
    assert.equal(samples.ember.brief.name, "Ember & Oat");
    assert.equal(samples.ember.brief.industry, "cafe");
    assert.equal(samples.nia.brief.industry, "portfolio");
    assert.equal(samples.northline.brief.industry, "studio");
    assert.equal(samples.northline.sections.some((section) => section.item === "scene-orb"), true);
    assert.equal(samples.orbit.brief.industry, "education");
    assert.equal(samples.orbit.sections.some((section) => section.item === "quiz-game"), true);
  });

  it("edits a theme and a headline without calling a model", () => {
    const darker = applyLocalEdit("make it darker", samples.ember);
    assert.equal(darker?.theme.id, "midnight-neon");
    const renamed = applyLocalEdit('set the headline to "First light"', samples.ember);
    const hero = renamed?.sections.find((section) => section.item === "hero-split-reveal");
    assert.equal(hero?.item === "hero-split-reveal" && hero.props.headline, "First light");
  });

  it("adds a quiz to a cafe and stays inside the motion budget", () => {
    const withQuiz = planSite("add a quiz", samples.ember);
    assert.equal(withQuiz.source, "edit");
    assert.equal(withQuiz.spec.sections.some((section) => section.item === "quiz-game"), true);
    assert.equal(validateSiteSpec(withQuiz.spec).ok, true);
  });

  it("keeps the previous site when a short follow-up is not understood", () => {
    const kept = planSite("hmm", samples.ember);
    assert.equal(kept.source, "unchanged");
    assert.equal(kept.spec.brief.name, samples.ember.brief.name);
  });
});

describe("assembler", () => {
  it("writes a Next page from registry files and the theme", () => {
    const files = assembleSite(samples.ember);
    assert.match(files["app/page.tsx"], /HeroSplitReveal/);
    assert.match(files["app/page.tsx"], /MenuCards/);
    assert.match(files["app/page.tsx"], /custom-sections/);
    assert.match(files["site-spec.json"], /espresso-cream/);
    assert.equal(files["components/ov/scene-orb.tsx"], undefined);
    assert.match(files["components/ov/hero-split-reveal.tsx"], /gsap/);
    assert.match(files["components/ov/menu-cards.tsx"], /ov-menu-in/);
    assert.match(files["components/ov/site-shell.tsx"], /lenis/);
    assert.match(files["components/ov/scroll-story.tsx"], /ScrollTrigger/);
  });

  it("includes the 3D scene only when the plan asks for it", () => {
    const files = assembleSite(samples.northline);
    assert.match(files["components/ov/scene-orb.tsx"], /@react-three\/fiber/);
  });

  it("keeps an existing custom section mounted", () => {
    const page = injectCustomSections(`"use client";\n\nexport default function Page() {\n  return (\n    <SiteShell>\n      {/* custom-sections */}\n    </SiteShell>\n  );\n}`, [
      { id: "booking-bar", exportName: "BookingBar" },
    ]);
    assert.match(page, /components\/custom\/booking-bar/);
    assert.match(page, /<BookingBar \/>/);
  });
});

describe("registry files", () => {
  it("has source for every published section", () => {
    const dir = path.join(process.cwd(), "src/registry/components");
    for (const item of REGISTRY) {
      const source = fs.readFileSync(path.join(dir, item.file), "utf8");
      assert.match(source, new RegExp(`export function ${item.component}`));
      if (item.placement === "section" && item.motion.intensity > 1) {
        assert.match(source, /prefers-reduced-motion|usePrefersReducedMotion/);
      }
    }
  });
});

describe("planner json", () => {
  it("reads fenced JSON", () => {
    const parsed = extractJson('Sure\n```json\n{"version":1}\n```');
    assert.deepEqual(parsed, { version: 1 });
  });

  it("rejects a spec that names a missing section", () => {
    const result = validateSiteSpec({
      ...samples.ember,
      sections: samples.ember.sections.map((section, index) => index === 1 ? { item: "not-a-section", props: {} } : section),
    });
    assert.equal(result.ok, false);
  });
});

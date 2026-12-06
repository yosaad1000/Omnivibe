import { planSite } from "./plan";
import type { SiteSpec } from "./schema";

export const SAMPLE_PROMPTS = {
  ember: "Design an animated coffee cafe website for a small roaster called Ember & Oat. Warm, artisan, high motion, with a menu, a scroll story, and a big footer.",
  nia: "Design an animated portfolio for an independent designer called Nia Voss. Editorial, quiet, with a gallery and notes from clients.",
  northline: "Design an animated site for a motion studio called Northline. Dark, precise, with a 3D scene, services, and pricing.",
  orbit: "Design an educational animated site for a science classroom called Orbit Lab. Include an interactive quiz game students can play, a short lesson, and a clear call to start.",
} as const;

function sample(prompt: string): SiteSpec {
  return planSite(prompt).spec;
}

export const samples = {
  ember: sample(SAMPLE_PROMPTS.ember),
  nia: sample(SAMPLE_PROMPTS.nia),
  northline: sample(SAMPLE_PROMPTS.northline),
  orbit: sample(SAMPLE_PROMPTS.orbit),
};

export const sampleList = [
  { slug: "ember", title: "Ember & Oat", detail: "A coffee bar with a menu, a scroll story, and a warm copper theme.", spec: samples.ember },
  { slug: "nia", title: "Nia Voss", detail: "An editorial portfolio: type, a bento of work, and a gallery of studies.", spec: samples.nia },
  { slug: "northline", title: "Northline", detail: "A motion studio with a turning 3D solid, services, and pricing.", spec: samples.northline },
  { slug: "orbit", title: "Orbit Lab", detail: "A classroom page with a lesson and a quiz you can finish in one period.", spec: samples.orbit },
] as const;

export function previewSlice(spec: SiteSpec, items: string[]): SiteSpec {
  return {
    ...spec,
    global: { smoothScroll: "off", pageTransition: "none", cursor: "none", badge: false },
    sections: spec.sections.filter((section) => items.includes(section.item)),
    gaps: [],
  };
}

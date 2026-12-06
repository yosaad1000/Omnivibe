import { PROJECT_TEMPLATES } from "@/modules/home/constants";

import { planSite, type PlanSource } from "./plan";
import { planWithModel } from "./plan-model";
import type { SiteSpec } from "./schema";

export type ResolvedPlan = {
  spec: SiteSpec;
  source: PlanSource | "model";
  modelUsed: boolean;
};

export function isTemplatePrompt(prompt: string) {
  const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
  const needle = normalize(prompt);
  return PROJECT_TEMPLATES.some((template) => normalize(template.prompt) === needle);
}

export async function resolvePlan(prompt: string, previous: SiteSpec | null): Promise<ResolvedPlan> {
  const localFirst = previous ? planSite(prompt, previous) : null;
  if (localFirst?.source === "edit") {
    return { spec: localFirst.spec, source: "edit", modelUsed: false };
  }

  if (process.env.ANTHROPIC_API_KEY && !isTemplatePrompt(prompt)) {
    try {
      const modeled = await planWithModel(prompt, previous);
      if (modeled) return { spec: modeled, source: "model", modelUsed: true };
    } catch (error) {
      console.error("planner failed", error instanceof Error ? error.message : error);
    }
  }

  const local = localFirst ?? planSite(prompt, previous);
  return { spec: local.spec, source: local.source, modelUsed: false };
}

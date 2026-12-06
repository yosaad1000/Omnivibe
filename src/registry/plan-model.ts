import { catalogForPlanner } from "./catalog";
import type { SiteSpec } from "./schema";
import { THEME_NOTES, THEMES } from "./themes";
import { coerceRawSpec, validateSiteSpec } from "./validate";

const PLANNER_MODEL = process.env.PLANNER_MODEL || "claude-haiku-4-5";

export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced?.[1] ?? text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Planner did not return JSON");
  }
  return JSON.parse(body.slice(start, end + 1));
}

export function plannerSystemPrompt() {
  const themes = Object.entries(THEME_NOTES).map(([id, note]) => `${id}: ${note}`).join("\n");
  return `You plan animated marketing sites for Omnivibe. Return ONLY a JSON object, no markdown.
Pick sections from this catalog. Never invent an item id. Never include source code.
Themes (set theme to the id string only):
${themes}
Catalog:
${catalogForPlanner()}
Rules:
- version is 1
- 6 to 9 sections, always including nav-pill and footer-big-type
- at most one scene-orb
- write specific copy from the user's prompt, never lorem ipsum
- headline may contain a newline
- gallery tone values are hex colors
- quiz answer is the index of the correct choice
- gaps is [] unless the user needs something none of the sections can represent. Max 2 gaps, each {id, brief} with a kebab-case id
- global.smoothScroll is lenis or off, pageTransition is curtain or none, cursor is glow or none, badge is true
- industry is cafe, portfolio, studio, education, or generic
- motion is low, medium, or high`;
}

export async function planWithModel(prompt: string, previous: SiteSpec | null): Promise<SiteSpec | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  let errors = "";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const text = await completePlan(apiKey, prompt, previous, errors);
    try {
      const validated = validateSiteSpec(coerceRawSpec(extractJson(text)));
      if (validated.ok) return validated.spec;
      errors = validated.errors.join("\n");
    } catch (error) {
      errors = error instanceof Error ? error.message : "Invalid JSON";
    }
  }
  return null;
}

async function completePlan(apiKey: string, prompt: string, previous: SiteSpec | null, errors: string) {
  const previousBlock = previous
    ? `Current spec JSON, edit it and return the full spec:\n${JSON.stringify(previous)}`
    : "There is no current spec. Plan a new site.";
  const errorBlock = errors ? `The previous JSON failed validation:\n${errors}\nFix it.` : "";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: PLANNER_MODEL,
      max_tokens: 3500,
      temperature: 0.4,
      system: plannerSystemPrompt(),
      messages: [{
        role: "user",
        content: `${previousBlock}\n\nRequest:\n${prompt}\n\n${errorBlock}`.trim(),
      }],
    }),
  });
  const payload = await response.json() as {
    content?: { type: string; text?: string }[];
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(payload.error?.message || `Planner request failed (${response.status})`);
  }
  const text = payload.content?.filter((block) => block.type === "text").map((block) => block.text ?? "").join("\n");
  if (!text) throw new Error("Planner returned an empty response");
  return text;
}

export const PLANNER_THEME_IDS = Object.keys(THEMES);

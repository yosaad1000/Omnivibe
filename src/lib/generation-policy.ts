export const FREE_POINTS = 10;
export const PRO_POINTS = 100;
export const GENERATION_COST = 1;
export const USAGE_DURATION_SECONDS = 30 * 24 * 60 * 60;

export type GenerationOutcome = "saved" | "unchanged" | "failed";

export function shouldRefundGeneration(outcome: GenerationOutcome) {
  return outcome !== "saved";
}

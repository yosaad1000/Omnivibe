import { pickAgeCopy, themeFromInterests } from "../content/catalog";
import { getLesson } from "../content/lessons";
import type { AgeRange, CachedExplanation, CourseState, Interest } from "../types";

export const GENERATED_EXPLANATION_LABEL =
  "Generated on this device from reviewed lesson notes. Cached locally. Not a live AI model.";

function hashKey(parts: string[]): string {
  const input = parts.join("|");
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return `exp_${hash.toString(16)}`;
}

export function explanationCacheKey(input: {
  lessonId: string;
  question: string;
  ageRange: AgeRange;
  interests: Interest[];
}): string {
  return hashKey([
    input.lessonId,
    input.question.trim().toLowerCase(),
    input.ageRange,
    [...input.interests].sort().join(","),
  ]);
}

export function generateLocalExplanation(input: {
  lessonId: string;
  question: string;
  ageRange: AgeRange;
  interests: Interest[];
}): string {
  const lesson = getLesson(input.lessonId);
  const theme = themeFromInterests(input.interests);
  const reviewed = pickAgeCopy(input.ageRange, lesson.reviewedExplanation);
  const question = input.question.trim().toLowerCase();

  let lead = `Here is a local explanation for ${lesson.title}.`;
  if (question.includes("example")) {
    lead = `Here is an example tied to ${theme.subject}.`;
  } else if (question.includes("why") || question.includes("fail") || question.includes("wrong")) {
    lead = "If a check failed, compare your file with the lesson goal one item at a time.";
  } else if (question.includes("simple") || question.includes("easier")) {
    lead = "Here is a shorter version of the reviewed lesson.";
  }

  const hint = lesson.hints[0] ?? "Re-read the reviewed lesson, then try one change.";
  return [
    lead,
    reviewed,
    `Try this with ${theme.subject}: ${hint}`,
    "This text was assembled on your device from the reviewed lesson. It is labeled as generated and stored in the local cache.",
  ].join("\n\n");
}

export function getOrCreateExplanation(
  state: CourseState,
  lessonId: string,
  question: string,
): { state: CourseState; explanation: CachedExplanation; fromCache: boolean } {
  if (!state.profile) {
    throw new Error("A learner profile is required before generating an explanation.");
  }

  const key = explanationCacheKey({
    lessonId,
    question,
    ageRange: state.profile.ageRange,
    interests: state.profile.interests,
  });

  const cached = state.explanations[key];
  if (cached) {
    return { state, explanation: cached, fromCache: true };
  }

  const explanation: CachedExplanation = {
    key,
    lessonId,
    question,
    text: generateLocalExplanation({
      lessonId,
      question,
      ageRange: state.profile.ageRange,
      interests: state.profile.interests,
    }),
    label: GENERATED_EXPLANATION_LABEL,
    createdAt: Date.now(),
  };

  return {
    state: {
      ...state,
      explanations: {
        ...state.explanations,
        [key]: explanation,
      },
    },
    explanation,
    fromCache: false,
  };
}

import { CONCEPT_ORDER, PLACEMENT_QUESTIONS, themeFromInterests } from "../content/catalog";
import { LESSONS, getLesson } from "../content/lessons";
import type {
  ConceptId,
  LearnerProfile,
  PathStep,
  PlacementAnswer,
  PlacementResult,
} from "../types";
import { gradeQuiz } from "./grader";

export function scorePlacement(answers: PlacementAnswer[]): PlacementResult {
  const answerMap: Record<string, number> = {};
  for (const answer of answers) {
    answerMap[answer.questionId] = answer.choiceIndex;
  }

  const graded = gradeQuiz(PLACEMENT_QUESTIONS, answerMap);
  const conceptScores: Partial<Record<ConceptId, number>> = {};

  for (const question of PLACEMENT_QUESTIONS) {
    const correct = answerMap[question.id] === question.answerIndex ? 1 : 0;
    const previous = conceptScores[question.concept] ?? 0;
    conceptScores[question.concept] = previous + correct;
  }

  return {
    score: Math.round(graded.score * graded.results.length),
    total: PLACEMENT_QUESTIONS.length,
    conceptScores,
    answers,
  };
}

function knowsConcept(placement: PlacementResult, concept: ConceptId): boolean {
  return (placement.conceptScores[concept] ?? 0) > 0;
}

export function planPath(profile: LearnerProfile, placement: PlacementResult): PathStep[] {
  const theme = themeFromInterests(profile.interests);
  const steps: PathStep[] = [];
  const younger = profile.ageRange === "8-11";
  const strongStart = placement.score >= 5;
  const veryStrong = placement.score >= 6;

  for (const lesson of LESSONS) {
    const skipBasics =
      veryStrong &&
      (lesson.concept === "html-structure" || lesson.concept === "html-text") &&
      knowsConcept(placement, lesson.concept);

    const skipCssStyle =
      strongStart &&
      lesson.concept === "css-style" &&
      knowsConcept(placement, "css-style") &&
      knowsConcept(placement, "html-structure");

    if (skipBasics || skipCssStyle) {
      continue;
    }

    if (younger && lesson.concept === "css-layout") {
      steps.push({
        id: `${lesson.id}-practice`,
        lessonId: lesson.id,
        kind: "practice",
        reason: `Ages 8–11 get extra layout practice with ${theme.subject} examples before moving on.`,
      });
    }

    if (placement.score <= 2 && lesson.concept === "html-structure") {
      steps.push({
        id: `${lesson.id}-review`,
        lessonId: lesson.id,
        kind: "review",
        reason: "The placement quiz showed HTML structure needs a slower start.",
      });
    }

    steps.push({
      id: lesson.id,
      lessonId: lesson.id,
      kind: "lesson",
      reason: reasonForLesson(profile, placement, lesson.id),
    });
  }

  if (!steps.some((step) => step.lessonId === "ai-prompt-and-code")) {
    steps.push({
      id: "ai-prompt-and-code",
      lessonId: "ai-prompt-and-code",
      kind: "lesson",
      reason: "Every path ends with checking AI output and writing clearer prompts.",
    });
  }

  return steps;
}

function reasonForLesson(
  profile: LearnerProfile,
  placement: PlacementResult,
  lessonId: string,
): string {
  const lesson = getLesson(lessonId);
  const theme = themeFromInterests(profile.interests);
  const conceptIndex = CONCEPT_ORDER.indexOf(lesson.concept);

  if (placement.score <= 2) {
    return `Start with ${lesson.title} and use ${theme.subject} examples.`;
  }
  if (placement.score >= 5 && conceptIndex >= 3) {
    return `Placement answers were stronger, so this path spends more time on ${lesson.title}.`;
  }
  return `This step builds ${lesson.title} with ${theme.subject} examples.`;
}

import { LESSONS, getLesson } from "../content/lessons";
import type { ConceptId, CourseState, PathStep } from "../types";

function insertAfterCurrent(path: PathStep[], currentStepId: string | null, step: PathStep): PathStep[] {
  if (path.some((item) => item.id === step.id)) {
    return path;
  }
  const index = path.findIndex((item) => item.id === currentStepId);
  if (index === -1) {
    return [...path, step];
  }
  return [...path.slice(0, index + 1), step, ...path.slice(index + 1)];
}

function insertBeforeLesson(path: PathStep[], lessonId: string, step: PathStep): PathStep[] {
  if (path.some((item) => item.id === step.id)) {
    return path;
  }
  const index = path.findIndex((item) => item.lessonId === lessonId && item.kind === "lesson");
  if (index === -1) {
    return [step, ...path];
  }
  return [...path.slice(0, index), step, ...path.slice(index)];
}

export function adaptAfterQuiz(state: CourseState, lessonId: string, score: number): CourseState {
  const lesson = getLesson(lessonId);
  let path = state.path;

  let currentStepId = state.currentStepId;

  if (score < 0.6) {
    const reviewStep = {
      id: `${lessonId}-review-${state.lessons[lessonId]?.quizAttempts ?? 1}`,
      lessonId,
      kind: "review" as const,
      reason: `The quiz for ${lesson.title} was below 60%, so a reviewed recap comes next.`,
    };
    path = insertAfterCurrent(path, state.currentStepId, reviewStep);
    currentStepId = reviewStep.id;
  } else if (score < 0.8) {
    path = insertAfterCurrent(path, state.currentStepId, {
      id: `${lessonId}-practice`,
      lessonId,
      kind: "practice",
      reason: `The quiz for ${lesson.title} was mixed, so extra practice stays on this topic.`,
    });
  } else if (score >= 0.8) {
    path = path.filter(
      (step) =>
        !(
          step.lessonId === lessonId &&
          (step.kind === "practice" || step.kind === "review") &&
          step.id !== state.currentStepId
        ),
    );
  }

  const missedHtml =
    (lesson.concept === "css-style" || lesson.concept === "css-layout") &&
    score < 0.6 &&
    !state.path.some((step) => step.lessonId === "html-first-page" && step.kind === "lesson");

  if (missedHtml) {
    path = insertBeforeLesson(path, lessonId, {
      id: "html-first-page-return",
      lessonId: "html-first-page",
      kind: "review",
      reason: "CSS was hard after HTML was skipped, so the path brings HTML structure back.",
    });
  }

  return { ...state, path, currentStepId };
}

export function adaptAfterMistakes(state: CourseState, concept: ConceptId): CourseState {
  const misses = state.mistakes.filter((mistake) => mistake.concept === concept).length;
  if (misses < 3) {
    return state;
  }

  const lesson = LESSONS.find((item) => item.concept === concept);
  if (!lesson) {
    return state;
  }

  const path = insertAfterCurrent(state.path, state.currentStepId, {
    id: `${lesson.id}-mistake-practice`,
    lessonId: lesson.id,
    kind: "practice",
    reason: `Several mistakes clustered on ${lesson.title.toLowerCase()}, so the path adds practice.`,
  });

  return { ...state, path };
}

export function adaptAfterProgress(state: CourseState): CourseState {
  const completed = Object.values(state.lessons).filter((lesson) => lesson.completed);
  if (completed.length < 2) {
    return state;
  }

  const recent = completed.slice(-2);
  const strong = recent.every(
    (lesson) => (lesson.quizScore ?? 0) >= 0.8 && lesson.exerciseAttempts <= 1,
  );
  if (!strong) {
    return state;
  }

  const path = state.path.filter((step) => {
    if (step.kind === "lesson") return true;
    const progress = state.lessons[step.lessonId];
    return !(progress?.completed && step.kind === "practice");
  });

  return { ...state, path };
}

export function lessonReadyToComplete(state: CourseState, lessonId: string): boolean {
  const progress = state.lessons[lessonId];
  if (!progress) return false;
  return (
    progress.exercisePassed &&
    (progress.quizScore ?? 0) >= 0.6 &&
    progress.promptToCodePassed &&
    progress.codeToPromptPassed
  );
}

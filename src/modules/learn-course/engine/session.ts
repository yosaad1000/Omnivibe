import { themeFromInterests } from "../content/catalog";
import { getLesson } from "../content/lessons";
import type {
  CourseState,
  FileMap,
  LearnerProfile,
  LessonProgress,
  MistakeRecord,
  PlacementAnswer,
} from "../types";
import { adaptAfterMistakes, adaptAfterProgress, adaptAfterQuiz, lessonReadyToComplete } from "./adapter";
import { getOrCreateExplanation } from "./explanations";
import { gradePromptIdeas, gradeQuiz, missedConcepts, runFileChecks } from "./grader";
import { planPath, scorePlacement } from "./planner";
import { emptyCourseState } from "./storage";

function blankProgress(files: FileMap): LessonProgress {
  return {
    opened: false,
    files,
    exercisePassed: false,
    exerciseAttempts: 0,
    quizScore: null,
    quizAttempts: 0,
    promptToCodePassed: false,
    codeToPromptPassed: false,
    lastPromptToCode: "",
    lastCodeToPrompt: "",
    completed: false,
  };
}

function ensureLesson(state: CourseState, lessonId: string): LessonProgress {
  const existing = state.lessons[lessonId];
  if (existing) return existing;
  const theme = themeFromInterests(state.profile?.interests ?? []);
  return blankProgress(getLesson(lessonId).starterFiles(theme));
}

function withLesson(state: CourseState, lessonId: string, progress: LessonProgress): CourseState {
  return {
    ...state,
    lessons: {
      ...state.lessons,
      [lessonId]: progress,
    },
  };
}

function addMistakes(state: CourseState, records: MistakeRecord[]): CourseState {
  if (records.length === 0) return state;
  let next = { ...state, mistakes: [...state.mistakes, ...records] };
  for (const record of records) {
    next = adaptAfterMistakes(next, record.concept);
  }
  return next;
}

export function startCourse(profile: LearnerProfile, answers: PlacementAnswer[]): CourseState {
  const placement = scorePlacement(answers);
  const path = planPath(profile, placement);
  const theme = themeFromInterests(profile.interests);
  const lessons: CourseState["lessons"] = {};

  for (const step of path) {
    if (!lessons[step.lessonId]) {
      lessons[step.lessonId] = blankProgress(getLesson(step.lessonId).starterFiles(theme));
    }
  }

  return {
    ...emptyCourseState(),
    profile,
    placement,
    path,
    currentStepId: path[0]?.id ?? null,
    lessons,
  };
}

export function openStep(state: CourseState, stepId: string): CourseState {
  const step = state.path.find((item) => item.id === stepId);
  if (!step) return state;
  const progress = ensureLesson(state, step.lessonId);
  return withLesson(
    { ...state, currentStepId: stepId },
    step.lessonId,
    { ...progress, opened: true },
  );
}

export function updateLessonFiles(state: CourseState, lessonId: string, files: FileMap): CourseState {
  const progress = ensureLesson(state, lessonId);
  return withLesson(state, lessonId, { ...progress, files });
}

export function checkExercise(state: CourseState, lessonId: string) {
  const lesson = getLesson(lessonId);
  const progress = ensureLesson(state, lessonId);
  const report = runFileChecks(progress.files, lesson.exercise.checks);
  let next = withLesson(state, lessonId, {
    ...progress,
    exerciseAttempts: progress.exerciseAttempts + 1,
    exercisePassed: report.passed || progress.exercisePassed,
  });

  if (!report.passed) {
    next = addMistakes(next, [
      {
        concept: lesson.concept,
        source: "exercise",
        detail: report.results.filter((result) => !result.passed).map((result) => result.label).join("; "),
        at: Date.now(),
      },
    ]);
  }

  return { state: next, report };
}

export function submitQuiz(state: CourseState, lessonId: string, answers: Record<string, number>) {
  const lesson = getLesson(lessonId);
  const progress = ensureLesson(state, lessonId);
  const report = gradeQuiz(lesson.quiz, answers);
  let next = withLesson(state, lessonId, {
    ...progress,
    quizAttempts: progress.quizAttempts + 1,
    quizScore: report.score,
  });

  const missed = missedConcepts(lesson.quiz, answers);
  next = addMistakes(
    next,
    missed.map((concept) => ({
      concept,
      source: "quiz" as const,
      detail: `Missed a quiz item on ${concept}`,
      at: Date.now(),
    })),
  );
  next = adaptAfterQuiz(next, lessonId, report.score);
  return { state: next, report };
}

export function submitPromptToCode(state: CourseState, lessonId: string, prompt: string) {
  const lesson = getLesson(lessonId);
  const progress = ensureLesson(state, lessonId);
  const promptReport = gradePromptIdeas(prompt, lesson.promptToCode.requiredPromptIdeas);
  const fileReport = runFileChecks(progress.files, lesson.promptToCode.fileChecks);
  const passed = promptReport.passed && fileReport.passed;
  let next = withLesson(state, lessonId, {
    ...progress,
    lastPromptToCode: prompt,
    promptToCodePassed: passed || progress.promptToCodePassed,
  });

  if (!passed) {
    next = addMistakes(next, [
      {
        concept: lesson.concept,
        source: "prompt-to-code",
        detail: "Prompt-to-code exercise did not yet match the goal.",
        at: Date.now(),
      },
    ]);
  }

  return { state: next, promptReport, fileReport, passed };
}

export function submitCodeToPrompt(state: CourseState, lessonId: string, prompt: string) {
  const lesson = getLesson(lessonId);
  const progress = ensureLesson(state, lessonId);
  const report = gradePromptIdeas(prompt, lesson.codeToPrompt.requiredIdeas);
  let next = withLesson(state, lessonId, {
    ...progress,
    lastCodeToPrompt: prompt,
    codeToPromptPassed: report.passed || progress.codeToPromptPassed,
  });

  if (!report.passed) {
    next = addMistakes(next, [
      {
        concept: lesson.concept,
        source: "code-to-prompt",
        detail: "Code-to-prompt answer missed a required idea.",
        at: Date.now(),
      },
    ]);
  }

  return { state: next, report };
}

export function completeCurrentLesson(state: CourseState): CourseState {
  const step = state.path.find((item) => item.id === state.currentStepId);
  if (!step) return state;

  if (step.kind !== "lesson") {
    const lessonStep = state.path.find(
      (item) => item.lessonId === step.lessonId && item.kind === "lesson",
    );
    if (lessonStep && !state.lessons[step.lessonId]?.completed) {
      return { ...state, currentStepId: lessonStep.id };
    }
    const currentIndex = state.path.findIndex((item) => item.id === step.id);
    const following = state.path[currentIndex + 1];
    return { ...state, currentStepId: following?.id ?? step.id };
  }

  if (!lessonReadyToComplete(state, step.lessonId)) {
    return state;
  }

  const progress = ensureLesson(state, step.lessonId);
  let next = withLesson(state, step.lessonId, { ...progress, completed: true });
  next = adaptAfterProgress(next);

  const remaining = next.path.filter((item) => {
    if (item.kind === "lesson") {
      return !next.lessons[item.lessonId]?.completed;
    }
    return item.id !== step.id;
  });

  const currentIndex = next.path.findIndex((item) => item.id === step.id);
  const following = next.path.slice(currentIndex + 1).find((item) => {
    if (item.kind === "lesson") return !next.lessons[item.lessonId]?.completed;
    return true;
  });

  const allLessonsDone = next.path
    .filter((item) => item.kind === "lesson")
    .every((item) => next.lessons[item.lessonId]?.completed);

  return {
    ...next,
    currentStepId: following?.id ?? remaining[0]?.id ?? step.id,
    completedAt: allLessonsDone ? Date.now() : next.completedAt,
  };
}

export function explainLesson(state: CourseState, lessonId: string, question: string) {
  return getOrCreateExplanation(state, lessonId, question);
}

export function currentLessonId(state: CourseState): string | null {
  return state.path.find((step) => step.id === state.currentStepId)?.lessonId ?? null;
}

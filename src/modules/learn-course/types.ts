export const AGE_RANGES = ["8-11", "12-14", "15-17", "18+"] as const;
export type AgeRange = (typeof AGE_RANGES)[number];

export const INTERESTS = [
  "games",
  "art",
  "music",
  "sports",
  "animals",
  "science",
  "stories",
] as const;
export type Interest = (typeof INTERESTS)[number];

export type ConceptId =
  | "html-structure"
  | "html-text"
  | "html-media"
  | "css-style"
  | "css-layout"
  | "javascript-events"
  | "project-combine"
  | "ai-collaboration";

export type FileMap = Record<string, string>;

export type FileCheck = {
  id: string;
  label: string;
  file: string;
  includes?: string[];
  matches?: string;
  notIncludes?: string[];
};

export type QuizQuestion = {
  id: string;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  concept: ConceptId;
};

export type PromptExercise = {
  goal: string;
  samplePrompt: string;
  requiredPromptIdeas: string[];
  fileChecks: FileCheck[];
};

export type CodeToPromptExercise = {
  code: string;
  language: string;
  goal: string;
  requiredIdeas: string[];
  samplePrompt: string;
};

export type LessonCopy = {
  young: string;
  teen: string;
  older: string;
};

export type Lesson = {
  id: string;
  title: string;
  concept: ConceptId;
  estimatedMinutes: number;
  summary: LessonCopy;
  reviewedExplanation: LessonCopy;
  starterFiles: (theme: ThemePack) => FileMap;
  exercise: {
    title: string;
    instructions: LessonCopy;
    checks: FileCheck[];
  };
  quiz: QuizQuestion[];
  promptToCode: PromptExercise;
  codeToPrompt: CodeToPromptExercise;
  hints: string[];
  reviewNotes: string;
};

export type ThemePack = {
  interest: Interest;
  subject: string;
  title: string;
  accent: string;
  creature: string;
};

export type LearnerProfile = {
  ageRange: AgeRange;
  interests: Interest[];
};

export type PlacementAnswer = {
  questionId: string;
  choiceIndex: number;
};

export type PlacementResult = {
  score: number;
  total: number;
  conceptScores: Partial<Record<ConceptId, number>>;
  answers: PlacementAnswer[];
};

export type PathStepKind = "lesson" | "review" | "practice";

export type PathStep = {
  id: string;
  lessonId: string;
  kind: PathStepKind;
  reason: string;
};

export type LessonProgress = {
  opened: boolean;
  files: FileMap;
  exercisePassed: boolean;
  exerciseAttempts: number;
  quizScore: number | null;
  quizAttempts: number;
  promptToCodePassed: boolean;
  codeToPromptPassed: boolean;
  lastPromptToCode: string;
  lastCodeToPrompt: string;
  completed: boolean;
};

export type MistakeRecord = {
  concept: ConceptId;
  source: "exercise" | "quiz" | "prompt-to-code" | "code-to-prompt";
  detail: string;
  at: number;
};

export type CachedExplanation = {
  key: string;
  lessonId: string;
  question: string;
  text: string;
  label: string;
  createdAt: number;
};

export type CourseState = {
  version: 1;
  profile: LearnerProfile | null;
  placement: PlacementResult | null;
  path: PathStep[];
  currentStepId: string | null;
  lessons: Record<string, LessonProgress>;
  mistakes: MistakeRecord[];
  explanations: Record<string, CachedExplanation>;
  completedAt: number | null;
};

export type CheckResult = {
  id: string;
  label: string;
  passed: boolean;
};

export type GradeReport = {
  passed: boolean;
  score: number;
  results: CheckResult[];
};

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

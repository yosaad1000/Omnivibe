export { LearnCourseApp } from "./ui/learn-course-app";
export { LESSONS, getLesson } from "./content/lessons";
export { PLACEMENT_QUESTIONS, AGE_RANGE_LABELS, INTEREST_LABELS } from "./content/catalog";
export { planPath, scorePlacement } from "./engine/planner";
export {
  startCourse,
  openStep,
  updateLessonFiles,
  checkExercise,
  submitQuiz,
  submitPromptToCode,
  submitCodeToPrompt,
  completeCurrentLesson,
  explainLesson,
  currentLessonId,
} from "./engine/session";
export {
  COURSE_STORAGE_KEY,
  loadCourseState,
  saveCourseState,
  clearCourseState,
  emptyCourseState,
} from "./engine/storage";
export { buildPreviewDocument } from "./engine/preview";
export { GENERATED_EXPLANATION_LABEL } from "./engine/explanations";
export { toWorkspaceSnapshot, applyWorkspaceFiles } from "./workspace-bridge";
export type { LearnWorkspaceSnapshot } from "./workspace-bridge";
export type {
  AgeRange,
  Interest,
  CourseState,
  LearnerProfile,
  Lesson,
  PathStep,
  FileMap,
} from "./types";

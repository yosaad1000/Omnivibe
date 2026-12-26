import type { CourseState, StorageLike } from "../types";

export const COURSE_STORAGE_KEY = "omnivibe.learn-course.v1";

export function emptyCourseState(): CourseState {
  return {
    version: 1,
    profile: null,
    placement: null,
    path: [],
    currentStepId: null,
    lessons: {},
    mistakes: [],
    explanations: {},
    completedAt: null,
  };
}

export function loadCourseState(storage: StorageLike | null | undefined): CourseState {
  if (!storage) return emptyCourseState();
  try {
    const raw = storage.getItem(COURSE_STORAGE_KEY);
    if (!raw) return emptyCourseState();
    const parsed = JSON.parse(raw) as CourseState;
    if (parsed?.version !== 1) return emptyCourseState();
    return {
      ...emptyCourseState(),
      ...parsed,
      lessons: parsed.lessons ?? {},
      mistakes: parsed.mistakes ?? [],
      explanations: parsed.explanations ?? {},
      path: parsed.path ?? [],
    };
  } catch {
    return emptyCourseState();
  }
}

export function saveCourseState(storage: StorageLike | null | undefined, state: CourseState): void {
  if (!storage) return;
  storage.setItem(COURSE_STORAGE_KEY, JSON.stringify(state));
}

export function clearCourseState(storage: StorageLike | null | undefined): void {
  if (!storage) return;
  storage.removeItem(COURSE_STORAGE_KEY);
}

export function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

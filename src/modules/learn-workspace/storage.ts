import type { WorkspaceFiles } from "@/modules/workspace/types";
import { STARTER_LESSONS } from "./starter-lessons";

export const LEARN_WORKSPACE_STORAGE_KEY = "omnivibe.learn-workspace.v1";

export interface LearnWorkspaceState {
  activeLessonId: string;
  completedLessonIds: string[];
  lessonFiles: Record<string, WorkspaceFiles>;
}

export function createDefaultLearnWorkspaceState(): LearnWorkspaceState {
  const lessonFiles: Record<string, WorkspaceFiles> = {};
  for (const lesson of STARTER_LESSONS) {
    lessonFiles[lesson.id] = { ...lesson.files };
  }
  return {
    activeLessonId: STARTER_LESSONS[0].id,
    completedLessonIds: [],
    lessonFiles,
  };
}

export function loadLearnWorkspaceState(storage: Pick<Storage, "getItem">): LearnWorkspaceState {
  const fallback = createDefaultLearnWorkspaceState();
  try {
    const raw = storage.getItem(LEARN_WORKSPACE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LearnWorkspaceState>;
    const mergedFiles: Record<string, WorkspaceFiles> = { ...fallback.lessonFiles };

    if (parsed.lessonFiles && typeof parsed.lessonFiles === "object") {
      for (const [lessonId, fileMap] of Object.entries(parsed.lessonFiles)) {
        if (fileMap && typeof fileMap === "object" && !Array.isArray(fileMap)) {
          const clean: WorkspaceFiles = {};
          for (const [k, v] of Object.entries(fileMap as Record<string, unknown>)) {
            if (typeof v === "string") clean[k] = v;
          }
          if (Object.keys(clean).length > 0) {
            mergedFiles[lessonId] = clean;
          }
        }
      }
    }

    const validActive =
      typeof parsed.activeLessonId === "string" && mergedFiles[parsed.activeLessonId]
        ? parsed.activeLessonId
        : fallback.activeLessonId;

    const completed = Array.isArray(parsed.completedLessonIds)
      ? parsed.completedLessonIds.filter((id): id is string => typeof id === "string")
      : [];

    return {
      activeLessonId: validActive,
      completedLessonIds: Array.from(new Set(completed)),
      lessonFiles: mergedFiles,
    };
  } catch {
    return fallback;
  }
}

export function saveLearnWorkspaceState(
  storage: Pick<Storage, "setItem">,
  state: LearnWorkspaceState,
): void {
  try {
    storage.setItem(LEARN_WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-browsing errors cleanly.
  }
}

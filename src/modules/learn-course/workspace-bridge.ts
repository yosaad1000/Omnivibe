import { getLesson } from "./content/lessons";
import { currentLessonId } from "./engine/session";
import type { CourseState, FileMap } from "./types";

export type LearnWorkspaceSnapshot = {
  lessonId: string;
  title: string;
  files: FileMap;
  activeFile: string;
  previewFile: "index.html";
};

export function toWorkspaceSnapshot(state: CourseState): LearnWorkspaceSnapshot | null {
  const lessonId = currentLessonId(state);
  if (!lessonId) return null;
  const lesson = getLesson(lessonId);
  const files = state.lessons[lessonId]?.files ?? {};
  const activeFile = Object.keys(files)[0] ?? "index.html";
  return {
    lessonId,
    title: lesson.title,
    files,
    activeFile,
    previewFile: "index.html",
  };
}

export function applyWorkspaceFiles(
  state: CourseState,
  files: FileMap,
): CourseState {
  const lessonId = currentLessonId(state);
  if (!lessonId) return state;
  const progress = state.lessons[lessonId];
  if (!progress) return state;
  return {
    ...state,
    lessons: {
      ...state.lessons,
      [lessonId]: {
        ...progress,
        files: { ...progress.files, ...files },
      },
    },
  };
}

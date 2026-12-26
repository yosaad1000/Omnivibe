export type WorkspaceFiles = Record<string, string>;

export type WorkspaceMode = "builder" | "learn";

export type TerminalEntryKind = "command" | "stdout" | "stderr" | "info" | "error";

export interface TerminalEntry {
  id: string;
  kind: TerminalEntryKind;
  text: string;
  timestamp: string;
}

/**
 * Matches the shape exported by Popya's PR #14 (`src/modules/learn-course/workspace-bridge.ts`)
 * so both modules can be connected directly once merged without copying lesson data.
 */
export interface ExternalLearnSnapshot {
  lessonId: string;
  title: string;
  files: WorkspaceFiles;
  activeFile: string;
  previewFile: string;
}

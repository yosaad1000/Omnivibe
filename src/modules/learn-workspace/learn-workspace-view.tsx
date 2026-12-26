"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  CircleIcon,
  LightbulbIcon,
  MessageSquareQuoteIcon,
  RotateCcwIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { IdeWorkspace } from "@/modules/workspace/ide-workspace";
import type { ExternalLearnSnapshot, WorkspaceFiles } from "@/modules/workspace/types";

import { STARTER_LESSONS, getStarterLesson } from "./starter-lessons";
import {
  createDefaultLearnWorkspaceState,
  loadLearnWorkspaceState,
  saveLearnWorkspaceState,
  type LearnWorkspaceState,
} from "./storage";

interface LearnWorkspaceViewProps {
  /**
   * Optional snapshot passed from Popya's adaptive course module (PR #14 / OV-015).
   * Matches `LearnWorkspaceSnapshot` from `src/modules/learn-course/workspace-bridge.ts`.
   */
  externalSnapshot?: ExternalLearnSnapshot | null;
  onExternalFilesChange?: (files: WorkspaceFiles) => void;
}

export function LearnWorkspaceView({
  externalSnapshot,
  onExternalFilesChange,
}: LearnWorkspaceViewProps) {
  const [state, setState] = useState<LearnWorkspaceState>(() =>
    createDefaultLearnWorkspaceState(),
  );
  const [hydrated, setHydrated] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadLearnWorkspaceState(window.localStorage);
    setState(loaded);
    setHydrated(true);
  }, []);

  const persist = useCallback((next: LearnWorkspaceState) => {
    setState(next);
    saveLearnWorkspaceState(window.localStorage, next);
    setLastSavedAt(
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    );
  }, []);

  const activeLesson = getStarterLesson(state.activeLessonId);
  const activeLessonIndex = STARTER_LESSONS.findIndex((l) => l.id === activeLesson.id);
  const isCompleted = state.completedLessonIds.includes(activeLesson.id);

  const currentFiles = externalSnapshot
    ? externalSnapshot.files
    : state.lessonFiles[activeLesson.id] ?? activeLesson.files;

  const handleFilesChange = useCallback(
    (nextFiles: WorkspaceFiles) => {
      if (externalSnapshot) {
        onExternalFilesChange?.(nextFiles);
        return;
      }
      setState((prev) => {
        const next: LearnWorkspaceState = {
          ...prev,
          lessonFiles: {
            ...prev.lessonFiles,
            [activeLesson.id]: nextFiles,
          },
        };
        saveLearnWorkspaceState(window.localStorage, next);
        return next;
      });
    },
    [activeLesson.id, externalSnapshot, onExternalFilesChange],
  );

  const handleSaveFiles = useCallback(
    async ({ files }: { files: WorkspaceFiles }) => {
      if (externalSnapshot) {
        onExternalFilesChange?.(files);
        return;
      }
      const next: LearnWorkspaceState = {
        ...state,
        lessonFiles: {
          ...state.lessonFiles,
          [activeLesson.id]: files,
        },
      };
      persist(next);
    },
    [activeLesson.id, externalSnapshot, onExternalFilesChange, persist, state],
  );

  const handleSelectLesson = (lessonId: string) => {
    persist({
      ...state,
      activeLessonId: lessonId,
    });
  };

  const handleToggleComplete = () => {
    const exists = state.completedLessonIds.includes(activeLesson.id);
    const completedLessonIds = exists
      ? state.completedLessonIds.filter((id) => id !== activeLesson.id)
      : [...state.completedLessonIds, activeLesson.id];
    persist({ ...state, completedLessonIds });
  };

  const handleResetLesson = () => {
    persist({
      ...state,
      lessonFiles: {
        ...state.lessonFiles,
        [activeLesson.id]: { ...activeLesson.files },
      },
    });
  };

  const prevLesson = activeLessonIndex > 0 ? STARTER_LESSONS[activeLessonIndex - 1] : null;
  const nextLesson =
    activeLessonIndex < STARTER_LESSONS.length - 1
      ? STARTER_LESSONS[activeLessonIndex + 1]
      : null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      {/* Top Bar */}
      <header className="flex items-center justify-between border-b bg-sidebar px-3 py-2 gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <Image src="/logo.svg" alt="Omnivibe" width={20} height={20} />
            <span className="font-semibold text-sm">Omnivibe</span>
          </Link>
          <span className="text-muted-foreground">/</span>
          <div className="flex items-center gap-1.5 min-w-0">
            <BookOpenIcon className="size-4 text-primary shrink-0" />
            <span className="text-sm font-medium truncate">
              {externalSnapshot ? externalSnapshot.title : "Learn Workspace"}
            </span>
          </div>
          <Badge variant="secondary" className="hidden sm:inline-flex text-[10px]">
            Local progress · Sandboxed
          </Badge>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline text-xs text-muted-foreground">
            {state.completedLessonIds.length}/{STARTER_LESSONS.length} done
          </span>
          <Button asChild size="sm" variant="outline" className="h-7 text-xs">
            <Link href="/">AI Website Builder</Link>
          </Button>
        </div>
      </header>

      {/* Main Resizable Split: Lesson Guide | VS Code-style IDE + Terminal + Preview */}
      <div className="flex-1 min-h-0">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          <ResizablePanel
            defaultSize={24}
            minSize={18}
            maxSize={38}
            className="flex flex-col min-h-0 border-r bg-background"
          >
            {/* Lesson Switcher */}
            <div className="border-b p-2 space-y-1 shrink-0 bg-sidebar/50">
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Starter Lessons
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-1.5 text-[11px]"
                  onClick={handleResetLesson}
                  title="Reset current lesson files"
                >
                  <RotateCcwIcon className="size-3 mr-1" />
                  Reset
                </Button>
              </div>
              <div className="space-y-1">
                {STARTER_LESSONS.map((lesson) => {
                  const selected = lesson.id === activeLesson.id;
                  const done = state.completedLessonIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => handleSelectLesson(lesson.id)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                        selected
                          ? "bg-primary/15 text-foreground font-medium"
                          : "text-muted-foreground hover:bg-muted",
                      )}
                    >
                      {done ? (
                        <CheckCircle2Icon className="size-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <CircleIcon className="size-3.5 shrink-0 opacity-60" />
                      )}
                      <span className="truncate flex-1">
                        {lesson.order}. {lesson.title}
                      </span>
                      <span className="text-[10px] opacity-70 shrink-0">{lesson.topic}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Lesson Content */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4 text-sm">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px]">
                    {activeLesson.topic}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{activeLesson.duration}</span>
                </div>
                <h1 className="text-base font-semibold leading-snug">{activeLesson.title}</h1>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {activeLesson.summary}
                </p>
              </div>

              <section className="space-y-1.5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  How it works
                </h2>
                <ul className="space-y-1.5 text-xs leading-relaxed text-foreground/90 list-disc pl-4">
                  {activeLesson.explanation.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </section>

              <section className="space-y-1.5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Try it
                </h2>
                <ol className="space-y-1.5 text-xs leading-relaxed text-foreground/90 list-decimal pl-4">
                  {activeLesson.tasks.map((task, i) => (
                    <li key={i}>{task}</li>
                  ))}
                </ol>
              </section>

              <section className="rounded-lg border bg-amber-500/10 border-amber-500/30 p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <LightbulbIcon className="size-3.5 shrink-0" />
                  <span>What to prompt</span>
                </div>
                <p className="text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                  {activeLesson.promptTip}
                </p>
              </section>

              <section className="rounded-lg border bg-muted/40 p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <MessageSquareQuoteIcon className="size-3.5 shrink-0 text-primary" />
                  <span>Code → Prompt check</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {activeLesson.codeToPromptExercise}
                </p>
              </section>

              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Progress and file edits stay in this browser (`localStorage`). No personal data is collected.
              </p>
            </div>

            {/* Footer Controls */}
            <div className="border-t p-2.5 flex items-center justify-between gap-2 bg-sidebar/50 shrink-0">
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={!prevLesson}
                onClick={() => prevLesson && handleSelectLesson(prevLesson.id)}
              >
                <ArrowLeftIcon className="size-3.5 mr-1" />
                Prev
              </Button>
              <Button
                size="sm"
                variant={isCompleted ? "secondary" : "default"}
                className="h-7 px-2.5 text-xs"
                onClick={handleToggleComplete}
              >
                <CheckCircle2Icon className="size-3.5 mr-1" />
                {isCompleted ? "Completed" : "Mark done"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={!nextLesson}
                onClick={() => nextLesson && handleSelectLesson(nextLesson.id)}
              >
                Next
                <ArrowRightIcon className="size-3.5 ml-1" />
              </Button>
            </div>
          </ResizablePanel>

          <ResizableHandle className="hover:bg-primary transition-colors" />

          <ResizablePanel defaultSize={76} minSize={50} className="min-h-0">
            <IdeWorkspace
              key={hydrated ? `ready-${externalSnapshot?.lessonId ?? activeLesson.id}` : "ssr"}
              workspaceKey={externalSnapshot?.lessonId ?? activeLesson.id}
              mode="learn"
              files={currentFiles}
              initialActiveFile={externalSnapshot?.activeFile ?? activeLesson.initialActiveFile}
              onFilesChange={handleFilesChange}
              onSaveFiles={handleSaveFiles}
              onResetWorkspace={handleResetLesson}
              showLivePreview
              saveLabel={lastSavedAt ? `Saved ${lastSavedAt}` : "Auto-saved locally"}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}

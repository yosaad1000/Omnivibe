"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CopyCheckIcon,
  CopyIcon,
  FileCode2Icon,
  FileIcon,
  FilePlus2Icon,
  FolderIcon,
  FolderOpenIcon,
  Loader2Icon,
  PencilIcon,
  PlayIcon,
  RefreshCcwIcon,
  SaveIcon,
  TerminalIcon,
  Trash2Icon,
  XIcon,
  EyeIcon,
} from "lucide-react";

import { cn, convertFilesToTreeItems } from "@/lib/utils";
import { type TreeItem } from "@/types";
import { Hint } from "@/components/hint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

import { CodeEditorPane } from "./code-editor-pane";
import {
  buildSrcDocPreview,
  createFileInMap,
  deleteFileInMap,
  executeWorkspaceCommand,
  hasHtmlPreview,
  renameFileInMap,
} from "./file-ops";
import { runJavaScriptInSandbox } from "./sandbox-runner";
import type { TerminalEntry, WorkspaceFiles, WorkspaceMode } from "./types";

interface IdeWorkspaceProps {
  /** Key identifying the loaded workspace (e.g. fragmentId or lessonId). Resets tabs cleanly on change. */
  workspaceKey: string;
  mode: WorkspaceMode;
  files: WorkspaceFiles;
  /** Called whenever files are created, edited, renamed, or deleted. */
  onFilesChange?: (nextFiles: WorkspaceFiles) => void;
  /** Called when the user saves (Save button, Ctrl/Cmd+S, terminal `save`, or file create/rename/delete). */
  onSaveFiles?: (payload: {
    files: WorkspaceFiles;
    changedFiles: WorkspaceFiles;
    deletedPaths: string[];
  }) => Promise<void> | void;
  /** Optional reset callback (used in learning workspace). */
  onResetWorkspace?: () => void;
  /** Whether to show the built-in sandboxed HTML/CSS/JS live preview panel alongside the editor. */
  showLivePreview?: boolean;
  /** Optional initial active file path. */
  initialActiveFile?: string;
  /** Optional status label shown in the top bar. */
  saveLabel?: string;
  /** Whether a save operation is currently in progress. */
  isSaving?: boolean;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function makeEntry(kind: TerminalEntry["kind"], text: string): TerminalEntry {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    kind,
    text,
    timestamp: nowTimeLabel(),
  };
}

function getFileIconColor(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "html":
    case "htm":
      return "text-orange-500";
    case "css":
      return "text-sky-500";
    case "js":
    case "mjs":
    case "cjs":
    case "jsx":
      return "text-amber-500";
    case "ts":
    case "tsx":
      return "text-blue-500";
    case "json":
      return "text-emerald-500";
    default:
      return "text-muted-foreground";
  }
}

export function IdeWorkspace({
  workspaceKey,
  mode,
  files: externalFiles,
  onFilesChange,
  onSaveFiles,
  onResetWorkspace,
  showLivePreview = false,
  initialActiveFile,
  saveLabel,
  isSaving = false,
}: IdeWorkspaceProps) {
  const [files, setFiles] = useState<WorkspaceFiles>(externalFiles);
  const [openTabs, setOpenTabs] = useState<string[]>(() => {
    const keys = Object.keys(externalFiles).sort();
    const first =
      (initialActiveFile && externalFiles[initialActiveFile] !== undefined && initialActiveFile) ||
      (externalFiles["index.html"] !== undefined ? "index.html" : undefined) ||
      (externalFiles["app/page.tsx"] !== undefined ? "app/page.tsx" : undefined) ||
      keys[0];
    return first ? [first] : [];
  });
  const [activeFile, setActiveFile] = useState<string | null>(() => openTabs[0] ?? null);
  const [dirtyPaths, setDirtyPaths] = useState<Set<string>>(() => new Set());
  const [deletedSinceSave, setDeletedSinceSave] = useState<Set<string>>(() => new Set());
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(() => new Set());
  const [copied, setCopied] = useState(false);

  // Inline Explorer actions (create / rename / delete confirmation)
  const [explorerAction, setExplorerAction] = useState<
    | { type: "create"; value: string; error: string | null }
    | { type: "rename"; target: string; value: string; error: string | null }
    | { type: "delete"; target: string }
    | null
  >(null);

  // Bottom terminal state
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(showLivePreview);
  const [previewKey, setPreviewKey] = useState(0);
  const [previewToken] = useState(() => `pv_${Math.random().toString(36).slice(2)}`);
  const [isRunningCode, setIsRunningCode] = useState(false);
  const [commandInput, setCommandInput] = useState("");
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [entries, setEntries] = useState<TerminalEntry[]>(() => [
    makeEntry(
      "info",
      mode === "learn"
        ? `Omnivibe Learn Sandbox Terminal ready. Type "help" for commands or click Run.`
        : `Omnivibe Workspace Terminal ready. Edits save to your project DB & live sandbox. Type "help" for commands.`,
    ),
  ]);

  const terminalEndRef = useRef<HTMLDivElement>(null);
  const loadedKeyRef = useRef<string>(workspaceKey);

  // Re-initialize workspace when switching projects/fragments or lessons.
  useEffect(() => {
    if (loadedKeyRef.current === workspaceKey) {
      return;
    }
    loadedKeyRef.current = workspaceKey;
    const keys = Object.keys(externalFiles).sort();
    const first =
      (initialActiveFile && externalFiles[initialActiveFile] !== undefined && initialActiveFile) ||
      (externalFiles["index.html"] !== undefined ? "index.html" : undefined) ||
      (externalFiles["app/page.tsx"] !== undefined ? "app/page.tsx" : undefined) ||
      keys[0] ||
      null;

    setFiles(externalFiles);
    setOpenTabs(first ? [first] : []);
    setActiveFile(first);
    setDirtyPaths(new Set());
    setDeletedSinceSave(new Set());
    setExplorerAction(null);
    setPreviewKey((k) => k + 1);
  }, [workspaceKey, externalFiles, initialActiveFile]);

  // Listen to sandboxed preview console messages.
  useEffect(() => {
    if (!showLivePreview) return;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        source?: string;
        token?: string;
        level?: string;
        text?: string;
      } | null;
      if (!data || data.source !== "omnivibe-sandbox" || data.token !== previewToken) {
        return;
      }
      const kind: TerminalEntry["kind"] =
        data.level === "error"
          ? "error"
          : data.level === "warn"
            ? "stderr"
            : "stdout";
      setEntries((prev) => [...prev.slice(-199), makeEntry(kind, String(data.text ?? ""))]);
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [showLivePreview, previewToken]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries.length]);

  const appendEntries = useCallback(
    (items: Array<{ kind: TerminalEntry["kind"]; text: string }>) => {
      if (items.length === 0) return;
      setEntries((prev) => [
        ...prev.slice(-199),
        ...items.map((item) => makeEntry(item.kind, item.text)),
      ]);
    },
    [],
  );

  const persistFiles = useCallback(
    async (
      nextFiles: WorkspaceFiles,
      changedPaths: string[],
      deletedPaths: string[],
    ) => {
      if (!onSaveFiles) return;
      const changedFiles: WorkspaceFiles = {};
      for (const p of changedPaths) {
        if (Object.prototype.hasOwnProperty.call(nextFiles, p)) {
          changedFiles[p] = nextFiles[p];
        }
      }
      await onSaveFiles({
        files: nextFiles,
        changedFiles,
        deletedPaths,
      });
    },
    [onSaveFiles],
  );

  const handleSave = useCallback(async () => {
    const changed = Array.from(dirtyPaths);
    const deleted = Array.from(deletedSinceSave);
    if (changed.length === 0 && deleted.length === 0 && !onSaveFiles) {
      return;
    }
    try {
      await persistFiles(files, changed, deleted);
      setDirtyPaths(new Set());
      setDeletedSinceSave(new Set());
      appendEntries([
        {
          kind: "info",
          text:
            mode === "learn"
              ? "Saved changes in browser storage."
              : "Saved project files to database.",
        },
      ]);
    } catch (error) {
      appendEntries([
        {
          kind: "error",
          text:
            error instanceof Error
              ? `Save failed: ${error.message}`
              : "Failed to save workspace files.",
        },
      ]);
    }
  }, [appendEntries, deletedSinceSave, dirtyPaths, files, mode, onSaveFiles, persistFiles]);

  const openFile = useCallback((filePath: string) => {
    setActiveFile(filePath);
    setOpenTabs((prev) => (prev.includes(filePath) ? prev : [...prev, filePath]));
  }, []);

  const closeTab = useCallback(
    (filePath: string) => {
      setOpenTabs((prev) => {
        const nextTabs = prev.filter((t) => t !== filePath);
        if (activeFile === filePath) {
          setActiveFile(nextTabs[nextTabs.length - 1] ?? null);
        }
        return nextTabs;
      });
    },
    [activeFile],
  );

  const handleFileEdit = useCallback(
    (filePath: string, nextValue: string) => {
      setFiles((prev) => {
        const next = { ...prev, [filePath]: nextValue };
        onFilesChange?.(next);
        return next;
      });
      setDirtyPaths((prev) => {
        const next = new Set(prev);
        next.add(filePath);
        return next;
      });
    },
    [onFilesChange],
  );

  const handleRunJs = useCallback(
    async (filePath: string, code: string) => {
      setTerminalOpen(true);
      setIsRunningCode(true);
      try {
        const result = await runJavaScriptInSandbox(code);
        if (result.outputs.length === 0) {
          appendEntries([
            { kind: "info", text: `Finished ${filePath} (no console output).` },
          ]);
        } else {
          appendEntries(
            result.outputs.map((out) => ({
              kind:
                out.level === "error"
                  ? "error"
                  : out.level === "warn"
                    ? "stderr"
                    : "stdout",
              text: out.text,
            })),
          );
        }
      } finally {
        setIsRunningCode(false);
      }
    },
    [appendEntries],
  );

  const handleRunActive = useCallback(() => {
    setTerminalOpen(true);
    if (showLivePreview && hasHtmlPreview(files)) {
      setPreviewOpen(true);
      setPreviewKey((k) => k + 1);
      appendEntries([{ kind: "info", text: "Reloaded sandboxed live preview." }]);
      if (activeFile && /\.(?:js|mjs|cjs)$/i.test(activeFile)) {
        return;
      }
      return;
    }

    const targetJs =
      (activeFile && /\.(?:js|mjs|cjs)$/i.test(activeFile) && activeFile) ||
      (files["script.js"] !== undefined ? "script.js" : null);

    if (targetJs) {
      void handleRunJs(targetJs, files[targetJs]);
    } else if (hasHtmlPreview(files)) {
      setPreviewOpen(true);
      setPreviewKey((k) => k + 1);
      appendEntries([{ kind: "info", text: "Reloaded sandboxed live preview." }]);
    } else {
      appendEntries([
        {
          kind: "info",
          text: "No standalone HTML or JS file selected. In the website builder, click Save to sync edits to the E2B Next.js preview.",
        },
      ]);
    }
  }, [activeFile, appendEntries, files, handleRunJs, showLivePreview]);

  const handleCreateConfirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!explorerAction || explorerAction.type !== "create") return;

    const result = createFileInMap(files, explorerAction.value, "");
    if (!result.ok) {
      setExplorerAction({ ...explorerAction, error: result.error });
      return;
    }

    setFiles(result.files);
    onFilesChange?.(result.files);
    openFile(result.path);
    setExplorerAction(null);
    appendEntries([{ kind: "info", text: `Created ${result.path}` }]);

    try {
      await persistFiles(result.files, [result.path], []);
    } catch {
      setDirtyPaths((prev) => new Set(prev).add(result.path));
    }
  };

  const handleRenameConfirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!explorerAction || explorerAction.type !== "rename") return;

    const result = renameFileInMap(files, explorerAction.target, explorerAction.value);
    if (!result.ok) {
      setExplorerAction({ ...explorerAction, error: result.error });
      return;
    }

    setFiles(result.files);
    onFilesChange?.(result.files);

    const renameMap = new Map(result.renamedPaths.map((r) => [r.from, r.to]));
    setOpenTabs((prev) => prev.map((t) => renameMap.get(t) ?? t));
    if (activeFile && renameMap.has(activeFile)) {
      setActiveFile(renameMap.get(activeFile) ?? null);
    }

    setExplorerAction(null);
    appendEntries([
      {
        kind: "info",
        text: `Renamed ${result.renamedPaths.map((r) => `${r.from} -> ${r.to}`).join(", ")}`,
      },
    ]);

    try {
      await persistFiles(
        result.files,
        result.renamedPaths.map((r) => r.to),
        result.deletedPaths,
      );
    } catch {
      setDirtyPaths((prev) => {
        const next = new Set(prev);
        for (const r of result.renamedPaths) next.add(r.to);
        return next;
      });
      setDeletedSinceSave((prev) => {
        const next = new Set(prev);
        for (const d of result.deletedPaths) next.add(d);
        return next;
      });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!explorerAction || explorerAction.type !== "delete") return;
    const result = deleteFileInMap(files, explorerAction.target);
    if (!result.ok) {
      setExplorerAction(null);
      appendEntries([{ kind: "error", text: result.error }]);
      return;
    }

    const deletedSet = new Set(result.deletedPaths);
    setFiles(result.files);
    onFilesChange?.(result.files);
    setOpenTabs((prev) => {
      const next = prev.filter((t) => !deletedSet.has(t));
      if (activeFile && deletedSet.has(activeFile)) {
        setActiveFile(next[next.length - 1] ?? null);
      }
      return next;
    });
    setDirtyPaths((prev) => {
      const next = new Set(prev);
      for (const d of result.deletedPaths) next.delete(d);
      return next;
    });
    setExplorerAction(null);
    appendEntries([{ kind: "info", text: `Deleted ${result.deletedPaths.join(", ")}` }]);

    try {
      await persistFiles(result.files, [], result.deletedPaths);
    } catch {
      setDeletedSinceSave((prev) => {
        const next = new Set(prev);
        for (const d of result.deletedPaths) next.add(d);
        return next;
      });
    }
  };

  const handleTerminalSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const raw = commandInput.trim();
    if (!raw) return;

    setCommandHistory((prev) => [raw, ...prev.slice(0, 49)]);
    setHistoryIndex(-1);
    setCommandInput("");
    appendEntries([{ kind: "command", text: `$ ${raw}` }]);

    const result = executeWorkspaceCommand(raw, {
      files,
      mode,
      activeFile,
      dirtyCount: dirtyPaths.size + deletedSinceSave.size,
    });

    if (result.clear) {
      setEntries([]);
      return;
    }

    appendEntries(result.outputs);

    if (result.nextFiles) {
      const nextFiles = result.nextFiles;
      setFiles(nextFiles);
      onFilesChange?.(nextFiles);

      if (result.deletedPaths?.length) {
        const deletedSet = new Set(result.deletedPaths);
        setOpenTabs((prev) => prev.filter((t) => !deletedSet.has(t)));
        if (activeFile && deletedSet.has(activeFile) && !result.openFile) {
          setActiveFile(null);
        }
      }
      if (result.openFile) {
        openFile(result.openFile);
      }

      const changedKeys = result.openFile ? [result.openFile] : [];
      try {
        await persistFiles(nextFiles, changedKeys, result.deletedPaths ?? []);
      } catch {
        for (const k of changedKeys) {
          setDirtyPaths((prev) => new Set(prev).add(k));
        }
        for (const d of result.deletedPaths ?? []) {
          setDeletedSinceSave((prev) => new Set(prev).add(d));
        }
      }
    }

    if (result.triggerSave) {
      await handleSave();
    }
    if (result.triggerRunPreview) {
      setPreviewOpen(true);
      setPreviewKey((k) => k + 1);
    }
    if (result.runJsFile) {
      await handleRunJs(result.runJsFile.path, result.runJsFile.code);
    }
    if (result.triggerReset && onResetWorkspace) {
      onResetWorkspace();
    }
  };

  const handleTerminalKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (commandHistory.length === 0) return;
      const nextIdx = Math.min(historyIndex + 1, commandHistory.length - 1);
      setHistoryIndex(nextIdx);
      setCommandInput(commandHistory[nextIdx] ?? "");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setCommandInput("");
      } else {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setCommandInput(commandHistory[nextIdx] ?? "");
      }
    }
  };

  const handleCopyActive = () => {
    if (!activeFile || files[activeFile] === undefined) return;
    navigator.clipboard.writeText(files[activeFile]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const toggleFolder = (folderPath: string) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  const treeData = useMemo(() => convertFilesToTreeItems(files), [files]);
  const dirtyCount = dirtyPaths.size + deletedSinceSave.size;
  const srcDoc = useMemo(
    () => (previewOpen ? buildSrcDocPreview(files, { bridgeToken: previewToken }) : ""),
    [files, previewOpen, previewToken],
  );

  const renderTreeNodes = (items: TreeItem[], parentPath = "") =>
    items.map((item) => {
      const [name, ...children] = Array.isArray(item) ? item : [item];
      const fullPath = parentPath ? `${parentPath}/${name}` : name;
      const isFolder = children.length > 0;

      if (isFolder) {
        const isCollapsed = collapsedFolders.has(fullPath);
        return (
          <div key={fullPath}>
            <button
              type="button"
              onClick={() => toggleFolder(fullPath)}
              className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs hover:bg-muted/80"
            >
              {isCollapsed ? (
                <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              {isCollapsed ? (
                <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <FolderOpenIcon className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              <span className="truncate font-medium">{name}</span>
            </button>
            {!isCollapsed && (
              <div className="ml-3 border-l border-border/60 pl-1.5">
                {renderTreeNodes(children, fullPath)}
              </div>
            )}
          </div>
        );
      }

      const isActive = activeFile === fullPath;
      const isDirty = dirtyPaths.has(fullPath);

      return (
        <div
          key={fullPath}
          className={cn(
            "group flex items-center gap-1 rounded px-2 py-1 text-xs",
            isActive ? "bg-primary/15 text-foreground font-medium" : "hover:bg-muted/80",
          )}
        >
          <button
            type="button"
            onClick={() => openFile(fullPath)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            <FileCode2Icon className={cn("size-3.5 shrink-0", getFileIconColor(name))} />
            <span className="truncate">{name}</span>
            {isDirty && (
              <span
                className="size-1.5 shrink-0 rounded-full bg-amber-500"
                title="Unsaved changes"
              />
            )}
          </button>
          <div className="hidden items-center gap-0.5 group-hover:flex shrink-0">
            <button
              type="button"
              onClick={() =>
                setExplorerAction({ type: "rename", target: fullPath, value: fullPath, error: null })
              }
              title={`Rename ${fullPath}`}
              aria-label={`Rename ${fullPath}`}
              className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <PencilIcon className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => setExplorerAction({ type: "delete", target: fullPath })}
              title={`Delete ${fullPath}`}
              aria-label={`Delete ${fullPath}`}
              className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-destructive"
            >
              <Trash2Icon className="size-3" />
            </button>
          </div>
        </div>
      );
    });

  const editorAndTerminal = (
    <ResizablePanelGroup direction="vertical" className="h-full min-h-0">
      <ResizablePanel defaultSize={terminalOpen ? 68 : 100} minSize={30} className="flex flex-col min-h-0">
        {/* Multi-tab bar + actions */}
        <div className="flex items-center border-b bg-sidebar min-h-9 shrink-0">
          <div className="flex flex-1 min-w-0 items-center overflow-x-auto">
            {openTabs.map((tabPath) => {
              const name = tabPath.split("/").pop() ?? tabPath;
              const isActive = tabPath === activeFile;
              const isDirty = dirtyPaths.has(tabPath);
              return (
                <div
                  key={tabPath}
                  className={cn(
                    "group flex shrink-0 items-center gap-1.5 border-r px-3 py-1.5 text-xs transition-colors",
                    isActive
                      ? "bg-background text-foreground border-t-2 border-t-primary"
                      : "text-muted-foreground hover:bg-muted/60",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveFile(tabPath)}
                    className="flex items-center gap-1.5"
                    title={tabPath}
                  >
                    <FileIcon className={cn("size-3.5 shrink-0", getFileIconColor(name))} />
                    <span>{name}</span>
                    {isDirty && (
                      <span className="size-1.5 rounded-full bg-amber-500" title="Unsaved" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeTab(tabPath)}
                    aria-label={`Close ${tabPath}`}
                    className="rounded p-0.5 opacity-60 hover:bg-muted hover:opacity-100"
                  >
                    <XIcon className="size-3" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-1 px-2 shrink-0 border-l">
            {dirtyCount > 0 ? (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-500/40 text-amber-600 dark:text-amber-400">
                {dirtyCount} unsaved
              </Badge>
            ) : saveLabel ? (
              <span className="hidden sm:inline text-[11px] text-muted-foreground">{saveLabel}</span>
            ) : null}

            <Hint text="Run file / reload preview (Ctrl+Enter)" side="bottom">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={handleRunActive}
                disabled={isRunningCode}
              >
                {isRunningCode ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <PlayIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <span className="hidden sm:inline ml-1">Run</span>
              </Button>
            </Hint>

            {onSaveFiles && (
              <Hint text="Save changes (Ctrl+S)" side="bottom">
                <Button
                  size="sm"
                  variant={dirtyCount > 0 ? "default" : "outline"}
                  className="h-7 px-2 text-xs"
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <SaveIcon className="size-3.5" />
                  )}
                  <span className="hidden sm:inline ml-1">Save</span>
                </Button>
              </Hint>
            )}

            <Hint text="Copy file content" side="bottom">
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={handleCopyActive}
                disabled={!activeFile}
                aria-label="Copy file content"
              >
                {copied ? <CopyCheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
              </Button>
            </Hint>

            <Hint text={terminalOpen ? "Hide terminal" : "Show terminal"} side="bottom">
              <Button
                size="icon"
                variant={terminalOpen ? "secondary" : "ghost"}
                className="size-7"
                onClick={() => setTerminalOpen((prev) => !prev)}
                aria-label="Toggle terminal"
              >
                <TerminalIcon className="size-3.5" />
              </Button>
            </Hint>

            {showLivePreview && (
              <Hint text={previewOpen ? "Hide live preview" : "Show live preview"} side="bottom">
                <Button
                  size="icon"
                  variant={previewOpen ? "secondary" : "ghost"}
                  className="size-7"
                  onClick={() => setPreviewOpen((prev) => !prev)}
                  aria-label="Toggle live preview"
                >
                  <EyeIcon className="size-3.5" />
                </Button>
              </Hint>
            )}
          </div>
        </div>

        {/* Active file breadcrumb */}
        {activeFile && (
          <div className="border-b bg-muted/30 px-3 py-1 text-[11px] font-mono text-muted-foreground shrink-0">
            {activeFile}
          </div>
        )}

        {/* Editable code area */}
        <div className="flex-1 min-h-0">
          {activeFile && Object.prototype.hasOwnProperty.call(files, activeFile) ? (
            <CodeEditorPane
              filePath={activeFile}
              value={files[activeFile]}
              onChange={(nextValue) => handleFileEdit(activeFile, nextValue)}
              onSave={() => void handleSave()}
              onRun={handleRunActive}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground p-6 text-center">
              <FileCode2Icon className="size-8 opacity-40" />
              <p>Select a file from the explorer or create a new one.</p>
            </div>
          )}
        </div>
      </ResizablePanel>

      {terminalOpen && (
        <>
          <ResizableHandle className="hover:bg-primary transition-colors" />
          <ResizablePanel defaultSize={32} minSize={16} className="flex flex-col min-h-0 bg-zinc-950 text-zinc-100">
            <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3 py-1 text-xs shrink-0">
              <div className="flex items-center gap-2 font-medium text-zinc-200">
                <TerminalIcon className="size-3.5 text-emerald-400" />
                <span>Terminal</span>
                <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                  sandboxed
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleRunActive}
                  className="rounded px-1.5 py-0.5 text-[11px] text-emerald-400 hover:bg-zinc-800"
                >
                  Run
                </button>
                <button
                  type="button"
                  onClick={() => setEntries([])}
                  className="rounded px-1.5 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setTerminalOpen(false)}
                  aria-label="Close terminal"
                  className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 font-mono text-xs space-y-1">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className={cn(
                    "whitespace-pre-wrap break-words leading-relaxed",
                    entry.kind === "command" && "text-sky-300 font-semibold",
                    entry.kind === "stdout" && "text-zinc-100",
                    entry.kind === "info" && "text-zinc-400",
                    entry.kind === "stderr" && "text-amber-300",
                    entry.kind === "error" && "text-rose-400",
                  )}
                >
                  <span className="mr-2 select-none text-[10px] text-zinc-600">
                    {entry.timestamp}
                  </span>
                  {entry.text}
                </div>
              ))}
              <div ref={terminalEndRef} />
            </div>

            <form
              onSubmit={(e) => void handleTerminalSubmit(e)}
              className="flex items-center gap-2 border-t border-zinc-800 px-3 py-1.5 font-mono text-xs shrink-0"
            >
              <span className="text-emerald-400 select-none">$</span>
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={handleTerminalKeyDown}
                placeholder='Type a command (help, ls, cat, touch, mv, rm, node script.js, run, save)'
                aria-label="Workspace terminal command input"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 bg-transparent text-zinc-100 placeholder:text-zinc-500 outline-none"
              />
            </form>
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  );

  return (
    <ResizablePanelGroup direction="horizontal" className="h-full w-full min-h-0">
      {/* File Explorer */}
      <ResizablePanel defaultSize={showLivePreview ? 20 : 24} minSize={14} maxSize={40} className="flex flex-col min-h-0 bg-sidebar">
        <div className="flex items-center justify-between border-b px-2.5 py-1.5 shrink-0">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Explorer
          </span>
          <div className="flex items-center gap-0.5">
            <Hint text="New file" side="bottom">
              <Button
                size="icon"
                variant="ghost"
                className="size-6"
                aria-label="New file"
                onClick={() =>
                  setExplorerAction({ type: "create", value: "", error: null })
                }
              >
                <FilePlus2Icon className="size-3.5" />
              </Button>
            </Hint>
          </div>
        </div>

        {/* Inline create/rename/delete dialogs */}
        {explorerAction?.type === "create" && (
          <form onSubmit={(e) => void handleCreateConfirm(e)} className="border-b p-2 space-y-1.5 bg-background/80">
            <label className="block text-[11px] font-medium">New file path</label>
            <Input
              autoFocus
              value={explorerAction.value}
              onChange={(e) =>
                setExplorerAction({ ...explorerAction, value: e.target.value, error: null })
              }
              placeholder={mode === "learn" ? "notes.js" : "app/new-section.tsx"}
              className="h-7 text-xs font-mono"
            />
            {explorerAction.error && (
              <p className="text-[11px] text-destructive">{explorerAction.error}</p>
            )}
            <div className="flex gap-1 justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs"
                onClick={() => setExplorerAction(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="h-6 px-2 text-xs">
                Create
              </Button>
            </div>
          </form>
        )}

        {explorerAction?.type === "rename" && (
          <form onSubmit={(e) => void handleRenameConfirm(e)} className="border-b p-2 space-y-1.5 bg-background/80">
            <label className="block text-[11px] font-medium truncate">
              Rename {explorerAction.target}
            </label>
            <Input
              autoFocus
              value={explorerAction.value}
              onChange={(e) =>
                setExplorerAction({ ...explorerAction, value: e.target.value, error: null })
              }
              className="h-7 text-xs font-mono"
            />
            {explorerAction.error && (
              <p className="text-[11px] text-destructive">{explorerAction.error}</p>
            )}
            <div className="flex gap-1 justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs"
                onClick={() => setExplorerAction(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="h-6 px-2 text-xs">
                Rename
              </Button>
            </div>
          </form>
        )}

        {explorerAction?.type === "delete" && (
          <div className="border-b p-2 space-y-1.5 bg-destructive/5">
            <p className="text-[11px]">
              Delete <span className="font-mono font-medium">{explorerAction.target}</span>?
            </p>
            <div className="flex gap-1 justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs"
                onClick={() => setExplorerAction(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-6 px-2 text-xs"
                onClick={() => void handleDeleteConfirm()}
              >
                Delete
              </Button>
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5">
          {treeData.length > 0 ? (
            renderTreeNodes(treeData)
          ) : (
            <p className="p-2 text-xs text-muted-foreground">No files yet. Click + to create one.</p>
          )}
        </div>
      </ResizablePanel>

      <ResizableHandle className="hover:bg-primary transition-colors" />

      {/* Center: Editor + Bottom Terminal */}
      <ResizablePanel defaultSize={showLivePreview && previewOpen ? 46 : 76} minSize={30} className="min-h-0">
        {editorAndTerminal}
      </ResizablePanel>

      {/* Optional Right Panel: Sandboxed Live Preview */}
      {showLivePreview && previewOpen && (
        <>
          <ResizableHandle className="hover:bg-primary transition-colors" />
          <ResizablePanel defaultSize={34} minSize={20} className="flex flex-col min-h-0 bg-background">
            <div className="flex items-center justify-between border-b bg-sidebar px-2.5 py-1.5 shrink-0">
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <EyeIcon className="size-3.5 text-primary" />
                <span>Live Preview</span>
                <Badge variant="secondary" className="text-[10px] px-1 py-0">
                  sandboxed
                </Badge>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="size-6"
                onClick={() => setPreviewKey((k) => k + 1)}
                aria-label="Refresh preview"
              >
                <RefreshCcwIcon className="size-3.5" />
              </Button>
            </div>
            <iframe
              key={previewKey}
              sandbox="allow-scripts"
              srcDoc={srcDoc}
              title="Sandboxed live preview"
              className="h-full w-full flex-1 border-0 bg-white"
            />
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  );
}

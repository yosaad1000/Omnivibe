import type { WorkspaceFiles, WorkspaceMode } from "./types";

const BLOCKED_OS_ROOTS = new Set([
  "etc",
  "usr",
  "var",
  "proc",
  "sys",
  "dev",
  "root",
  "tmp",
  "bin",
  "sbin",
  "boot",
]);

export function normalizeWorkspacePath(rawPath: string): string | null {
  if (typeof rawPath !== "string") return null;

  let cleaned = rawPath.replace(/\\/g, "/").trim();
  if (!cleaned || cleaned.includes("\0")) return null;

  if (cleaned.startsWith("/workspace/")) {
    cleaned = cleaned.slice("/workspace/".length);
  } else if (cleaned === "/workspace") {
    return null;
  } else if (cleaned.startsWith("/")) {
    const stripped = cleaned.replace(/^\/+/, "");
    const first = stripped.split("/")[0]?.toLowerCase() ?? "";
    if (BLOCKED_OS_ROOTS.has(first)) return null;
    cleaned = stripped;
  }

  cleaned = cleaned.replace(/^(?:\.\/)+/, "").replace(/\/{2,}/g, "/");
  if (!cleaned || cleaned.endsWith("/")) return null;

  const segments = cleaned.split("/");
  if (segments.some((seg) => !seg || seg === "." || seg === "..")) {
    return null;
  }

  return cleaned;
}

export function getFileLanguage(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "ts":
      return "typescript";
    case "tsx":
      return "tsx";
    case "js":
    case "mjs":
    case "cjs":
      return "javascript";
    case "jsx":
      return "jsx";
    case "html":
    case "htm":
    case "xml":
    case "svg":
      return "markup";
    case "css":
      return "css";
    case "json":
      return "json";
    case "md":
      return "markdown";
    default:
      return "markup";
  }
}

export function createFileInMap(
  files: WorkspaceFiles,
  rawPath: string,
  content = "",
): { ok: true; files: WorkspaceFiles; path: string } | { ok: false; error: string } {
  const path = normalizeWorkspacePath(rawPath);
  if (!path) {
    return { ok: false, error: "Invalid file path. Use a relative path like app/note.tsx or script.js." };
  }
  if (Object.prototype.hasOwnProperty.call(files, path)) {
    return { ok: false, error: `File "${path}" already exists.` };
  }
  const conflictsWithFolder = Object.keys(files).some((existing) =>
    existing.startsWith(`${path}/`),
  );
  if (conflictsWithFolder) {
    return { ok: false, error: `"${path}" is already a folder.` };
  }
  const parentConflict = Object.keys(files).some((existing) =>
    path.startsWith(`${existing}/`),
  );
  if (parentConflict) {
    return { ok: false, error: `Cannot create "${path}" inside an existing file.` };
  }
  return {
    ok: true,
    path,
    files: {
      ...files,
      [path]: content,
    },
  };
}

export function renameFileInMap(
  files: WorkspaceFiles,
  rawOldPath: string,
  rawNewPath: string,
):
  | {
      ok: true;
      files: WorkspaceFiles;
      renamedPaths: Array<{ from: string; to: string }>;
      deletedPaths: string[];
    }
  | { ok: false; error: string } {
  const oldPath = normalizeWorkspacePath(rawOldPath);
  const newPath = normalizeWorkspacePath(rawNewPath);

  if (!oldPath || !newPath) {
    return { ok: false, error: "Invalid source or destination path." };
  }
  if (oldPath === newPath) {
    return { ok: false, error: "New path is the same as the current path." };
  }

  const next: WorkspaceFiles = {};
  const renamedPaths: Array<{ from: string; to: string }> = [];
  const deletedPaths: string[] = [];

  const isExactFile = Object.prototype.hasOwnProperty.call(files, oldPath);
  const folderPrefix = `${oldPath}/`;
  const matchingFolderFiles = Object.keys(files).filter((k) => k.startsWith(folderPrefix));

  if (!isExactFile && matchingFolderFiles.length === 0) {
    return { ok: false, error: `"${oldPath}" does not exist.` };
  }

  if (isExactFile) {
    if (Object.prototype.hasOwnProperty.call(files, newPath)) {
      return { ok: false, error: `"${newPath}" already exists.` };
    }
    for (const [k, v] of Object.entries(files)) {
      if (k === oldPath) {
        next[newPath] = v;
        renamedPaths.push({ from: oldPath, to: newPath });
        deletedPaths.push(oldPath);
      } else {
        next[k] = v;
      }
    }
    return { ok: true, files: next, renamedPaths, deletedPaths };
  }

  // Folder rename
  if (newPath.startsWith(folderPrefix)) {
    return { ok: false, error: "Cannot move a folder inside itself." };
  }
  for (const existing of matchingFolderFiles) {
    const suffix = existing.slice(folderPrefix.length);
    const target = `${newPath}/${suffix}`;
    if (Object.prototype.hasOwnProperty.call(files, target)) {
      return { ok: false, error: `Destination "${target}" already exists.` };
    }
  }
  for (const [k, v] of Object.entries(files)) {
    if (k.startsWith(folderPrefix)) {
      const target = `${newPath}/${k.slice(folderPrefix.length)}`;
      next[target] = v;
      renamedPaths.push({ from: k, to: target });
      deletedPaths.push(k);
    } else {
      next[k] = v;
    }
  }
  return { ok: true, files: next, renamedPaths, deletedPaths };
}

export function deleteFileInMap(
  files: WorkspaceFiles,
  rawPath: string,
): { ok: true; files: WorkspaceFiles; deletedPaths: string[] } | { ok: false; error: string } {
  const target = normalizeWorkspacePath(rawPath);
  if (!target) {
    return { ok: false, error: "Invalid file path." };
  }
  const folderPrefix = `${target}/`;
  const deletedPaths = Object.keys(files).filter(
    (k) => k === target || k.startsWith(folderPrefix),
  );
  if (deletedPaths.length === 0) {
    return { ok: false, error: `"${target}" does not exist.` };
  }
  const deletedSet = new Set(deletedPaths);
  const next: WorkspaceFiles = {};
  for (const [k, v] of Object.entries(files)) {
    if (!deletedSet.has(k)) {
      next[k] = v;
    }
  }
  return { ok: true, files: next, deletedPaths };
}

function escapeScriptClose(code: string): string {
  return code.replace(/<\/script>/gi, "<\\/script>");
}

function escapeStyleClose(code: string): string {
  return code.replace(/<\/style>/gi, "<\\/style>");
}

function resolveRelativeAssetPath(baseFile: string, ref: string): string | null {
  const cleanedRef = ref.split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!cleanedRef || /^(?:https?:|data:|blob:|\/\/)/i.test(cleanedRef)) {
    return null;
  }
  const baseDirParts = baseFile.split("/").slice(0, -1);
  const rawParts = cleanedRef.startsWith("/")
    ? cleanedRef.slice(1).split("/")
    : [...baseDirParts, ...cleanedRef.split("/")];
  const resolved: string[] = [];
  for (const part of rawParts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (resolved.length === 0) return null;
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.length > 0 ? resolved.join("/") : null;
}

export function buildConsoleBridgeScript(token: string): string {
  const safeToken = JSON.stringify(token);
  return `<script>
(function () {
  var TOKEN = ${safeToken};
  function formatArg(val) {
    if (typeof val === "string") return val;
    if (val instanceof Error) return val.name + ": " + val.message;
    try { return JSON.stringify(val); } catch (e) { return String(val); }
  }
  function send(level, args) {
    try {
      var text = Array.prototype.slice.call(args).map(formatArg).join(" ");
      parent.postMessage({ source: "omnivibe-sandbox", token: TOKEN, level: level, text: text }, "*");
    } catch (e) {}
  }
  ["log", "info", "warn", "error"].forEach(function (level) {
    var orig = console[level];
    console[level] = function () {
      send(level, arguments);
      if (typeof orig === "function") orig.apply(console, arguments);
    };
  });
  window.addEventListener("error", function (event) {
    var msg = event && event.message ? event.message : "Runtime error";
    var line = event && event.lineno ? " (line " + event.lineno + ")" : "";
    send("error", [msg + line]);
  });
  window.addEventListener("unhandledrejection", function (event) {
    var reason = event && event.reason ? formatArg(event.reason) : "Unhandled promise rejection";
    send("error", [reason]);
  });
})();
</script>`;
}

export function hasHtmlPreview(files: WorkspaceFiles): boolean {
  return Object.keys(files).some((p) => /\.html?$/i.test(p));
}

export function buildSrcDocPreview(
  files: WorkspaceFiles,
  options?: { entryFile?: string; bridgeToken?: string },
): string {
  const entry =
    (options?.entryFile && files[options.entryFile] !== undefined && options.entryFile) ||
    (files["index.html"] !== undefined ? "index.html" : undefined) ||
    Object.keys(files).find((p) => /\.html?$/i.test(p));

  const cspMeta =
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;">`;
  const bridge = options?.bridgeToken ? buildConsoleBridgeScript(options.bridgeToken) : "";

  if (!entry) {
    const escaped = JSON.stringify(Object.keys(files).length);
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  ${cspMeta}
  <style>
    body { font-family: ui-sans-serif, system-ui, sans-serif; padding: 24px; color: #334155; background: #f8fafc; margin: 0; }
    .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; background: #ffffff; max-width: 520px; }
    h2 { margin: 0 0 8px; font-size: 16px; color: #0f172a; }
    p { margin: 0; font-size: 13px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h2>No HTML entry file yet</h2>
    <p>Create an <code>index.html</code> file (or run a JS file in the terminal below) to see a live preview. Current workspace files: ${escaped}.</p>
  </div>
  ${bridge}
</body>
</html>`;
  }

  let html = files[entry] ?? "";

  // Inline local <link rel="stylesheet" href="..."> tags
  html = html.replace(
    /<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,
    (fullTag, href: string) => {
      if (!/rel=["']stylesheet["']/i.test(fullTag)) return fullTag;
      const resolved = resolveRelativeAssetPath(entry, href);
      if (resolved && files[resolved] !== undefined) {
        return `<style data-inlined="${resolved}">\n${escapeStyleClose(files[resolved])}\n</style>`;
      }
      return fullTag;
    },
  );

  // Inline local <script src="..."></script> tags
  html = html.replace(
    /<script\b([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
    (fullTag, _before: string, src: string) => {
      const resolved = resolveRelativeAssetPath(entry, src);
      if (resolved && files[resolved] !== undefined) {
        return `<script data-inlined="${resolved}">\n${escapeScriptClose(files[resolved])}\n</script>`;
      }
      return fullTag;
    },
  );

  const injection = `${cspMeta}\n${bridge}`;
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (match) => `${match}\n${injection}`);
  } else {
    html = `<!doctype html>\n<html><head><meta charset="utf-8" />${injection}</head><body>${html}</body></html>`;
  }

  return html;
}

export interface CommandContext {
  files: WorkspaceFiles;
  mode: WorkspaceMode;
  activeFile: string | null;
  dirtyCount: number;
}

export type CommandResult = {
  outputs: Array<{ kind: "stdout" | "stderr" | "info" | "error"; text: string }>;
  nextFiles?: WorkspaceFiles;
  deletedPaths?: string[];
  openFile?: string;
  clear?: boolean;
  triggerSave?: boolean;
  triggerRunPreview?: boolean;
  runJsFile?: { path: string; code: string };
  triggerReset?: boolean;
};

function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

export function executeWorkspaceCommand(rawInput: string, ctx: CommandContext): CommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { outputs: [] };

  const tokens = tokenizeCommand(trimmed);
  const cmd = tokens[0]?.toLowerCase() ?? "";
  const args = tokens.slice(1);

  switch (cmd) {
    case "help":
      return {
        outputs: [
          {
            kind: "info",
            text: [
              "Available workspace commands (runs in browser sandbox — no server/secret access):",
              "  ls [dir]               List workspace files",
              "  pwd                    Print workspace directory",
              "  cat <file>             Display file contents",
              "  touch <file>           Create a new empty file",
              "  mkdir <dir>            Create a directory (adds .gitkeep)",
              "  mv <old> <new>         Rename or move a file/folder",
              "  rm <file>              Delete a file/folder",
              "  echo <text> [> file]   Print text or write it to a file",
              "  node <file.js>         Run a JS file inside an isolated sandbox",
              "  run [file]             Run active/target JS file or reload preview",
              "  save                   Save current changes",
              "  status                 Show file count and unsaved changes",
              "  clear                  Clear terminal output",
              ...(ctx.mode === "learn" ? ["  reset                  Reset lesson starter files"] : []),
            ].join("\n"),
          },
        ],
      };

    case "pwd":
      return { outputs: [{ kind: "stdout", text: "/workspace" }] };

    case "clear":
      return { outputs: [], clear: true };

    case "status":
      return {
        outputs: [
          {
            kind: "info",
            text: `Mode: ${ctx.mode} | Files: ${Object.keys(ctx.files).length} | Active: ${ctx.activeFile ?? "(none)"} | Unsaved edits: ${ctx.dirtyCount}`,
          },
        ],
      };

    case "save":
      return {
        outputs: [{ kind: "info", text: "Saving workspace files..." }],
        triggerSave: true,
      };

    case "reset":
      if (ctx.mode !== "learn") {
        return {
          outputs: [{ kind: "stderr", text: "reset is only available in the learning workspace." }],
        };
      }
      return {
        outputs: [{ kind: "info", text: "Resetting lesson starter files..." }],
        triggerReset: true,
      };

    case "ls": {
      const dirArg = args[0] ? normalizeWorkspacePath(args[0].replace(/\/+$/, "")) : null;
      const prefix = dirArg ? `${dirArg}/` : "";
      const keys = Object.keys(ctx.files).sort();
      const matched = prefix ? keys.filter((k) => k.startsWith(prefix)) : keys;
      if (matched.length === 0) {
        return {
          outputs: [
            {
              kind: "stdout",
              text: dirArg ? `No files found under "${dirArg}".` : "(workspace is empty)",
            },
          ],
        };
      }
      const entries = new Set<string>();
      for (const fullPath of matched) {
        const relative = prefix ? fullPath.slice(prefix.length) : fullPath;
        const slashIdx = relative.indexOf("/");
        entries.add(slashIdx === -1 ? relative : `${relative.slice(0, slashIdx)}/`);
      }
      return { outputs: [{ kind: "stdout", text: Array.from(entries).join("  ") }] };
    }

    case "cat": {
      const target = args[0] ? normalizeWorkspacePath(args[0]) : null;
      if (!target) {
        return { outputs: [{ kind: "stderr", text: "Usage: cat <file>" }] };
      }
      if (!Object.prototype.hasOwnProperty.call(ctx.files, target)) {
        return { outputs: [{ kind: "stderr", text: `cat: ${target}: No such file` }] };
      }
      return { outputs: [{ kind: "stdout", text: ctx.files[target] || "(empty file)" }] };
    }

    case "touch": {
      if (!args[0]) {
        return { outputs: [{ kind: "stderr", text: "Usage: touch <file>" }] };
      }
      const res = createFileInMap(ctx.files, args[0], "");
      if (!res.ok) {
        return { outputs: [{ kind: "stderr", text: `touch: ${res.error}` }] };
      }
      return {
        outputs: [{ kind: "info", text: `Created ${res.path}` }],
        nextFiles: res.files,
        openFile: res.path,
      };
    }

    case "mkdir": {
      if (!args[0]) {
        return { outputs: [{ kind: "stderr", text: "Usage: mkdir <dir>" }] };
      }
      const cleanDir = args[0].replace(/\/+$/, "");
      const res = createFileInMap(ctx.files, `${cleanDir}/.gitkeep`, "");
      if (!res.ok) {
        return { outputs: [{ kind: "stderr", text: `mkdir: ${res.error}` }] };
      }
      return {
        outputs: [{ kind: "info", text: `Created directory ${cleanDir}/` }],
        nextFiles: res.files,
      };
    }

    case "mv": {
      if (args.length < 2) {
        return { outputs: [{ kind: "stderr", text: "Usage: mv <old> <new>" }] };
      }
      const res = renameFileInMap(ctx.files, args[0], args[1]);
      if (!res.ok) {
        return { outputs: [{ kind: "stderr", text: `mv: ${res.error}` }] };
      }
      return {
        outputs: [
          {
            kind: "info",
            text: `Renamed ${res.renamedPaths.map((r) => `${r.from} -> ${r.to}`).join(", ")}`,
          },
        ],
        nextFiles: res.files,
        deletedPaths: res.deletedPaths,
        openFile: res.renamedPaths[0]?.to,
      };
    }

    case "rm": {
      const target = args.find((a) => !a.startsWith("-"));
      if (!target) {
        return { outputs: [{ kind: "stderr", text: "Usage: rm <file>" }] };
      }
      const res = deleteFileInMap(ctx.files, target);
      if (!res.ok) {
        return { outputs: [{ kind: "stderr", text: `rm: ${res.error}` }] };
      }
      return {
        outputs: [{ kind: "info", text: `Deleted ${res.deletedPaths.join(", ")}` }],
        nextFiles: res.files,
        deletedPaths: res.deletedPaths,
      };
    }

    case "echo": {
      const redirectIdx = args.indexOf(">");
      if (redirectIdx !== -1 && args[redirectIdx + 1]) {
        const text = args.slice(0, redirectIdx).join(" ");
        const rawTarget = args[redirectIdx + 1];
        const target = normalizeWorkspacePath(rawTarget);
        if (!target) {
          return { outputs: [{ kind: "stderr", text: "echo: Invalid file path." }] };
        }
        return {
          outputs: [{ kind: "info", text: `Wrote ${text.length} bytes to ${target}` }],
          nextFiles: { ...ctx.files, [target]: `${text}\n` },
          openFile: target,
        };
      }
      return { outputs: [{ kind: "stdout", text: args.join(" ") }] };
    }

    case "node":
    case "run": {
      const requested = args[0] ? normalizeWorkspacePath(args[0]) : null;
      const target =
        requested ||
        (ctx.activeFile && /\.(?:js|mjs|cjs)$/i.test(ctx.activeFile) ? ctx.activeFile : null) ||
        (ctx.files["script.js"] !== undefined ? "script.js" : null) ||
        (hasHtmlPreview(ctx.files) ? "index.html" : null);

      if (!target) {
        return {
          outputs: [
            {
              kind: "stderr",
              text: "No runnable file found. Specify a file like: node script.js",
            },
          ],
        };
      }
      if (!Object.prototype.hasOwnProperty.call(ctx.files, target)) {
        return { outputs: [{ kind: "stderr", text: `File not found: ${target}` }] };
      }
      if (/\.(?:html?|css)$/i.test(target) || (cmd === "run" && hasHtmlPreview(ctx.files) && !requested)) {
        return {
          outputs: [{ kind: "info", text: "Refreshing live sandboxed preview..." }],
          triggerRunPreview: true,
        };
      }
      if (/\.(?:js|mjs|cjs)$/i.test(target)) {
        return {
          outputs: [{ kind: "info", text: `Running ${target} in isolated browser sandbox...` }],
          runJsFile: { path: target, code: ctx.files[target] },
        };
      }
      return {
        outputs: [
          {
            kind: "info",
            text: `Direct execution for "${target}" isn't supported in the browser terminal. For Next.js/TSX apps, save your edits and view the live E2B sandbox preview.`,
          },
        ],
      };
    }

    case "npm":
    case "npx":
    case "pnpm":
    case "yarn":
      return {
        outputs: [
          {
            kind: "info",
            text:
              ctx.mode === "builder"
                ? `This terminal runs safely in the browser without shell access. Save your edits to sync them with your E2B Next.js sandbox preview, or use AI chat to install packages.`
                : `Package managers are disabled in the safe browser learning sandbox. Use HTML, CSS, and JavaScript directly.`,
          },
        ],
      };

    default:
      return {
        outputs: [
          {
            kind: "stderr",
            text: `Unknown command: "${cmd}". Type "help" to see supported commands.`,
          },
        ],
      };
  }
}

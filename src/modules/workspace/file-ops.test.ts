import assert from "node:assert/strict";
import test from "node:test";

import {
  buildSrcDocPreview,
  createFileInMap,
  deleteFileInMap,
  executeWorkspaceCommand,
  normalizeWorkspacePath,
  renameFileInMap,
} from "./file-ops";

test("normalizeWorkspacePath validates relative paths and blocks traversal", () => {
  assert.equal(normalizeWorkspacePath("index.html"), "index.html");
  assert.equal(normalizeWorkspacePath("./src/app.js"), "src/app.js");
  assert.equal(normalizeWorkspacePath("/workspace/script.js"), "script.js");
  assert.equal(normalizeWorkspacePath("../etc/passwd"), null);
  assert.equal(normalizeWorkspacePath("/etc/passwd"), null);
  assert.equal(normalizeWorkspacePath("src/"), null);
  assert.equal(normalizeWorkspacePath("bad\0file.js"), null);
});

test("createFileInMap prevents duplicates and file/folder collisions", () => {
  const initial = { "index.html": "<h1>Hi</h1>", "src/main.js": "console.log(1);" };

  const created = createFileInMap(initial, "styles.css", "body {}");
  assert.equal(created.ok, true);
  if (created.ok) {
    assert.equal(created.files["styles.css"], "body {}");
  }

  assert.equal(createFileInMap(initial, "index.html", "dup").ok, false);
  assert.equal(createFileInMap(initial, "src", "folder clash").ok, false);
  assert.equal(createFileInMap(initial, "index.html/sub.js", "file clash").ok, false);
});

test("renameFileInMap supports both file rename and folder prefix rename", () => {
  const initial = {
    "index.html": "<h1>Hi</h1>",
    "js/a.js": "a",
    "js/sub/b.js": "b",
  };

  const single = renameFileInMap(initial, "index.html", "home.html");
  assert.equal(single.ok, true);
  if (single.ok) {
    assert.equal(single.files["home.html"], "<h1>Hi</h1>");
    assert.equal("index.html" in single.files, false);
    assert.deepEqual(single.deletedPaths, ["index.html"]);
  }

  const folder = renameFileInMap(initial, "js", "scripts");
  assert.equal(folder.ok, true);
  if (folder.ok) {
    assert.equal(folder.files["scripts/a.js"], "a");
    assert.equal(folder.files["scripts/sub/b.js"], "b");
    assert.equal("js/a.js" in folder.files, false);
  }
});

test("deleteFileInMap deletes a file or an entire folder prefix", () => {
  const initial = {
    "index.html": "hi",
    "assets/a.css": "a",
    "assets/b.css": "b",
  };

  const delFolder = deleteFileInMap(initial, "assets");
  assert.equal(delFolder.ok, true);
  if (delFolder.ok) {
    assert.deepEqual(delFolder.files, { "index.html": "hi" });
    assert.equal(delFolder.deletedPaths.length, 2);
  }

  assert.equal(deleteFileInMap(initial, "missing.txt").ok, false);
});

test("buildSrcDocPreview inlines local CSS/JS and adds restrictive CSP + bridge", () => {
  const html = buildSrcDocPreview(
    {
      "index.html": `<!doctype html><html><head><link rel="stylesheet" href="styles.css"></head><body><h1>Demo</h1><script src="script.js"></script></body></html>`,
      "styles.css": "h1 { color: red; }",
      "script.js": `console.log("hello");`,
    },
    { bridgeToken: "tok_123" },
  );

  assert.ok(html.includes("Content-Security-Policy"));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes("h1 { color: red; }"));
  assert.ok(html.includes(`console.log("hello");`));
  assert.ok(html.includes("tok_123"));
});

test("executeWorkspaceCommand supports basic file commands, run, save, and blocks npm shell", () => {
  const baseCtx = {
    files: {
      "index.html": "<h1>Hello</h1>",
      "script.js": `console.log("hi");`,
    },
    mode: "learn" as const,
    activeFile: "script.js",
    dirtyCount: 1,
  };

  const ls = executeWorkspaceCommand("ls", baseCtx);
  assert.ok(ls.outputs[0]?.text.includes("index.html"));
  assert.ok(ls.outputs[0]?.text.includes("script.js"));

  const touch = executeWorkspaceCommand("touch notes.txt", baseCtx);
  assert.ok(touch.nextFiles && "notes.txt" in touch.nextFiles);
  assert.equal(touch.openFile, "notes.txt");

  const mv = executeWorkspaceCommand("mv script.js app.js", baseCtx);
  assert.ok(mv.nextFiles && "app.js" in mv.nextFiles);
  assert.ok(!("script.js" in (mv.nextFiles ?? {})));

  const rm = executeWorkspaceCommand("rm index.html", baseCtx);
  assert.ok(rm.nextFiles && !("index.html" in rm.nextFiles));

  const run = executeWorkspaceCommand("node script.js", baseCtx);
  assert.equal(run.runJsFile?.path, "script.js");

  const save = executeWorkspaceCommand("save", baseCtx);
  assert.equal(save.triggerSave, true);

  const npmBlocked = executeWorkspaceCommand("npm install foo", baseCtx);
  assert.ok(npmBlocked.outputs[0]?.text.toLowerCase().includes("disabled"));
});

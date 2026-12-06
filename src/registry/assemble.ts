import fs from "node:fs";
import path from "node:path";

import { getRegistryItem } from "./catalog";
import type { Gap, SiteSpec } from "./schema";

const COMPONENTS_DIR = path.join(process.cwd(), "src/registry/components");

const SHARED_FILES = [
  "theme-style.ts",
  "use-reduced-motion.ts",
  "site-shell.tsx",
  "cursor-glow.tsx",
  "curtain.tsx",
  "made-with.tsx",
];

export function assembleSite(spec: SiteSpec): Record<string, string> {
  const files: Record<string, string> = {};
  for (const file of SHARED_FILES) {
    files[`components/ov/${file}`] = readRegistryFile(file);
  }
  for (const id of new Set(spec.sections.map((section) => section.item))) {
    const item = getRegistryItem(id);
    if (!item || item.placement !== "section") continue;
    files[`components/ov/${item.file}`] = readRegistryFile(item.file);
  }
  files["app/page.tsx"] = renderPage(spec);
  files["app/layout.tsx"] = renderLayout(spec);
  files["app/globals.css"] = GLOBALS_CSS;
  files["site-spec.json"] = JSON.stringify(spec, null, 2);
  return files;
}

export function mergePersistedCustom(
  files: Record<string, string>,
  previous: Record<string, string> | null | undefined,
  gaps: Gap[],
) {
  if (!previous || gaps.length === 0) return files;
  const next = { ...files };
  const mounted: { id: string; exportName: string }[] = [];
  for (const gap of gaps) {
    const filePath = `components/custom/${gap.id}.tsx`;
    const source = previous[filePath];
    if (typeof source !== "string") continue;
    next[filePath] = source;
    const match = source.match(/export function ([A-Z][A-Za-z0-9]*)/);
    if (match) mounted.push({ id: gap.id, exportName: match[1] });
  }
  if (mounted.length > 0 && next["app/page.tsx"]) {
    next["app/page.tsx"] = injectCustomSections(next["app/page.tsx"], mounted);
  }
  return next;
}

export function injectCustomSections(page: string, entries: { id: string; exportName: string }[]) {
  if (entries.length === 0 || !page.includes("{/* custom-sections */}")) return page;
  const imports = entries
    .map((entry) => `import { ${entry.exportName} } from "@/components/custom/${entry.id}";`)
    .join("\n");
  const elements = entries.map((entry) => `      <${entry.exportName} />`).join("\n");
  return page
    .replace('"use client";\n', `"use client";\n\n${imports}\n`)
    .replace("{/* custom-sections */}", `${elements}\n      {/* custom-sections */}`);
}

function readRegistryFile(file: string) {
  const fullPath = path.join(COMPONENTS_DIR, file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Registry file missing: ${file}`);
  }
  return fs.readFileSync(fullPath, "utf8");
}

function renderPage(spec: SiteSpec) {
  const imports = [...new Set(spec.sections.map((section) => section.item))].map((id) => {
    const item = getRegistryItem(id);
    if (!item) throw new Error(`Unknown section ${id}`);
    const moduleName = item.file.replace(/\.tsx$/, "");
    return `import { ${item.component} } from "@/components/ov/${moduleName}";`;
  });
  const elements = spec.sections.map((section) => {
    const item = getRegistryItem(section.item);
    if (!item) return "";
    const attrs = Object.entries(section.props)
      .map(([key, value]) => `${key}={${JSON.stringify(value)}}`)
      .join(" ");
    return `      <${item.component} ${attrs} />`;
  });
  const badgeHref = process.env.NEXT_PUBLIC_APP_URL || "/";
  const shellSpec = { theme: spec.theme, global: spec.global };

  return `"use client";

import { SiteShell } from "@/components/ov/site-shell";
${imports.join("\n")}

const spec = ${JSON.stringify(shellSpec)} as const;

export default function Page() {
  return (
    <SiteShell theme={spec.theme} globalConfig={spec.global} badgeHref=${JSON.stringify(badgeHref)}>
${elements.join("\n")}
      {/* custom-sections */}
    </SiteShell>
  );
}
`;
}

function renderLayout(spec: SiteSpec) {
  return `import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: ${JSON.stringify(spec.brief.name)},
  description: ${JSON.stringify(spec.brief.tagline)},
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
`;
}

const GLOBALS_CSS = `@import "tailwindcss";

html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
}

body {
  background: #111111;
}
`;

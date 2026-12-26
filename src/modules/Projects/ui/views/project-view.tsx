"use client";

import Link from "next/link";
import JSZip from "jszip";
import { toast } from "sonner";
import { Suspense, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  EyeIcon,
  CodeIcon,
  CrownIcon,
  DownloadIcon,
  KeyRoundIcon,
  Loader2Icon,
  LockIcon,
} from "lucide-react";

import { useTRPC } from "@/trpc/client";
import { Fragment } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserControl } from "@/components/user-control";
import { IdeWorkspace } from "@/modules/workspace/ide-workspace";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useIsMobile } from "@/hooks/use-mobile";

import { FragmentWeb } from "../components/fragment-web";
import { ProjectHeader } from "../components/project-header";
import { MessagesContainer } from "../components/message-container";

interface Props {
  projectId: string;
}

function sanitizeZipFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug ? `${slug}-3d-website.zip` : "omnivibe-3d-website.zip";
}

function sanitizePackageName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "omnivibe-3d-website";
}

function normalizeExportPath(rawPath: string): string | null {
  const cleanPath = rawPath
    .replace(/\\/g, "/")
    .replace(/^(?:\.\/)+/, "")
    .replace(/^\/+/, "");

  if (!cleanPath || cleanPath.endsWith("/")) {
    return null;
  }

  const segments = cleanPath.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) {
    return null;
  }

  return cleanPath;
}

const DEFAULT_TSCONFIG_JSON = JSON.stringify(
  {
    compilerOptions: {
      target: "ES2017",
      lib: ["dom", "dom.iterable", "esnext"],
      allowJs: true,
      skipLibCheck: true,
      strict: true,
      noEmit: true,
      esModuleInterop: true,
      module: "esnext",
      moduleResolution: "bundler",
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: "preserve",
      incremental: true,
      plugins: [{ name: "next" }],
      paths: {
        "@/*": ["./*"],
      },
    },
    include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
    exclude: ["node_modules"],
  },
  null,
  2,
);

const DEFAULT_NEXT_CONFIG_TS = `import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
`;

const DEFAULT_POSTCSS_CONFIG_MJS = `const config = {
  plugins: ["@tailwindcss/postcss"],
};

export default config;
`;

const DEFAULT_GLOBALS_CSS = `@import "tailwindcss";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
}

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.922 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.708 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --accent: oklch(0.269 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.556 0 0);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
`;

const DEFAULT_LIB_UTILS_TS = `import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`;

const DEFAULT_COMPONENTS_JSON = JSON.stringify(
  {
    $schema: "https://ui.shadcn.com/schema.json",
    style: "new-york",
    rsc: true,
    tsx: true,
    tailwind: {
      config: "",
      css: "app/globals.css",
      baseColor: "neutral",
      cssVariables: true,
      prefix: "",
    },
    aliases: {
      components: "@/components",
      utils: "@/lib/utils",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
    },
    iconLibrary: "lucide",
  },
  null,
  2,
);

function buildDefaultPackageJson(title: string): string {
  return JSON.stringify(
    {
      name: sanitizePackageName(title),
      version: "0.1.0",
      private: true,
      scripts: {
        dev: "next dev",
        build: "next build",
        start: "next start",
      },
      dependencies: {
        next: "15.3.3",
        react: "^19.0.0",
        "react-dom": "^19.0.0",
        three: "^0.187.0",
        "@react-three/fiber": "^9.0.0",
        "@react-three/drei": "^10.0.0",
        "framer-motion": "^12.0.0",
        "lucide-react": "^0.556.0",
        clsx: "^2.1.1",
        "tailwind-merge": "^3.4.0",
        "class-variance-authority": "^0.7.1",
      },
      devDependencies: {
        typescript: "^5",
        "@types/react": "^19",
        "@types/react-dom": "^19",
        "@types/node": "^20",
        "@types/three": "^0.187.0",
        tailwindcss: "^4",
        "@tailwindcss/postcss": "^4",
      },
    },
    null,
    2,
  );
}

function buildDefaultLayoutTsx(title: string): string {
  return `import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: ${JSON.stringify(title)},
  description: "Generated with Omnivibe",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
`;
}

function buildDefaultReadme(title: string): string {
  return [
    `# ${title}`,
    "",
    "Exported from Omnivibe.",
    "",
    "## Setup",
    "",
    "1. Install dependencies:",
    "   npm install --legacy-peer-deps",
    "2. Run the development server:",
    "   npm run dev",
    "",
    "## Shadcn UI Components",
    "",
    "Generated pages may import components from `@/components/ui/*`. If any UI component file is not included in `components/ui/`, install the needed Shadcn primitives before building:",
    "   npx shadcn@latest add --all",
    "",
  ].join("\n");
}

function addMissingScaffoldFiles(
  zip: JSZip,
  existingPaths: Set<string>,
  title: string,
) {
  const hasAny = (candidates: string[]) =>
    candidates.some((candidate) => existingPaths.has(candidate.toLowerCase()));

  if (!hasAny(["package.json"])) {
    zip.file("package.json", buildDefaultPackageJson(title));
  }
  if (!hasAny(["tsconfig.json"])) {
    zip.file("tsconfig.json", DEFAULT_TSCONFIG_JSON);
  }
  if (!hasAny(["next.config.ts", "next.config.mjs", "next.config.js", "next.config.cjs"])) {
    zip.file("next.config.ts", DEFAULT_NEXT_CONFIG_TS);
  }
  if (!hasAny(["postcss.config.mjs", "postcss.config.js", "postcss.config.cjs"])) {
    zip.file("postcss.config.mjs", DEFAULT_POSTCSS_CONFIG_MJS);
  }
  if (!hasAny(["app/globals.css"])) {
    zip.file("app/globals.css", DEFAULT_GLOBALS_CSS);
  }
  if (!hasAny(["app/layout.tsx", "app/layout.jsx"])) {
    zip.file("app/layout.tsx", buildDefaultLayoutTsx(title));
  }
  if (!hasAny(["lib/utils.ts", "lib/utils.js"])) {
    zip.file("lib/utils.ts", DEFAULT_LIB_UTILS_TS);
  }
  if (!hasAny(["components.json"])) {
    zip.file("components.json", DEFAULT_COMPONENTS_JSON);
  }
  if (!hasAny(["readme.md"])) {
    zip.file("README.md", buildDefaultReadme(title));
  }
}

export const ProjectView = ({ projectId }: Props) => {
  const trpc = useTRPC();
  const [activeFragment, setActiveFragment] = useState<Fragment | null>(null);
  const [tabState, setTabState] = useState<"chat" | "preview" | "code">("preview");
  const [isExporting, setIsExporting] = useState(false);
  const isMobile = useIsMobile();

  const { data: usage } = useQuery(trpc.usage.status.queryOptions());
  const { mutateAsync: saveFilesAsync, isPending: isSavingFiles } = useMutation(
    trpc.sandboxes.saveFiles.mutationOptions(),
  );
  const [lastSavedLabel, setLastSavedLabel] = useState<string | undefined>(undefined);
  const isPro = Boolean(usage?.hasActivePro || usage?.plan === "PRO");
  const byokUnlocked = Boolean(usage?.byokUnlocked);
  const canExportZip = Boolean(usage?.canExportZip || isPro || byokUnlocked);

  const fragmentFiles =
    activeFragment?.files &&
    typeof activeFragment.files === "object" &&
    !Array.isArray(activeFragment.files)
      ? (activeFragment.files as Record<string, string>)
      : null;
  const hasFiles = !!fragmentFiles && Object.keys(fragmentFiles).length > 0;

  const handleExportZip = async () => {
    if (!canExportZip) {
      toast.info(
        "Upgrade to Pro or unlock Lifetime BYOK to export full project source code as ZIP.",
      );
      return;
    }

    if (!fragmentFiles || !hasFiles) {
      toast.error("No generated files are available to export yet.");
      return;
    }

    setIsExporting(true);
    try {
      const candidateEntries: Array<[string, string]> = [];
      for (const [rawPath, content] of Object.entries(fragmentFiles)) {
        const cleanPath = normalizeExportPath(rawPath);
        if (!cleanPath) continue;
        if (content === null || content === undefined || typeof content === "object") {
          continue;
        }
        candidateEntries.push([
          cleanPath,
          typeof content === "string" ? content : String(content),
        ]);
      }

      const validEntries = candidateEntries.filter(
        ([path]) =>
          !candidateEntries.some(
            ([otherPath]) => otherPath !== path && otherPath.startsWith(`${path}/`),
          ),
      );

      if (validEntries.length === 0) {
        toast.error("No generated files are available to export yet.");
        return;
      }

      const zip = new JSZip();
      const existingPaths = new Set<string>();

      for (const [cleanPath, content] of validEntries) {
        zip.file(cleanPath, content);
        existingPaths.add(cleanPath.toLowerCase());
      }

      const projectTitle = activeFragment?.title || "Omnivibe 3D Website";
      addMissingScaffoldFiles(zip, existingPaths, projectTitle);

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = sanitizeZipFilename(activeFragment?.title || "omnivibe-project");
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      toast.success("Project exported as ZIP.");
    } catch (error) {
      console.error("[export-zip] Error:", error);
      toast.error("Failed to generate ZIP archive.");
    } finally {
      setIsExporting(false);
    }
  };

  const chatPanel = (
    <div className="flex flex-col h-full min-h-0">
      <Suspense fallback={<p>Loading project...</p>}>
        <ProjectHeader projectId={projectId} />
      </Suspense>
      <Suspense fallback={<p>Loading messages...</p>}>
        <MessagesContainer
          projectId={projectId}
          activeFragment={activeFragment}
          setActiveFragment={setActiveFragment}
        />
      </Suspense>
    </div>
  );

  const previewCodePanel = (
    <Tabs
      className="h-full flex flex-col"
      defaultValue="preview"
      value={tabState === "chat" && !isMobile ? "preview" : tabState}
      onValueChange={(value) => setTabState(value as "chat" | "preview" | "code")}
    >
      <div className="w-full flex items-center p-2 border-b gap-x-1.5 sm:gap-x-2 shrink-0 min-w-0">
        <TabsList className="h-8 p-0 border rounded-md shrink-0">
          {isMobile && (
            <TabsTrigger value="chat" className="rounded-md">
              <span>Chat</span>
            </TabsTrigger>
          )}
          <TabsTrigger value="preview" className="rounded-md">
            <EyeIcon className="w-4 h-4 mr-2 hidden md:block" /> <span>Demo</span>
          </TabsTrigger>
          <TabsTrigger value="code" className="rounded-md">
            <CodeIcon className="w-4 h-4 mr-2 hidden md:block" /> <span>Code</span>
          </TabsTrigger>
        </TabsList>

        <div className="ml-auto flex items-center gap-x-1.5 sm:gap-x-2 shrink-0">
          {canExportZip ? (
            <Button
              size="sm"
              variant="outline"
              onClick={handleExportZip}
              disabled={!hasFiles || isExporting}
              className="shrink-0 px-2.5 sm:px-3"
              aria-label="Export ZIP"
              title="Export project as ZIP"
            >
              {isExporting ? (
                <Loader2Icon className="w-4 h-4 animate-spin" />
              ) : (
                <DownloadIcon className="w-4 h-4" />
              )}
              <span>
                <span className="hidden sm:inline">Export </span>ZIP
              </span>
            </Button>
          ) : (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="shrink-0 px-2 sm:px-3"
              title="Upgrade to Pro or Lifetime BYOK for 1-click ZIP export"
            >
              <Link href="/pricing" aria-label="Export ZIP (Pro or BYOK)">
                <LockIcon className="w-3.5 h-3.5" />
                <span>
                  <span className="hidden sm:inline">Export </span>ZIP
                </span>
                <Badge variant="secondary" className="ml-0.5 sm:ml-1 px-1 sm:px-1.5 py-0 text-[10px]">
                  Pro
                </Badge>
              </Link>
            </Button>
          )}

          {isPro ? (
            <Badge className="hidden md:inline-flex gap-1 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/20">
              <CrownIcon className="size-3" /> Pro
            </Badge>
          ) : byokUnlocked ? (
            <Link href="/pricing#byok" className="hidden md:inline-flex">
              <Badge
                variant="outline"
                className="gap-1 border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
              >
                <KeyRoundIcon className="size-3" />
                {usage?.hasByokKey ? "BYOK" : "Add BYOK Key"}
              </Badge>
            </Link>
          ) : (
            <Button asChild size="sm" variant="default" className="hidden md:flex">
              <Link href="/pricing">
                <CrownIcon className="w-4 h-4 mr-1" /> Upgrade
              </Link>
            </Button>
          )}
          <UserControl />
        </div>
      </div>

      {isMobile && (
        <TabsContent value="chat" className="flex-1 min-h-0 m-0 overflow-hidden">
          {chatPanel}
        </TabsContent>
      )}

      <TabsContent value="preview" className="flex-1 min-h-0 m-0 overflow-hidden">
        {!!activeFragment && (
          <FragmentWeb
            data={activeFragment}
            savedFilesOverride={fragmentFiles ?? undefined}
            onSandboxUpdated={({ fragmentId, sandboxUrl, sandboxStatus, sandboxId }) => {
              setActiveFragment((prev) =>
                prev && prev.id === fragmentId
                  ? {
                      ...prev,
                      sandboxUrl,
                      sandboxStatus: sandboxStatus as Fragment["sandboxStatus"],
                      sandboxId: sandboxId !== undefined ? sandboxId : prev.sandboxId,
                    }
                  : prev,
              );
            }}
          />
        )}
      </TabsContent>
      <TabsContent value="code" className="flex-1 min-h-0 m-0 overflow-hidden">
        {!!activeFragment && !!fragmentFiles && (
          <IdeWorkspace
            workspaceKey={activeFragment.id}
            mode="builder"
            files={fragmentFiles}
            isSaving={isSavingFiles}
            saveLabel={lastSavedLabel}
            showLivePreview={Object.keys(fragmentFiles).some((p) => /\.html?$/i.test(p))}
            onSaveFiles={async ({ changedFiles, deletedPaths }) => {
              const saved = await saveFilesAsync({
                fragmentId: activeFragment.id,
                files: changedFiles,
                deletedPaths,
              });
              setActiveFragment((prev) =>
                prev && prev.id === activeFragment.id
                  ? {
                      ...prev,
                      files: saved.files,
                      sandboxStatus: saved.sandboxExpired ? "EXPIRED" : prev.sandboxStatus,
                    }
                  : prev,
              );
              const time = new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              });
              setLastSavedLabel(
                saved.syncedToSandbox ? `Saved & synced ${time}` : `Saved ${time}`,
              );
              if (saved.sandboxExpired) {
                toast.info("Changes saved to database. Open Demo tab to restore the expired sandbox.");
              } else if (saved.syncedToSandbox) {
                toast.success("Changes saved and synced to live preview.");
              } else {
                toast.success("Changes saved to project database.");
              }
            }}
          />
        )}
      </TabsContent>
    </Tabs>
  );

  return (
    <div className="h-screen">
      {isMobile ? (
        previewCodePanel
      ) : (
        <ResizablePanelGroup direction="horizontal">
          <ResizablePanel
            defaultSize={35}
            minSize={20}
            className="flex flex-col min-h-0"
          >
            {chatPanel}
          </ResizablePanel>
          <ResizableHandle className="hover:bg-primary transition-colors" />
          <ResizablePanel
            defaultSize={65}
            minSize={50}
            className="flex flex-col min-h-0"
          >
            {previewCodePanel}
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
    </div>
  );
};

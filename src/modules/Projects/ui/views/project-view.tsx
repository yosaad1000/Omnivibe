"use client";

import Link from "next/link";
import JSZip from "jszip";
import { toast } from "sonner";
import { Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  EyeIcon,
  CodeIcon,
  CrownIcon,
  DownloadIcon,
  Loader2Icon,
  LockIcon,
} from "lucide-react";

import { useTRPC } from "@/trpc/client";
import { Fragment } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserControl } from "@/components/user-control";
import { FileExplorer } from "@/components/file-explorer";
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

export const ProjectView = ({ projectId }: Props) => {
  const trpc = useTRPC();
  const [activeFragment, setActiveFragment] = useState<Fragment | null>(null);
  const [tabState, setTabState] = useState<"chat" | "preview" | "code">("preview");
  const [isExporting, setIsExporting] = useState(false);
  const isMobile = useIsMobile();

  const { data: usage } = useQuery(trpc.usage.status.queryOptions());
  const isPro = usage?.plan === "PRO";

  const fragmentFiles =
    activeFragment?.files && typeof activeFragment.files === "object"
      ? (activeFragment.files as Record<string, string>)
      : null;
  const hasFiles = !!fragmentFiles && Object.keys(fragmentFiles).length > 0;

  const handleExportZip = async () => {
    if (!isPro) {
      toast.info("Upgrade to Pro to export full project source code as ZIP.");
      return;
    }

    if (!fragmentFiles || !hasFiles) {
      toast.error("No generated files are available to export yet.");
      return;
    }

    setIsExporting(true);
    try {
      const zip = new JSZip();

      for (const [rawPath, content] of Object.entries(fragmentFiles)) {
        const cleanPath = rawPath.replace(/^\/+/, "");
        if (!cleanPath) continue;
        zip.file(cleanPath, typeof content === "string" ? content : String(content));
      }

      if (!Object.keys(fragmentFiles).some((p) => p.replace(/^\/+/, "").toLowerCase() === "readme.md")) {
        zip.file(
          "README.md",
          [
            `# ${activeFragment?.title || "Omnivibe 3D Website"}`,
            "",
            "Exported from Omnivibe.",
            "",
            "## Setup",
            "1. Copy these files into a Next.js 15 + Tailwind CSS + Shadcn UI project.",
            "2. Install 3D dependencies:",
            "   npm install three @types/three @react-three/fiber @react-three/drei framer-motion --legacy-peer-deps",
            "3. Run the development server:",
            "   npm run dev",
            "",
          ].join("\n"),
        );
      }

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
      <div className="w-full flex items-center p-2 border-b gap-x-2 shrink-0">
        <TabsList className="h-8 p-0 border rounded-md">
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

        <div className="ml-auto flex items-center gap-x-2">
          {isPro ? (
            <Button
              size="sm"
              variant="outline"
              onClick={handleExportZip}
              disabled={!hasFiles || isExporting}
              className="hidden sm:flex"
            >
              {isExporting ? (
                <Loader2Icon className="w-4 h-4 animate-spin" />
              ) : (
                <DownloadIcon className="w-4 h-4" />
              )}
              <span>Export ZIP</span>
            </Button>
          ) : (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="hidden sm:flex"
              title="Upgrade to Pro for 1-click ZIP export"
            >
              <Link href="/pricing">
                <LockIcon className="w-3.5 h-3.5" />
                <span>Export ZIP</span>
                <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
                  Pro
                </Badge>
              </Link>
            </Button>
          )}

          {isPro ? (
            <Badge className="hidden md:inline-flex gap-1 bg-primary/15 text-primary border border-primary/30 hover:bg-primary/20">
              <CrownIcon className="size-3" /> Pro
            </Badge>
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
        {!!activeFragment && <FragmentWeb data={activeFragment} />}
      </TabsContent>
      <TabsContent value="code" className="flex-1 min-h-0 m-0 overflow-hidden">
        {!!fragmentFiles && <FileExplorer files={fragmentFiles} />}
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

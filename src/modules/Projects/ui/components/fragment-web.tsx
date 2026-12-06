"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ExternalLinkIcon, RefreshCcwIcon } from "lucide-react";
import { toast } from "sonner";

import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { Fragment } from "@/generated/prisma/client";
import { useTRPC } from "@/trpc/client";

interface Props {
  data: Fragment;
  projectId: string;
}

export function FragmentWeb({ data, projectId }: Props) {
  const trpc = useTRPC();
  const [copied, setCopied] = useState(false);
  const [fragmentKey, setFragmentKey] = useState(0);
  const [booting, setBooting] = useState(false);
  const durablePath = data.siteSpec ? `/preview/${data.id}` : data.sandboxUrl;
  const hasCustom = hasCustomFiles(data.files);
  const src = hasCustom && data.liveSandboxUrl ? data.liveSandboxUrl : durablePath;

  const publish = useMutation(trpc.projects.publish.mutationOptions({
    onSuccess: (result) => {
      const url = `${window.location.origin}${result.path}`;
      navigator.clipboard.writeText(url).catch(() => undefined);
      toast.success("Published. The link is on your clipboard.");
    },
    onError: (error) => toast.error(error.message),
  }));

  const boot = useMutation(trpc.projects.bootPreview.mutationOptions({
    onSuccess: () => {
      setBooting(true);
      toast.success("Starting a live sandbox. This page will switch when it is ready.");
    },
    onError: (error) => toast.error(error.message),
  }));

  const handleCopy = () => {
    const absolute = durablePath.startsWith("http") ? durablePath : `${window.location.origin}${durablePath}`;
    navigator.clipboard.writeText(absolute);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col w-full h-full">
      <div className="p-2 border-b bg-sidebar flex items-center gap-x-2 flex-wrap">
        <Hint text="Refresh" side="bottom" align="start">
          <Button size="sm" variant="outline" onClick={() => setFragmentKey((prev) => prev + 1)}>
            <RefreshCcwIcon />
          </Button>
        </Hint>
        <Hint text="Click to copy the durable link" side="bottom">
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopy}
            disabled={!durablePath || copied}
            className="flex-1 justify-start text-start font-normal min-w-40"
          >
            <span className="truncate">{copied ? "Copied" : durablePath}</span>
          </Button>
        </Hint>
        <Hint text="Open in a new tab" side="bottom" align="start">
          <Button size="sm" variant="outline" disabled={!src} onClick={() => src && window.open(src, "_blank")}>
            <ExternalLinkIcon />
          </Button>
        </Hint>
        {data.siteSpec && (
          <Button
            size="sm"
            variant="outline"
            disabled={publish.isPending}
            onClick={() => publish.mutate({ projectId, fragmentId: data.id })}
          >
            Publish
          </Button>
        )}
        <Button size="sm" variant="outline" asChild>
          <a href={`/api/export/${projectId}?fragmentId=${data.id}`}>Export</a>
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={boot.isPending}
          onClick={() => boot.mutate({ projectId, fragmentId: data.id })}
        >
          {booting && !data.liveSandboxUrl ? "Starting sandbox" : "Sandbox"}
        </Button>
      </div>
      <iframe
        key={fragmentKey}
        className="h-full w-full"
        sandbox="allow-forms allow-scripts allow-same-origin"
        loading="lazy"
        src={src || "about:blank"}
      />
    </div>
  );
}

function hasCustomFiles(files: unknown) {
  if (!files || typeof files !== "object" || Array.isArray(files)) return false;
  return Object.keys(files).some((filePath) => filePath.startsWith("components/custom/"));
}

import type { Metadata } from "next";

import { LearnWorkspaceView } from "@/modules/learn-workspace/learn-workspace-view";

export const metadata: Metadata = {
  title: "Omnivibe Learn Workspace — Interactive Code Editor",
  description:
    "Edit HTML, CSS, and JavaScript files in a VS Code-style workspace with a sandboxed terminal and live preview. Progress stays in your browser.",
};

export default function LearnWorkspacePage() {
  return <LearnWorkspaceView />;
}

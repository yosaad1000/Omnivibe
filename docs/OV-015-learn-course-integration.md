# Integrating OV-014 Workspace with OV-015 Adaptive Course (PR #14)

PR #14 (`cursor/adaptive-learn-course-1ddd`) adds Popya's self-contained adaptive course module under `src/modules/learn-course/` and serves it at `/learn`.

To avoid creating a conflicting `/learn` route, **OV-014** places the VS Code-style learning workspace at:

- **`/learn/workspace`** (`src/app/(home)/learn/workspace/page.tsx`)
- Reusable IDE component: **`src/modules/workspace/ide-workspace.tsx`**
- Starter lessons & localStorage view: **`src/modules/learn-workspace/learn-workspace-view.tsx`**

Both `/learn` and `/learn/workspace` are listed as public in `src/middleware.ts` (prefix `/learn`).

## Connecting the Two After Both PRs Merge

`LearnWorkspaceView` already accepts an `externalSnapshot` prop matching `LearnWorkspaceSnapshot` from PR #14's `src/modules/learn-course/workspace-bridge.ts`:

```tsx
import {
  loadCourseState,
  saveCourseState,
  toWorkspaceSnapshot,
  applyWorkspaceFiles,
} from "@/modules/learn-course";
import { LearnWorkspaceView } from "@/modules/learn-workspace/learn-workspace-view";

// Inside a client wrapper:
const snapshot = toWorkspaceSnapshot(courseState);

<LearnWorkspaceView
  externalSnapshot={snapshot}
  onExternalFilesChange={(nextFiles) => {
    const updated = applyWorkspaceFiles(courseState, nextFiles);
    setCourseState(updated);
    saveCourseState(window.localStorage, updated);
  }}
/>
```

Or keep `/learn` as the course planner & quiz entry page and add a link/button pointing to `/learn/workspace` to launch the full VS Code-style editor with tabs, terminal, and live preview.

## Shared Components

- `IdeWorkspace` (`src/modules/workspace/ide-workspace.tsx`) is shared by **both**:
  - The existing AI website builder's `Code` tab in `src/modules/Projects/ui/views/project-view.tsx` (persisting edits to PostgreSQL + live E2B sandbox via OV-016's `trpc.sandboxes.saveFiles`).
  - The `/learn/workspace` learning section (persisting edits to `localStorage` and running HTML/CSS/JS inside an isolated `sandbox="allow-scripts"` iframe without `allow-same-origin`).

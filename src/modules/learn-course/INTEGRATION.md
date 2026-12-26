# Integrating Omnivibe Learn

This module is self-contained under `src/modules/learn-course`. It is meant to sit beside the VS Code-style learning workspace on `feature/learn-workspace` without replacing the existing website builder.

## What this module owns

- Reviewed beginner lessons for HTML, CSS, JavaScript, and checking AI output
- Placement quiz, age range, and interests
- Path planning and later adaptation from quiz scores, mistakes, and progress
- Local explanation cache with a generated-content label
- Browser `localStorage` progress (`omnivibe.learn-course.v1`)
- A standalone demo at `/learn`

It does not call paid AI APIs and does not collect personal data.

## Demo

After this branch is combined with the app:

1. Open `/learn`
2. Choose an age range and interests
3. Take the placement quiz
4. Edit the starter files, run the exercise, quiz, and both prompt exercises

`/learn` is a public route so a learner can try the course without creating an account.

## Combine with the learning workspace

Keep workspace UI in the other pull request. Import this module instead of copying lesson data.

```tsx
import {
  LearnCourseApp,
  loadCourseState,
  saveCourseState,
  toWorkspaceSnapshot,
  applyWorkspaceFiles,
  checkExercise,
  submitQuiz,
  completeCurrentLesson,
} from "@/modules/learn-course";
```

### Option A: mount the full course panel

Use `LearnCourseApp` as a route or side panel. This is the fastest way to keep planner, quizzes, and local progress together.

### Option B: drive the workspace editor from the course

1. Load state with `loadCourseState(window.localStorage)`.
2. Read files with `toWorkspaceSnapshot(state)`.
3. Show `snapshot.files` in the workspace tabs and live preview.
4. When the learner edits a tab, call `applyWorkspaceFiles(state, files)` and `saveCourseState(...)`.
5. Keep exercise, quiz, and prompt checks in the course module so grading stays reviewable.

`toWorkspaceSnapshot` returns:

- `lessonId`
- `title`
- `files` (`index.html`, `styles.css`, `script.js`)
- `activeFile`
- `previewFile`

The workspace terminal can replace the demo preview console. The course does not require that terminal.

## Public API

| Export | Use |
| --- | --- |
| `LearnCourseApp` | Standalone demo UI |
| `startCourse` | Create a path from age, interests, and placement answers |
| `planPath` / `scorePlacement` | Planner only |
| `checkExercise`, `submitQuiz`, `submitPromptToCode`, `submitCodeToPrompt` | Grade a step and adapt the path |
| `explainLesson` | Local generated explanation with cache + label |
| `toWorkspaceSnapshot`, `applyWorkspaceFiles` | Bridge to a file explorer / tabs / preview |
| `COURSE_STORAGE_KEY` | `omnivibe.learn-course.v1` |

## Files the other branch can leave alone

The course module does not edit the project builder, payments, or generated-site views. Combining the pull requests should mainly mean:

- keeping both new directories
- keeping `/learn` public if the demo route stays
- optionally linking the workspace to `toWorkspaceSnapshot`

## Privacy and content rules

- Store only age range, interests, quiz results, mistakes, file edits, and cached explanations
- Do not add name, email, or exact-age fields
- Keep generated explanations labeled
- Keep lesson text in `content/lessons.ts` so a person can review it

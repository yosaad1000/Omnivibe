import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LESSONS } from "./content/lessons";
import { PLACEMENT_QUESTIONS } from "./content/catalog";
import { adaptAfterQuiz } from "./engine/adapter";
import { getOrCreateExplanation, GENERATED_EXPLANATION_LABEL } from "./engine/explanations";
import { gradePromptIdeas, gradeQuiz, runFileChecks } from "./engine/grader";
import { planPath, scorePlacement } from "./engine/planner";
import { buildPreviewDocument } from "./engine/preview";
import {
  checkExercise,
  completeCurrentLesson,
  startCourse,
  submitCodeToPrompt,
  submitPromptToCode,
  submitQuiz,
  updateLessonFiles,
} from "./engine/session";
import {
  COURSE_STORAGE_KEY,
  clearCourseState,
  loadCourseState,
  saveCourseState,
} from "./engine/storage";
import { applyWorkspaceFiles, toWorkspaceSnapshot } from "./workspace-bridge";
import type { PlacementAnswer, StorageLike } from "./types";

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function answersFor(scoreCorrect: number): PlacementAnswer[] {
  return PLACEMENT_QUESTIONS.map((question, index) => ({
    questionId: question.id,
    choiceIndex: index < scoreCorrect ? question.answerIndex : (question.answerIndex + 1) % question.choices.length,
  }));
}

describe("learn course content", () => {
  it("includes several beginner website lessons with the required parts", () => {
    assert.ok(LESSONS.length >= 6);
    for (const lesson of LESSONS) {
      const files = lesson.starterFiles({
        interest: "animals",
        subject: "your pet",
        title: "My Animal Page",
        accent: "#0f766e",
        creature: "friendly fox",
      });
      assert.ok(files["index.html"]);
      assert.ok(files["styles.css"]);
      assert.ok(files["script.js"]);
      assert.ok(lesson.exercise.checks.length > 0);
      assert.ok(lesson.quiz.length > 0);
      assert.ok(lesson.promptToCode.samplePrompt.length > 0);
      assert.ok(lesson.codeToPrompt.code.length > 0);
      assert.match(lesson.reviewNotes, /Reviewed lesson/);
    }
  });
});

describe("planner", () => {
  it("starts younger beginners at the first HTML lesson", () => {
    const placement = scorePlacement(answersFor(1));
    const path = planPath({ ageRange: "8-11", interests: ["games"] }, placement);
    assert.equal(path[0]?.lessonId, "html-first-page");
    assert.ok(path.some((step) => step.kind === "review" || step.kind === "practice"));
    assert.ok(path.some((step) => step.lessonId === "ai-prompt-and-code"));
  });

  it("lets a strong placement skip early HTML lessons", () => {
    const placement = scorePlacement(answersFor(6));
    const path = planPath({ ageRange: "18+", interests: ["science"] }, placement);
    assert.equal(placement.score, 6);
    assert.ok(!path.some((step) => step.lessonId === "html-first-page" && step.kind === "lesson"));
    assert.ok(path.some((step) => step.lessonId === "javascript-clicks"));
  });

  it("builds different paths for different learners", () => {
    const low = planPath(
      { ageRange: "8-11", interests: ["art"] },
      scorePlacement(answersFor(1)),
    );
    const high = planPath(
      { ageRange: "18+", interests: ["science"] },
      scorePlacement(answersFor(6)),
    );
    assert.notDeepEqual(
      low.map((step) => step.id),
      high.map((step) => step.id),
    );
  });
});

describe("adaptation", () => {
  it("adds a review step after a weak quiz", () => {
    const state = startCourse(
      { ageRange: "12-14", interests: ["stories"] },
      answersFor(2),
    );
    const lessonId = "html-first-page";
    const adapted = adaptAfterQuiz(
      {
        ...state,
        currentStepId: lessonId,
        lessons: {
          ...state.lessons,
          [lessonId]: { ...state.lessons[lessonId], quizAttempts: 1 },
        },
      },
      lessonId,
      0.4,
    );
    assert.ok(adapted.path.some((step) => step.kind === "review" && step.lessonId === lessonId));
    assert.match(adapted.currentStepId ?? "", /review/);
  });
});

describe("grading and session", () => {
  it("grades file checks, quizzes, and prompt ideas", () => {
    const files = {
      "index.html": "<html><body><h1>Hi</h1><p>Hello</p></body></html>",
    };
    const fileReport = runFileChecks(files, [
      { id: "h1", label: "h1", file: "index.html", matches: "<h1[\\s>]" },
    ]);
    assert.equal(fileReport.passed, true);

    const quizReport = gradeQuiz(LESSONS[0].quiz, {
      [LESSONS[0].quiz[0].id]: LESSONS[0].quiz[0].answerIndex,
      [LESSONS[0].quiz[1].id]: LESSONS[0].quiz[1].answerIndex,
    });
    assert.equal(quizReport.passed, true);

    const promptReport = gradePromptIdeas(
      "Write HTML with an h1 heading and a paragraph.",
      ["html", "heading", "paragraph"],
    );
    assert.equal(promptReport.passed, true);
  });

  it("records exercise progress and can complete a lesson", () => {
    let state = startCourse(
      { ageRange: "15-17", interests: ["music"] },
      answersFor(2),
    );
    const lessonId = "html-first-page";
    state = updateLessonFiles(state, lessonId, {
      ...state.lessons[lessonId].files,
      "index.html": state.lessons[lessonId].files["index.html"].replace(
        "<body>",
        "<body>\n    <h1>My song</h1>",
      ),
    });
    const exercise = checkExercise(state, lessonId);
    assert.equal(exercise.report.passed, true);
    state = exercise.state;

    const quiz = submitQuiz(state, lessonId, {
      [LESSONS[0].quiz[0].id]: LESSONS[0].quiz[0].answerIndex,
      [LESSONS[0].quiz[1].id]: LESSONS[0].quiz[1].answerIndex,
    });
    state = quiz.state;

    const prompt = submitPromptToCode(
      state,
      lessonId,
      "Write HTML with a heading and a paragraph.",
    );
    state = prompt.state;
    assert.equal(prompt.passed, true);

    const reverse = submitCodeToPrompt(
      state,
      lessonId,
      "Create a heading and a paragraph for the fox page.",
    );
    state = reverse.state;
    assert.equal(reverse.report.passed, true);

    state = completeCurrentLesson({ ...state, currentStepId: lessonId });
    assert.equal(state.lessons[lessonId].completed, true);
  });
});

describe("storage, cache, preview, and workspace bridge", () => {
  it("round-trips progress in local storage without personal fields", () => {
    const storage = memoryStorage();
    const state = startCourse(
      { ageRange: "12-14", interests: ["sports"] },
      answersFor(3),
    );
    saveCourseState(storage, state);
    const raw = storage.getItem(COURSE_STORAGE_KEY) ?? "";
    assert.equal(raw.includes("email"), false);
    assert.equal(raw.includes("password"), false);
    const loaded = loadCourseState(storage);
    assert.equal(loaded.profile?.ageRange, "12-14");
    clearCourseState(storage);
    assert.equal(loadCourseState(storage).profile, null);
  });

  it("caches generated explanations and labels them", () => {
    const state = startCourse(
      { ageRange: "8-11", interests: ["animals"] },
      answersFor(2),
    );
    const first = getOrCreateExplanation(state, "html-first-page", "Give me an example");
    assert.equal(first.fromCache, false);
    assert.equal(first.explanation.label, GENERATED_EXPLANATION_LABEL);
    const second = getOrCreateExplanation(first.state, "html-first-page", "Give me an example");
    assert.equal(second.fromCache, true);
    assert.equal(second.explanation.text, first.explanation.text);
  });

  it("builds a preview document and workspace snapshot", () => {
    const state = startCourse(
      { ageRange: "18+", interests: ["science"] },
      answersFor(2),
    );
    const snapshot = toWorkspaceSnapshot(state);
    assert.ok(snapshot);
    assert.ok(snapshot?.files["index.html"]);
    const preview = buildPreviewDocument(snapshot!.files);
    assert.match(preview, /<style>/);
    const updated = applyWorkspaceFiles(state, {
      "index.html": "<h1>Lab</h1>",
    });
    assert.match(updated.lessons[snapshot!.lessonId].files["index.html"], /Lab/);
  });
});

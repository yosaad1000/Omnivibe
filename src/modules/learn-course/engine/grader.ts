import type { CheckResult, FileCheck, FileMap, GradeReport, QuizQuestion } from "../types";

function fileText(files: FileMap, file: string): string {
  return files[file] ?? "";
}

export function runFileChecks(files: FileMap, checks: FileCheck[]): GradeReport {
  const results: CheckResult[] = checks.map((check) => {
    const text = fileText(files, check.file);
    const lower = text.toLowerCase();
    let passed = true;

    if (check.includes) {
      passed = check.includes.every((snippet) => text.includes(snippet));
    }
    if (passed && check.notIncludes) {
      passed = check.notIncludes.every((snippet) => !lower.includes(snippet.toLowerCase()));
    }
    if (passed && check.matches) {
      passed = new RegExp(check.matches, "i").test(text);
    }

    return { id: check.id, label: check.label, passed };
  });

  const passedCount = results.filter((result) => result.passed).length;
  return {
    passed: results.length > 0 && passedCount === results.length,
    score: results.length === 0 ? 0 : passedCount / results.length,
    results,
  };
}

export function gradeQuiz(
  questions: QuizQuestion[],
  answers: Record<string, number>,
): GradeReport {
  const results: CheckResult[] = questions.map((question) => ({
    id: question.id,
    label: question.prompt,
    passed: answers[question.id] === question.answerIndex,
  }));
  const passedCount = results.filter((result) => result.passed).length;
  return {
    passed: questions.length > 0 && passedCount / questions.length >= 0.6,
    score: questions.length === 0 ? 0 : passedCount / questions.length,
    results,
  };
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

const IDEA_ALIASES: Record<string, string[]> = {
  heading: ["heading", "h1", "title"],
  paragraph: ["paragraph", "sentence"],
  html: ["html", "page", "tag"],
  link: ["link", "href", "anchor"],
  image: ["image", "img", "picture", "photo"],
  alt: ["alt", "alternative"],
  list: ["list", "bullet", "item"],
  css: ["css", "style", "stylesheet"],
  color: ["color", "colour"],
  background: ["background"],
  padding: ["padding", "space"],
  flex: ["flex", "row", "side by side"],
  gap: ["gap", "space"],
  button: ["button"],
  click: ["click", "press", "tap"],
  message: ["message", "text"],
  checked: ["checked", "check", "review", "reviewed"],
  password: ["password", "secret", "api key", "private"],
};

export function gradePromptIdeas(prompt: string, requiredIdeas: string[]): GradeReport {
  const haystack = normalize(prompt);
  const results: CheckResult[] = requiredIdeas.map((idea) => {
    const aliases = IDEA_ALIASES[idea] ?? [idea];
    return {
      id: idea,
      label: `Prompt mentions ${idea}`,
      passed: aliases.some((alias) => haystack.includes(alias.toLowerCase())),
    };
  });
  const passedCount = results.filter((result) => result.passed).length;
  return {
    passed: requiredIdeas.length > 0 && passedCount === requiredIdeas.length,
    score: requiredIdeas.length === 0 ? 0 : passedCount / requiredIdeas.length,
    results,
  };
}

export function missedConcepts(
  questions: QuizQuestion[],
  answers: Record<string, number>,
): QuizQuestion["concept"][] {
  return questions
    .filter((question) => answers[question.id] !== question.answerIndex)
    .map((question) => question.concept);
}

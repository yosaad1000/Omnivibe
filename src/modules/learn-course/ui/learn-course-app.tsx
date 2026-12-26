"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpenIcon, CheckCircle2Icon, RotateCcwIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import {
  AGE_RANGE_LABELS,
  INTEREST_LABELS,
  PLACEMENT_QUESTIONS,
  pickAgeCopy,
  themeFromInterests,
} from "../content/catalog";
import { getLesson } from "../content/lessons";
import { buildPreviewDocument } from "../engine/preview";
import {
  checkExercise,
  completeCurrentLesson,
  currentLessonId,
  explainLesson,
  openStep,
  startCourse,
  submitCodeToPrompt,
  submitPromptToCode,
  submitQuiz,
  updateLessonFiles,
} from "../engine/session";
import {
  browserStorage,
  clearCourseState,
  emptyCourseState,
  loadCourseState,
  saveCourseState,
} from "../engine/storage";
import { lessonReadyToComplete } from "../engine/adapter";
import {
  AGE_RANGES,
  INTERESTS,
  type AgeRange,
  type CheckResult,
  type CourseState,
  type Interest,
} from "../types";

type Phase = "welcome" | "age" | "interests" | "placement" | "course";

function CheckList({ results }: { results: CheckResult[] }) {
  if (results.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm">
      {results.map((result) => (
        <li key={result.id} className={result.passed ? "text-primary" : "text-muted-foreground"}>
          {result.passed ? "Passed" : "Not yet"} · {result.label}
        </li>
      ))}
    </ul>
  );
}

export function LearnCourseApp() {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<CourseState>(emptyCourseState);
  const [phase, setPhase] = useState<Phase>("welcome");
  const [ageRange, setAgeRange] = useState<AgeRange | null>(null);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [placementAnswers, setPlacementAnswers] = useState<Record<string, number>>({});
  const [activeFile, setActiveFile] = useState("index.html");
  const [exerciseResults, setExerciseResults] = useState<CheckResult[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResults, setQuizResults] = useState<CheckResult[]>([]);
  const [promptToCode, setPromptToCode] = useState("");
  const [codeToPrompt, setCodeToPrompt] = useState("");
  const [promptResults, setPromptResults] = useState<CheckResult[]>([]);
  const [codePromptResults, setCodePromptResults] = useState<CheckResult[]>([]);
  const [explainQuestion, setExplainQuestion] = useState("Explain this lesson in simpler words");
  const [explanation, setExplanation] = useState<{ text: string; label: string; fromCache: boolean } | null>(
    null,
  );
  const [consoleLines, setConsoleLines] = useState<string[]>([]);

  useEffect(() => {
    const loaded = loadCourseState(browserStorage());
    setState(loaded);
    if (loaded.profile && loaded.placement) {
      setPhase("course");
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveCourseState(browserStorage(), state);
  }, [hydrated, state]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const data = event.data as { source?: string; level?: string; text?: string };
      if (data?.source !== "omnivibe-learn-preview") return;
      setConsoleLines((lines) => [...lines.slice(-40), `${data.level ?? "log"}: ${data.text ?? ""}`]);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const lessonId = currentLessonId(state);
  const lesson = lessonId ? getLesson(lessonId) : null;
  const progress = lessonId ? state.lessons[lessonId] : null;
  const theme = themeFromInterests(state.profile?.interests ?? interests);
  const files = useMemo(() => progress?.files ?? {}, [progress]);
  const fileNames = Object.keys(files);
  const preview = useMemo(() => buildPreviewDocument(files), [files]);
  const completedLessons = state.path.filter(
    (step) => step.kind === "lesson" && state.lessons[step.lessonId]?.completed,
  ).length;
  const totalLessons = state.path.filter((step) => step.kind === "lesson").length;
  const currentStep = state.path.find((step) => step.id === state.currentStepId) ?? null;

  function resetCourse() {
    clearCourseState(browserStorage());
    setState(emptyCourseState());
    setPhase("welcome");
    setAgeRange(null);
    setInterests([]);
    setPlacementAnswers({});
    setExerciseResults([]);
    setQuizAnswers({});
    setQuizResults([]);
    setPromptToCode("");
    setCodeToPrompt("");
    setExplanation(null);
    setConsoleLines([]);
  }

  function beginCourse() {
    if (!ageRange || interests.length === 0) return;
    const answers = PLACEMENT_QUESTIONS.map((question) => ({
      questionId: question.id,
      choiceIndex: placementAnswers[question.id] ?? -1,
    }));
    const next = startCourse({ ageRange, interests }, answers);
    setState(openStep(next, next.path[0]?.id ?? ""));
    setPhase("course");
    setActiveFile("index.html");
  }

  if (!hydrated) {
    return (
      <div className="max-w-5xl mx-auto w-full min-w-0 pt-28 pb-16 text-sm text-muted-foreground">
        Loading the course from this device…
      </div>
    );
  }

  if (phase !== "course") {
    return (
      <div className="max-w-3xl mx-auto w-full min-w-0 pt-28 pb-16 space-y-6">
        <div className="space-y-2">
          <Badge variant="outline" className="gap-1.5">
            <BookOpenIcon className="size-3.5" />
            Omnivibe Learn
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight">Build a first website, step by step</h1>
          <p className="text-muted-foreground">
            This course uses reviewed lessons for HTML, CSS, JavaScript, and checking AI output.
            Progress stays in this browser. It does not ask for a name, email, or exact age.
          </p>
        </div>

        {phase === "welcome" && (
          <Card>
            <CardHeader>
              <CardTitle>Before you start</CardTitle>
              <CardDescription>
                You will pick an age range and interests, then take a short placement quiz. The path
                can change later if a quiz or exercise shows a topic needs more practice.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                <li>No account is required for this demo.</li>
                <li>No paid AI service or API key is required.</li>
                <li>Generated explanations are labeled and cached on this device.</li>
              </ul>
              <Button onClick={() => setPhase("age")}>Start placement</Button>
            </CardContent>
          </Card>
        )}

        {phase === "age" && (
          <Card>
            <CardHeader>
              <CardTitle>Choose an age range</CardTitle>
              <CardDescription>This only changes wording and pacing. It is not stored on a server.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {AGE_RANGES.map((range) => (
                  <Button
                    key={range}
                    variant={ageRange === range ? "default" : "outline"}
                    onClick={() => setAgeRange(range)}
                  >
                    {AGE_RANGE_LABELS[range]}
                  </Button>
                ))}
              </div>
              <Button disabled={!ageRange} onClick={() => setPhase("interests")}>
                Continue
              </Button>
            </CardContent>
          </Card>
        )}

        {phase === "interests" && (
          <Card>
            <CardHeader>
              <CardTitle>What examples do you like?</CardTitle>
              <CardDescription>Pick one or more. Lessons will use those examples.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map((interest) => {
                  const selected = interests.includes(interest);
                  return (
                    <Button
                      key={interest}
                      variant={selected ? "default" : "outline"}
                      onClick={() =>
                        setInterests((current) =>
                          selected ? current.filter((item) => item !== interest) : [...current, interest],
                        )
                      }
                    >
                      {INTEREST_LABELS[interest]}
                    </Button>
                  );
                })}
              </div>
              <Button disabled={interests.length === 0} onClick={() => setPhase("placement")}>
                Continue to the quiz
              </Button>
            </CardContent>
          </Card>
        )}

        {phase === "placement" && (
          <Card>
            <CardHeader>
              <CardTitle>Short placement quiz</CardTitle>
              <CardDescription>
                Answer from what you already know. A lower score starts earlier. A higher score can skip
                some first HTML steps.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {PLACEMENT_QUESTIONS.map((question, index) => (
                <div key={question.id} className="space-y-2">
                  <p className="font-medium">
                    {index + 1}. {question.prompt}
                  </p>
                  <div className="grid gap-2">
                    {question.choices.map((choice, choiceIndex) => (
                      <Button
                        key={choice}
                        variant={placementAnswers[question.id] === choiceIndex ? "default" : "outline"}
                        className="justify-start h-auto py-2 whitespace-normal"
                        onClick={() =>
                          setPlacementAnswers((current) => ({ ...current, [question.id]: choiceIndex }))
                        }
                      >
                        {choice}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
              <Button
                disabled={PLACEMENT_QUESTIONS.some((question) => placementAnswers[question.id] === undefined)}
                onClick={beginCourse}
              >
                Build my path
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto w-full min-w-0 overflow-x-hidden pt-28 pb-16 space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Badge variant="outline">Omnivibe Learn</Badge>
          <h1 className="text-2xl font-semibold tracking-tight">Your website course</h1>
          <p className="text-sm text-muted-foreground">
            Examples use {theme.subject}. Progress is saved only in this browser.
          </p>
        </div>
        <Button variant="outline" onClick={resetCourse}>
          <RotateCcwIcon />
          Reset this device
        </Button>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>
            {completedLessons} of {totalLessons} lessons complete
          </span>
          <span>
            Placement score {state.placement?.score ?? 0}/{state.placement?.total ?? 0}
          </span>
        </div>
        <Progress value={totalLessons === 0 ? 0 : (completedLessons / totalLessons) * 100} />
      </div>

      {state.completedAt && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2Icon className="size-5 text-primary" />
              Path complete
            </CardTitle>
            <CardDescription>
              You finished the planned lessons on this device. You can reopen any lesson and keep editing
              the files.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="h-fit min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Your path</CardTitle>
            <CardDescription>The path can add review or practice after quizzes and mistakes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {state.path.map((step) => {
              const stepLesson = getLesson(step.lessonId);
              const done =
                step.kind === "lesson"
                  ? Boolean(state.lessons[step.lessonId]?.completed)
                  : false;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setState((current) => openStep(current, step.id));
                    setExerciseResults([]);
                    setQuizResults([]);
                    setPromptResults([]);
                    setCodePromptResults([]);
                    setExplanation(null);
                    setActiveFile("index.html");
                  }}
                  className={cn(
                    "w-full rounded-md border px-3 py-2 text-left text-sm",
                    state.currentStepId === step.id ? "border-primary bg-primary/10" : "hover:bg-muted",
                  )}
                >
                  <div className="font-medium">
                    {step.kind === "lesson" ? stepLesson.title : `${step.kind}: ${stepLesson.title}`}
                  </div>
                  <div className="text-xs text-muted-foreground break-words">{done ? "Complete" : step.reason}</div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {lesson && progress && state.profile && (
          <div className="min-w-0 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{lesson.title}</CardTitle>
                <CardDescription>
                  {currentStep?.kind === "review"
                    ? "Review step. Re-read the notes, then retry the checks."
                    : currentStep?.kind === "practice"
                      ? "Practice step. Use the hints and try the exercise again."
                      : pickAgeCopy(state.profile.ageRange, lesson.summary)}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-md border bg-muted/40 p-3 text-sm whitespace-pre-wrap">
                  <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Reviewed lesson
                  </div>
                  {pickAgeCopy(state.profile.ageRange, lesson.reviewedExplanation)}
                </div>
                <p className="text-xs text-muted-foreground">{lesson.reviewNotes}</p>
                {(currentStep?.kind === "review" || currentStep?.kind === "practice") && (
                  <ul className="text-sm list-disc pl-5 text-muted-foreground">
                    {lesson.hints.map((hint) => (
                      <li key={hint}>{hint}</li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle className="text-base">Editable files</CardTitle>
                  <CardDescription>Change the starter files, then check the preview.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {fileNames.map((name) => (
                      <Button
                        key={name}
                        size="sm"
                        variant={activeFile === name ? "default" : "outline"}
                        onClick={() => setActiveFile(name)}
                      >
                        {name}
                      </Button>
                    ))}
                  </div>
                  <Textarea
                    value={files[activeFile] ?? ""}
                    onChange={(event) => {
                      const nextFiles = { ...files, [activeFile]: event.target.value };
                      setState((current) => updateLessonFiles(current, lesson.id, nextFiles));
                    }}
                    spellCheck={false}
                    className="field-sizing-fixed min-h-[280px] w-full max-w-full overflow-x-auto font-mono text-xs whitespace-pre"
                  />
                </CardContent>
              </Card>

              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle className="text-base">Live preview</CardTitle>
                  <CardDescription>The preview runs in a sandboxed frame on this page.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <iframe
                    title="Lesson preview"
                    sandbox="allow-scripts"
                    srcDoc={preview}
                    className="h-[280px] w-full max-w-full rounded-md border bg-white"
                  />
                  <div className="min-h-16 max-w-full overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted/40 p-2 font-mono text-xs">
                    {consoleLines.length === 0 ? "Preview console is empty." : consoleLines.join("\n")}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{lesson.exercise.title}</CardTitle>
                <CardDescription>{pickAgeCopy(state.profile.ageRange, lesson.exercise.instructions)}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  onClick={() => {
                    const result = checkExercise(state, lesson.id);
                    setState(result.state);
                    setExerciseResults(result.report.results);
                  }}
                >
                  Check exercise
                </Button>
                <CheckList results={exerciseResults} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Lesson quiz</CardTitle>
                <CardDescription>A score below 60% adds a review step. A mixed score adds practice.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {lesson.quiz.map((question) => (
                  <div key={question.id} className="space-y-2">
                    <p className="font-medium text-sm">{question.prompt}</p>
                    <div className="grid gap-2">
                      {question.choices.map((choice, choiceIndex) => (
                        <Button
                          key={choice}
                          variant={quizAnswers[question.id] === choiceIndex ? "default" : "outline"}
                          className="justify-start h-auto py-2 whitespace-normal"
                          onClick={() =>
                            setQuizAnswers((current) => ({ ...current, [question.id]: choiceIndex }))
                          }
                        >
                          {choice}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
                <Button
                  disabled={lesson.quiz.some((question) => quizAnswers[question.id] === undefined)}
                  onClick={() => {
                    const result = submitQuiz(state, lesson.id, quizAnswers);
                    setState(result.state);
                    setQuizResults(result.report.results);
                  }}
                >
                  Submit quiz
                </Button>
                <CheckList results={quizResults} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Prompt to code</CardTitle>
                <CardDescription>{lesson.promptToCode.goal}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Reviewed sample prompt: {lesson.promptToCode.samplePrompt}
                </p>
                <Textarea
                  value={promptToCode}
                  onChange={(event) => setPromptToCode(event.target.value)}
                  placeholder="Write a prompt that asks for the change, then edit the files to match."
                />
                <Button
                  onClick={() => {
                    const result = submitPromptToCode(state, lesson.id, promptToCode);
                    setState(result.state);
                    setPromptResults([...result.promptReport.results, ...result.fileReport.results]);
                  }}
                >
                  Check prompt and files
                </Button>
                <CheckList results={promptResults} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Code to prompt</CardTitle>
                <CardDescription>{lesson.codeToPrompt.goal}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <pre className="max-w-full overflow-auto rounded-md border bg-muted/40 p-3 text-xs whitespace-pre-wrap break-words">
                  {lesson.codeToPrompt.code}
                </pre>
                <Textarea
                  value={codeToPrompt}
                  onChange={(event) => setCodeToPrompt(event.target.value)}
                  placeholder="Write a prompt that would rebuild this code."
                />
                <Button
                  onClick={() => {
                    const result = submitCodeToPrompt(state, lesson.id, codeToPrompt);
                    setState(result.state);
                    setCodePromptResults(result.report.results);
                  }}
                >
                  Check prompt
                </Button>
                <CheckList results={codePromptResults} />
                <p className="text-xs text-muted-foreground">
                  Reviewed sample prompt: {lesson.codeToPrompt.samplePrompt}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Optional generated explanation</CardTitle>
                <CardDescription>
                  This uses reviewed lesson notes on this device. It does not call a paid model.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  value={explainQuestion}
                  onChange={(event) => setExplainQuestion(event.target.value)}
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    const result = explainLesson(state, lesson.id, explainQuestion);
                    setState(result.state);
                    setExplanation({
                      text: result.explanation.text,
                      label: result.explanation.label,
                      fromCache: result.fromCache,
                    });
                  }}
                >
                  Explain
                </Button>
                {explanation && (
                  <div className="rounded-md border p-3 space-y-2">
                    <Badge variant="secondary">
                      {explanation.fromCache ? "Cached generated explanation" : "Generated explanation"}
                    </Badge>
                    <p className="text-xs text-muted-foreground">{explanation.label}</p>
                    <p className="text-sm whitespace-pre-wrap">{explanation.text}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex flex-wrap gap-2">
              <Button
                disabled={currentStep?.kind === "lesson" && !lessonReadyToComplete(state, lesson.id)}
                onClick={() => {
                  setState((current) => completeCurrentLesson(current));
                  setExerciseResults([]);
                  setQuizAnswers({});
                  setQuizResults([]);
                  setPromptToCode("");
                  setCodeToPrompt("");
                  setPromptResults([]);
                  setCodePromptResults([]);
                  setExplanation(null);
                }}
              >
                {currentStep?.kind === "lesson" ? "Mark lesson complete" : "Continue"}
              </Button>
              {currentStep?.kind === "lesson" && !lessonReadyToComplete(state, lesson.id) && (
                <p className="text-sm text-muted-foreground self-center">
                  Finish the exercise, quiz, and both prompt exercises to complete this lesson.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

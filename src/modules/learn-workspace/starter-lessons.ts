import type { WorkspaceFiles } from "@/modules/workspace/types";

export interface StarterLesson {
  id: string;
  order: number;
  title: string;
  level: "Beginner";
  duration: string;
  topic: "HTML" | "CSS" | "JavaScript" | "Prompt & Verify";
  summary: string;
  explanation: string[];
  tasks: string[];
  promptTip: string;
  codeToPromptExercise: string;
  initialActiveFile: string;
  files: WorkspaceFiles;
}

export const STARTER_LESSONS: StarterLesson[] = [
  {
    id: "html-first-page",
    order: 1,
    title: "Your First Web Page",
    level: "Beginner",
    duration: "5 min",
    topic: "HTML",
    summary: "Edit headings, paragraphs, and a button inside index.html to see how browsers structure content.",
    explanation: [
      "HTML gives a webpage its structure using tags like <h1>, <p>, and <button>.",
      "Every change you make here is saved in your browser automatically when you click Save or press Ctrl+S.",
      "Try editing the heading in index.html, then click Run to refresh the sandboxed preview.",
    ],
    tasks: [
      "Change the <h1> title to your own project name.",
      "Add a second <p> sentence describing what your page does.",
      "Run `ls` and `cat index.html` in the terminal below.",
    ],
    promptTip:
      "When asking an AI for HTML, specify the exact sections and tags you want: \"Create a semantic <main> card with an <h1>, one short <p>, and a <button>.\"",
    codeToPromptExercise:
      "Read index.html and write a one-sentence prompt that would ask an AI to build this exact layout from scratch.",
    initialActiveFile: "index.html",
    files: {
      "index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>My First Web Page</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <span class="tag">Lesson 1 · HTML</span>
    <h1>Hello, Web!</h1>
    <p>This page is built with plain HTML, CSS, and JavaScript right inside Omnivibe.</p>
    <button id="hello-btn" type="button">Say hello</button>
    <p id="output" class="muted"></p>
  </main>
  <script src="script.js"></script>
</body>
</html>
`,
      "styles.css": `body {
  font-family: ui-sans-serif, system-ui, sans-serif;
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f4f6fb;
  color: #111827;
}

.card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 28px;
  max-width: 420px;
  width: calc(100% - 32px);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

.tag {
  display: inline-block;
  font-size: 12px;
  font-weight: 600;
  color: #15803d;
  background: #dcfce7;
  padding: 4px 10px;
  border-radius: 999px;
}

h1 {
  margin: 14px 0 8px;
  font-size: 28px;
}

p {
  margin: 0 0 16px;
  line-height: 1.5;
  color: #374151;
}

.muted {
  margin-top: 12px;
  margin-bottom: 0;
  font-size: 14px;
  color: #15803d;
  min-height: 20px;
}

button {
  background: #16a34a;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 10px 16px;
  font-weight: 600;
  cursor: pointer;
}

button:hover {
  background: #15803d;
}
`,
      "script.js": `const button = document.getElementById("hello-btn");
const output = document.getElementById("output");

console.log("Lesson 1 loaded! Try clicking the button.");

if (button && output) {
  button.addEventListener("click", () => {
    output.textContent = "Nice! You triggered a real click event.";
    console.log("Button clicked at", new Date().toLocaleTimeString());
  });
}
`,
    },
  },
  {
    id: "css-card-layout",
    order: 2,
    title: "Style a Card with Flexbox",
    level: "Beginner",
    duration: "6 min",
    topic: "CSS",
    summary: "Use CSS Flexbox, spacing, and hover styles to arrange a responsive trio of feature cards.",
    explanation: [
      "CSS controls layout, color, typography, and spacing without changing the HTML structure.",
      "Flexbox (`display: flex; gap: 12px; flex-wrap: wrap;`) lets cards sit side-by-side on wide screens and stack cleanly on small ones.",
      "Open styles.css and tweak the accent color or gap to see immediate results in the preview.",
    ],
    tasks: [
      "Change `--accent` in styles.css to a different color (for example `#2563eb`).",
      "Increase `.grid` gap from `12px` to `20px`.",
      "Add a fourth card inside index.html.",
    ],
    promptTip:
      "Ask for CSS variables (`:root { --accent: ... }`) so themes are easy to tweak in one place instead of hunting across dozens of lines.",
    codeToPromptExercise:
      "Look at `.card:hover` in styles.css. Explain in plain English what happens when a mouse pointer moves over a card.",
    initialActiveFile: "styles.css",
    files: {
      "index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Flexbox Card Grid</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="wrap">
    <h1>Core Web Trio</h1>
    <p class="subtitle">Three languages that power every webpage.</p>
    <section class="grid">
      <article class="card">
        <h2>HTML</h2>
        <p>Defines headings, text, buttons, and page structure.</p>
      </article>
      <article class="card">
        <h2>CSS</h2>
        <p>Controls layout, colors, spacing, and animations.</p>
      </article>
      <article class="card">
        <h2>JavaScript</h2>
        <p>Handles clicks, data updates, and interactive logic.</p>
      </article>
    </section>
  </main>
</body>
</html>
`,
      "styles.css": `:root {
  --accent: #16a34a;
  --surface: #ffffff;
  --bg: #f8fafc;
}

body {
  margin: 0;
  font-family: ui-sans-serif, system-ui, sans-serif;
  background: var(--bg);
  color: #0f172a;
}

.wrap {
  max-width: 720px;
  margin: 0 auto;
  padding: 28px 16px;
}

h1 {
  margin: 0 0 6px;
  color: var(--accent);
}

.subtitle {
  margin: 0 0 20px;
  color: #475569;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.card {
  flex: 1 1 180px;
  background: var(--surface);
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.card:hover {
  transform: translateY(-2px);
  border-color: var(--accent);
}

.card h2 {
  margin: 0 0 6px;
  font-size: 16px;
}

.card p {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  color: #475569;
}
`,
    },
  },
  {
    id: "js-counter",
    order: 3,
    title: "Interactive Click Counter",
    level: "Beginner",
    duration: "7 min",
    topic: "JavaScript",
    summary: "Store a number in state, update the DOM on clicks, and run JavaScript in the sandboxed terminal.",
    explanation: [
      "Variables hold state (here, `let count = 0`). Functions update both the variable and what the user sees.",
      "You can also create a separate `math-demo.js` file and run `node math-demo.js` in the bottom terminal to test pure logic safely.",
      "All learner code runs inside an isolated iframe sandbox with no access to the server or secrets.",
    ],
    tasks: [
      "Change the increment button to add `+2` instead of `+1`.",
      "Add a `console.log` inside the reset click handler.",
      "Run `node math-demo.js` in the terminal to inspect its output.",
    ],
    promptTip:
      "When asking for JavaScript, name the edge cases: \"Don't let the counter go below 0, and disable Reset when count is already 0.\"",
    codeToPromptExercise:
      "Explain why `render()` is a separate function instead of duplicating `countEl.textContent = ...` in every event listener.",
    initialActiveFile: "script.js",
    files: {
      "index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Click Counter</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="panel">
    <h1>Counter</h1>
    <div id="count" class="count">0</div>
    <div class="actions">
      <button id="dec" type="button">-1</button>
      <button id="reset" type="button" class="secondary">Reset</button>
      <button id="inc" type="button">+1</button>
    </div>
  </main>
  <script src="script.js"></script>
</body>
</html>
`,
      "styles.css": `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f1f5f9;
  font-family: ui-sans-serif, system-ui, sans-serif;
}

.panel {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 28px;
  text-align: center;
  min-width: 260px;
}

.count {
  font-size: 56px;
  font-weight: 700;
  margin: 12px 0 20px;
  color: #16a34a;
}

.actions {
  display: flex;
  gap: 8px;
  justify-content: center;
}

button {
  border: none;
  border-radius: 10px;
  padding: 10px 14px;
  font-weight: 600;
  background: #16a34a;
  color: #fff;
  cursor: pointer;
}

button.secondary {
  background: #e2e8f0;
  color: #0f172a;
}
`,
      "script.js": `let count = 0;

const countEl = document.getElementById("count");
const incBtn = document.getElementById("inc");
const decBtn = document.getElementById("dec");
const resetBtn = document.getElementById("reset");

function render() {
  if (countEl) countEl.textContent = String(count);
  console.log("Current count:", count);
}

incBtn?.addEventListener("click", () => {
  count += 1;
  render();
});

decBtn?.addEventListener("click", () => {
  count = Math.max(0, count - 1);
  render();
});

resetBtn?.addEventListener("click", () => {
  count = 0;
  render();
});

render();
`,
      "math-demo.js": `const scores = [8, 10, 7, 9];
const total = scores.reduce((sum, n) => sum + n, 0);
const average = total / scores.length;

console.log("Scores:", scores);
console.log("Total:", total);
console.log("Average:", average);
`,
    },
  },
  {
    id: "prompt-and-verify",
    order: 4,
    title: "Debug & Verify AI Output",
    level: "Beginner",
    duration: "6 min",
    topic: "Prompt & Verify",
    summary: "Find a subtle bug in starter generated code and fix it—never trust code without running it.",
    explanation: [
      "AI tools can write working code quickly, but they sometimes introduce subtle mistakes like wrong IDs, off-by-one math, or missing empty checks.",
      "Always inspect generated code, click through the UI, and read console errors in the terminal.",
      "In this starter snippet, the greeting button does nothing because of a typo in script.js!",
    ],
    tasks: [
      "Click the button in the preview and watch what happens in the terminal.",
      "Fix the bug in script.js so clicking adds the typed name to the greeting.",
      "Handle an empty input safely (show a short hint instead of \"Hello, !\").",
    ],
    promptTip:
      "When reporting a bug to an AI, paste the exact console error message and the smallest snippet causing it.",
    codeToPromptExercise:
      "Write a concise follow-up prompt telling an AI what was wrong in script.js and asking it to add validation for blank names.",
    initialActiveFile: "script.js",
    files: {
      "index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Debug AI Output</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="box">
    <h1>Greeting App</h1>
    <div class="row">
      <input id="name-input" type="text" placeholder="Enter a name" />
      <button id="greet-btn" type="button">Greet</button>
    </div>
    <p id="greeting" class="result">Waiting for input...</p>
  </main>
  <script src="script.js"></script>
</body>
</html>
`,
      "styles.css": `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f8fafc;
  font-family: ui-sans-serif, system-ui, sans-serif;
}

.box {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 24px;
  width: min(92vw, 380px);
}

.row {
  display: flex;
  gap: 8px;
}

input {
  flex: 1;
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
}

button {
  padding: 9px 14px;
  border: none;
  border-radius: 8px;
  background: #16a34a;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.result {
  margin-top: 14px;
  font-weight: 500;
  color: #0f172a;
}
`,
      "script.js": `const input = document.getElementById("name-input");
// Bug: the HTML button id is "greet-btn", not "greet-button"!
const btn = document.getElementById("greet-button");
const output = document.getElementById("greeting");

if (!btn) {
  console.warn("Could not find #greet-button. Check index.html for the real id!");
}

btn?.addEventListener("click", () => {
  const name = input?.value.trim() ?? "";
  if (output) {
    output.textContent = "Hello, " + name + "!";
  }
});
`,
    },
  },
];

export function getStarterLesson(lessonId: string): StarterLesson {
  return STARTER_LESSONS.find((lesson) => lesson.id === lessonId) ?? STARTER_LESSONS[0];
}

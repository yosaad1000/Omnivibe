import type { AgeRange, ConceptId, Interest, QuizQuestion, ThemePack } from "../types";

export const AGE_RANGE_LABELS: Record<AgeRange, string> = {
  "8-11": "Ages 8–11",
  "12-14": "Ages 12–14",
  "15-17": "Ages 15–17",
  "18+": "Ages 18+",
};

export const INTEREST_LABELS: Record<Interest, string> = {
  games: "Games",
  art: "Art and drawing",
  music: "Music",
  sports: "Sports",
  animals: "Animals",
  science: "Science",
  stories: "Stories",
};

export const THEME_PACKS: Record<Interest, ThemePack> = {
  games: {
    interest: "games",
    subject: "your game",
    title: "My Game Page",
    accent: "#16a34a",
    creature: "pixel hero",
  },
  art: {
    interest: "art",
    subject: "your drawing",
    title: "My Art Page",
    accent: "#db2777",
    creature: "sketch pal",
  },
  music: {
    interest: "music",
    subject: "your song",
    title: "My Music Page",
    accent: "#7c3aed",
    creature: "beat buddy",
  },
  sports: {
    interest: "sports",
    subject: "your team",
    title: "My Sports Page",
    accent: "#ea580c",
    creature: "team mascot",
  },
  animals: {
    interest: "animals",
    subject: "your pet",
    title: "My Animal Page",
    accent: "#0f766e",
    creature: "friendly fox",
  },
  science: {
    interest: "science",
    subject: "your experiment",
    title: "My Science Page",
    accent: "#2563eb",
    creature: "lab robot",
  },
  stories: {
    interest: "stories",
    subject: "your story",
    title: "My Story Page",
    accent: "#b45309",
    creature: "story guide",
  },
};

export const DEFAULT_THEME = THEME_PACKS.stories;

export const PLACEMENT_QUESTIONS: QuizQuestion[] = [
  {
    id: "place-html",
    prompt: "What is HTML mainly used for?",
    choices: [
      "Describing the structure of a webpage",
      "Making a computer run faster",
      "Drawing 3D game characters",
      "Sending emails",
    ],
    answerIndex: 0,
    explanation: "HTML describes headings, paragraphs, images, and other parts of a page.",
    concept: "html-structure",
  },
  {
    id: "place-heading",
    prompt: "Which tag usually marks the main heading on a page?",
    choices: ["<p>", "<h1>", "<css>", "<click>"],
    answerIndex: 1,
    explanation: "<h1> is the main heading. <p> is a paragraph.",
    concept: "html-text",
  },
  {
    id: "place-css",
    prompt: "What does CSS mainly change?",
    choices: [
      "The look of a page, such as color and spacing",
      "The computer's password",
      "The website's domain name",
      "The files stored on a USB drive",
    ],
    answerIndex: 0,
    explanation: "CSS controls presentation: colors, fonts, spacing, and layout.",
    concept: "css-style",
  },
  {
    id: "place-selector",
    prompt: "In CSS, what does h1 { color: green; } do?",
    choices: [
      "Turns every h1 heading green",
      "Creates a new HTML page",
      "Deletes the heading",
      "Plays a sound",
    ],
    answerIndex: 0,
    explanation: "h1 is a selector. The rule sets the color of matching headings.",
    concept: "css-style",
  },
  {
    id: "place-js",
    prompt: "What can JavaScript do on a webpage?",
    choices: [
      "Respond when someone clicks a button",
      "Replace the need for HTML",
      "Print the page on paper automatically",
      "Charge a visitor's credit card by itself",
    ],
    answerIndex: 0,
    explanation: "JavaScript can listen for clicks and update the page.",
    concept: "javascript-events",
  },
  {
    id: "place-ai",
    prompt: "If an AI tool writes code for you, what should you do next?",
    choices: [
      "Read it, run it, and check that it does what you asked",
      "Paste any password the AI asks for",
      "Assume it is always correct",
      "Hide the code so nobody can review it",
    ],
    answerIndex: 0,
    explanation: "You stay responsible for checking AI output before you trust it.",
    concept: "ai-collaboration",
  },
];

export const CONCEPT_ORDER: ConceptId[] = [
  "html-structure",
  "html-text",
  "html-media",
  "css-style",
  "css-layout",
  "javascript-events",
  "project-combine",
  "ai-collaboration",
];

export function pickAgeCopy(
  ageRange: AgeRange,
  copy: { young: string; teen: string; older: string },
): string {
  if (ageRange === "8-11") return copy.young;
  if (ageRange === "12-14" || ageRange === "15-17") return copy.teen;
  return copy.older;
}

export function themeFromInterests(interests: Interest[]): ThemePack {
  const first = interests[0];
  return first ? THEME_PACKS[first] : DEFAULT_THEME;
}

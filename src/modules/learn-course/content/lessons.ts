import type { FileMap, Lesson, ThemePack } from "../types";

function page(theme: ThemePack, body: string, extraHead = ""): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${theme.title}</title>
    <link rel="stylesheet" href="styles.css" />
    ${extraHead}
  </head>
  <body>
${body}
    <script src="script.js"></script>
  </body>
</html>
`;
}

function baseCss(theme: ThemePack): string {
  return `body {
  font-family: sans-serif;
  margin: 0;
  padding: 24px;
  background: #f8fafc;
  color: #022c22;
}

h1 {
  color: ${theme.accent};
}
`;
}

function emptyJs(): string {
  return `// JavaScript for this lesson goes here.
`;
}

function files(theme: ThemePack, htmlBody: string, css?: string, js?: string): FileMap {
  return {
    "index.html": page(theme, htmlBody),
    "styles.css": css ?? baseCss(theme),
    "script.js": js ?? emptyJs(),
  };
}

export const LESSONS: Lesson[] = [
  {
    id: "html-first-page",
    title: "Your first HTML page",
    concept: "html-structure",
    estimatedMinutes: 12,
    summary: {
      young: "A webpage is a file the browser can read. HTML is the list of parts on that page.",
      teen: "HTML describes the structure of a webpage: the page shell, a title, and the content people see.",
      older: "HTML is a markup language. The browser reads tags to build the document structure.",
    },
    reviewedExplanation: {
      young: "Think of HTML as labeled boxes. <html> is the whole page. <head> holds the title. <body> holds what visitors see. Tags usually come in pairs, like <h1>Hello</h1>.",
      teen: "An HTML document starts with <!DOCTYPE html>, then <html>, <head>, and <body>. The head can set the title. The body holds visible content. Most tags have an opening tag and a closing tag.",
      older: "HTML documents are trees of elements. Doctype, html, head, and body form the skeleton. Visible content belongs in the body. Keep tags nested and closed so the browser can parse the page reliably.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <!-- Add a heading and a short sentence about ${theme.subject}. -->
    <p>This page is ready for your first HTML.</p>`,
      ),
    exercise: {
      title: "Add a heading to the page",
      instructions: {
        young: "Open index.html. Add an h1 heading about your topic and keep the paragraph.",
        teen: "In index.html, add an h1 heading for this page. Leave the paragraph in place.",
        older: "Add a single h1 in the body of index.html so the page has a clear main heading.",
      },
      checks: [
        {
          id: "has-h1",
          label: "index.html includes an h1 heading",
          file: "index.html",
          matches: "<h1[\\s>]",
        },
        {
          id: "has-body",
          label: "The page still has a body",
          file: "index.html",
          includes: ["<body"],
        },
      ],
    },
    quiz: [
      {
        id: "html-q1",
        prompt: "Where does visible page content belong?",
        choices: ["Inside <body>", "Inside <title>", "Inside a CSS file only", "Inside a comment"],
        answerIndex: 0,
        explanation: "Visitors see what you put in the body.",
        concept: "html-structure",
      },
      {
        id: "html-q2",
        prompt: "What does a closing tag usually look like?",
        choices: ["</h1>", "<h1/> only", "#h1", "close h1"],
        answerIndex: 0,
        explanation: "Closing tags use a slash, such as </h1>.",
        concept: "html-structure",
      },
    ],
    promptToCode: {
      goal: "Ask for a simple HTML page with a heading and one paragraph.",
      samplePrompt:
        "Write a short HTML page with one h1 heading and one paragraph about a friendly fox. Keep the tags closed.",
      requiredPromptIdeas: ["html", "heading", "paragraph"],
      fileChecks: [
        {
          id: "prompt-h1",
          label: "The page has an h1",
          file: "index.html",
          matches: "<h1[\\s>]",
        },
        {
          id: "prompt-p",
          label: "The page has a paragraph",
          file: "index.html",
          matches: "<p[\\s>]",
        },
      ],
    },
    codeToPrompt: {
      language: "html",
      goal: "Describe this HTML so someone else could rebuild it.",
      code: `<h1>Night Walk</h1>
<p>The friendly fox follows the lantern.</p>`,
      requiredIdeas: ["heading", "paragraph"],
      samplePrompt:
        "Create HTML with an h1 that says Night Walk and a paragraph that says The friendly fox follows the lantern.",
    },
    hints: [
      "Place the heading between the opening <body> and closing </body> tags.",
      "A heading looks like <h1>My title</h1>.",
    ],
    reviewNotes:
      "Reviewed lesson: HTML skeleton, body content, and paired tags. No live model is required.",
  },
  {
    id: "html-text-links",
    title: "Headings, paragraphs, and links",
    concept: "html-text",
    estimatedMinutes: 14,
    summary: {
      young: "Headings are titles. Paragraphs are sentences. Links take you to another page.",
      teen: "Use headings and paragraphs for text, and anchor tags for links.",
      older: "Semantic text elements and anchors make a page readable and navigable.",
    },
    reviewedExplanation: {
      young: "Use <h1> for the big title and <p> for sentences. A link uses <a href=\"https://example.com\">Visit</a>. The words between the tags are what people click.",
      teen: "h1 through h3 show heading levels. p holds paragraphs. An anchor tag needs href for the destination and link text between <a> and </a>.",
      older: "Heading rank should follow outline order. Anchors need a usable href and descriptive text. Avoid empty links.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <h1>${theme.title}</h1>
    <p>Write one paragraph about ${theme.subject}.</p>
    <!-- Add a link with an href and visible text. -->`,
      ),
    exercise: {
      title: "Add a paragraph and a link",
      instructions: {
        young: "Keep the heading. Add or edit a paragraph, then add a link that people can click.",
        teen: "Add a paragraph and an anchor with href and link text.",
        older: "Include a paragraph and a working anchor with href and non-empty text.",
      },
      checks: [
        {
          id: "has-p",
          label: "The page has a paragraph",
          file: "index.html",
          matches: "<p[\\s>]",
        },
        {
          id: "has-link",
          label: "The page has a link with href",
          file: "index.html",
          matches: "<a\\s+[^>]*href=",
        },
      ],
    },
    quiz: [
      {
        id: "text-q1",
        prompt: "Which attribute tells a link where to go?",
        choices: ["href", "color", "click", "src only"],
        answerIndex: 0,
        explanation: "href is the destination of an anchor.",
        concept: "html-text",
      },
      {
        id: "text-q2",
        prompt: "Which tag is a paragraph?",
        choices: ["<p>", "<h1>", "<link>", "<js>"],
        answerIndex: 0,
        explanation: "<p> marks a paragraph.",
        concept: "html-text",
      },
    ],
    promptToCode: {
      goal: "Ask for a heading, a paragraph, and a link.",
      samplePrompt:
        "Write HTML with an h1, one paragraph about a school concert, and a link to https://example.com with the text Learn more.",
      requiredPromptIdeas: ["heading", "paragraph", "link"],
      fileChecks: [
        {
          id: "p2c-p",
          label: "A paragraph is present",
          file: "index.html",
          matches: "<p[\\s>]",
        },
        {
          id: "p2c-a",
          label: "A link with href is present",
          file: "index.html",
          matches: "<a\\s+[^>]*href=",
        },
      ],
    },
    codeToPrompt: {
      language: "html",
      goal: "Turn this HTML into a clear prompt.",
      code: `<h1>Team Day</h1>
<p>Practice starts at four.</p>
<a href="https://example.com">Read the plan</a>`,
      requiredIdeas: ["heading", "paragraph", "link"],
      samplePrompt:
        "Make HTML with the heading Team Day, a paragraph that says Practice starts at four, and a link to https://example.com labeled Read the plan.",
    },
    hints: [
      "A link needs both href and text: <a href=\"https://example.com\">Visit</a>.",
      "Keep the heading so the page still has a title.",
    ],
    reviewNotes: "Reviewed lesson: headings, paragraphs, and anchors.",
  },
  {
    id: "html-media-lists",
    title: "Images and lists",
    concept: "html-media",
    estimatedMinutes: 14,
    summary: {
      young: "Images show pictures. Lists show items in order or as bullets.",
      teen: "Use img for pictures and ul or ol for lists of items.",
      older: "Images need alternative text. Lists group related items with li children.",
    },
    reviewedExplanation: {
      young: "An image looks like <img src=\"fox.svg\" alt=\"A friendly fox\" />. The alt text describes the picture. A bullet list uses <ul> with <li> items inside.",
      teen: "img is a void element: it uses src and alt. Lists wrap li items in ul (bullets) or ol (numbers).",
      older: "Always provide alt text. Prefer lists for grouped items instead of manual line breaks.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <h1>${theme.title}</h1>
    <p>Add a picture and a short list about ${theme.subject}.</p>
    <!-- Add an img with alt text, then a ul with at least two li items. -->`,
      ),
    exercise: {
      title: "Add an image and a list",
      instructions: {
        young: "Add an image with alt text, then a list with at least two items.",
        teen: "Add an img with src and alt, plus a ul that contains two or more li items.",
        older: "Include an image with alternative text and an unordered list of at least two items.",
      },
      checks: [
        {
          id: "has-img",
          label: "The page has an image with alt text",
          file: "index.html",
          matches: "<img\\s+[^>]*alt=",
        },
        {
          id: "has-list",
          label: "The page has a list item",
          file: "index.html",
          matches: "<li[\\s>]",
        },
      ],
    },
    quiz: [
      {
        id: "media-q1",
        prompt: "Why does an image need alt text?",
        choices: [
          "It describes the picture if the image cannot be seen",
          "It makes the file download faster",
          "It changes the image into a video",
          "It hides the picture from everyone",
        ],
        answerIndex: 0,
        explanation: "Alt text is a written description of the image.",
        concept: "html-media",
      },
      {
        id: "media-q2",
        prompt: "Which tag holds one item in a list?",
        choices: ["<li>", "<img>", "<css>", "<head>"],
        answerIndex: 0,
        explanation: "li means list item.",
        concept: "html-media",
      },
    ],
    promptToCode: {
      goal: "Ask for an image with alt text and a two-item list.",
      samplePrompt:
        "Write HTML with an image of a fox using alt text, and an unordered list with two facts about foxes.",
      requiredPromptIdeas: ["image", "alt", "list"],
      fileChecks: [
        {
          id: "p2c-img",
          label: "Image with alt text",
          file: "index.html",
          matches: "<img\\s+[^>]*alt=",
        },
        {
          id: "p2c-li",
          label: "At least one list item",
          file: "index.html",
          matches: "<li[\\s>]",
        },
      ],
    },
    codeToPrompt: {
      language: "html",
      goal: "Describe the image and list in a prompt.",
      code: `<img src="fox.svg" alt="A friendly fox" />
<ul>
  <li>Foxes can hear quiet sounds.</li>
  <li>This fox likes night walks.</li>
</ul>`,
      requiredIdeas: ["image", "alt", "list"],
      samplePrompt:
        "Add an image with src fox.svg and alt text A friendly fox, then an unordered list with two facts about foxes.",
    },
    hints: [
      "You can use a simple src such as fox.svg for this practice page.",
      "A list looks like <ul><li>First</li><li>Second</li></ul>.",
    ],
    reviewNotes: "Reviewed lesson: images with alt text and lists.",
  },
  {
    id: "css-color-type",
    title: "Color and type with CSS",
    concept: "css-style",
    estimatedMinutes: 15,
    summary: {
      young: "CSS is the paint and lettering for a page. HTML stays the structure.",
      teen: "CSS rules select elements and set properties such as color and font.",
      older: "A CSS rule pairs a selector with declarations in a declaration block.",
    },
    reviewedExplanation: {
      young: "Open styles.css. A rule looks like h1 { color: green; }. The word h1 finds the headings. color: green; paints them.",
      teen: "CSS lives in styles.css. Selectors such as body or h1 choose elements. Properties such as color, background, and font-family change appearance.",
      older: "Keep presentation in CSS. Use selectors that match the HTML, and end declarations with semicolons.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <h1>${theme.title}</h1>
    <p>Use CSS to change the colors and letters on this page about ${theme.subject}.</p>`,
        `body {
  font-family: sans-serif;
  padding: 24px;
}

/* Change the heading color and the page background. */
`,
      ),
    exercise: {
      title: "Style the heading and background",
      instructions: {
        young: "In styles.css, give the heading a color and the page a background color.",
        teen: "Add a color rule for h1 and a background color for body.",
        older: "Set an h1 color and a body background color in styles.css.",
      },
      checks: [
        {
          id: "h1-color",
          label: "styles.css sets a heading color",
          file: "styles.css",
          matches: "h1[\\s\\S]*color\\s*:",
        },
        {
          id: "body-bg",
          label: "styles.css sets a background",
          file: "styles.css",
          matches: "background",
        },
      ],
    },
    quiz: [
      {
        id: "css-q1",
        prompt: "Where do CSS rules usually go in this course?",
        choices: ["styles.css", "Inside a password field", "Only in the page title", "In a zip file name"],
        answerIndex: 0,
        explanation: "This course keeps CSS in styles.css.",
        concept: "css-style",
      },
      {
        id: "css-q2",
        prompt: "What does the selector h1 choose?",
        choices: ["Heading elements", "Only images", "The browser tab", "JavaScript files"],
        answerIndex: 0,
        explanation: "The h1 selector matches h1 elements.",
        concept: "css-style",
      },
    ],
    promptToCode: {
      goal: "Ask for CSS that colors a heading and the page background.",
      samplePrompt:
        "Write CSS that makes h1 headings green and sets the body background to a light gray.",
      requiredPromptIdeas: ["css", "color", "background"],
      fileChecks: [
        {
          id: "p2c-color",
          label: "A color rule exists",
          file: "styles.css",
          matches: "color\\s*:",
        },
        {
          id: "p2c-bg",
          label: "A background rule exists",
          file: "styles.css",
          matches: "background",
        },
      ],
    },
    codeToPrompt: {
      language: "css",
      goal: "Describe this CSS as a prompt.",
      code: `body { background: #f0fdf4; }
h1 { color: #16a34a; }`,
      requiredIdeas: ["background", "heading", "color"],
      samplePrompt:
        "Write CSS that sets the body background to light green and the h1 color to green.",
    },
    hints: [
      "A color rule can look like h1 { color: #16a34a; }.",
      "Background can go on body: body { background: #f0fdf4; }.",
    ],
    reviewNotes: "Reviewed lesson: CSS selectors, color, and background.",
  },
  {
    id: "css-boxes-layout",
    title: "Boxes and simple layout",
    concept: "css-layout",
    estimatedMinutes: 16,
    summary: {
      young: "Every part of a page sits in a box. CSS can add space inside and outside that box.",
      teen: "Padding is space inside a box. Margin is space outside. Flex can line items up in a row.",
      older: "The box model uses content, padding, border, and margin. Flexbox is a simple one-direction layout tool.",
    },
    reviewedExplanation: {
      young: "Padding is like a pillow inside a box. Margin is like a gap around the box. display: flex can put items side by side.",
      teen: "Use padding and margin to control space. A row of cards can use display: flex and gap on a parent element.",
      older: "Prefer gap with flex over spacer elements. Keep layout rules on the parent container.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <h1>${theme.title}</h1>
    <section class="cards">
      <article class="card">First idea about ${theme.subject}</article>
      <article class="card">Second idea about ${theme.subject}</article>
    </section>`,
        `${baseCss(theme)}
.card {
  border: 1px solid #cbd5e1;
}

/* Add padding to .card, then make .cards a flex row with a gap. */
`,
      ),
    exercise: {
      title: "Pad the cards and line them up",
      instructions: {
        young: "Give the cards padding, then make the cards row sit side by side.",
        teen: "Add padding to .card and use flex with a gap on .cards.",
        older: "Apply padding to .card and a flex layout with gap to .cards.",
      },
      checks: [
        {
          id: "card-padding",
          label: "Cards have padding",
          file: "styles.css",
          matches: "\\.card[\\s\\S]*padding",
        },
        {
          id: "cards-flex",
          label: "The cards group uses flex",
          file: "styles.css",
          matches: "\\.cards[\\s\\S]*display\\s*:\\s*flex",
        },
      ],
    },
    quiz: [
      {
        id: "layout-q1",
        prompt: "What is padding?",
        choices: [
          "Space inside a box, around its content",
          "A type of JavaScript click",
          "The website password",
          "A heading level",
        ],
        answerIndex: 0,
        explanation: "Padding is inside the border. Margin is outside.",
        concept: "css-layout",
      },
      {
        id: "layout-q2",
        prompt: "What can display: flex help with?",
        choices: [
          "Lining items up in a row or column",
          "Deleting HTML tags",
          "Creating a new domain",
          "Turning off the browser",
        ],
        answerIndex: 0,
        explanation: "Flexbox lays out children in one direction.",
        concept: "css-layout",
      },
    ],
    promptToCode: {
      goal: "Ask for padded cards in a flex row.",
      samplePrompt:
        "Write CSS so .card has padding and a border, and .cards uses display flex with a gap so the cards sit in a row.",
      requiredPromptIdeas: ["padding", "flex", "gap"],
      fileChecks: [
        {
          id: "p2c-pad",
          label: "Padding is present",
          file: "styles.css",
          matches: "padding",
        },
        {
          id: "p2c-flex",
          label: "Flex is present",
          file: "styles.css",
          matches: "display\\s*:\\s*flex",
        },
      ],
    },
    codeToPrompt: {
      language: "css",
      goal: "Describe this layout CSS.",
      code: `.cards { display: flex; gap: 12px; }
.card { padding: 16px; border: 1px solid #cbd5e1; }`,
      requiredIdeas: ["flex", "padding", "gap"],
      samplePrompt:
        "Make .cards a flex row with a 12px gap, and give each .card 16px of padding and a light border.",
    },
    hints: [
      "Padding belongs on .card, for example padding: 16px;.",
      "On .cards, try display: flex; gap: 12px;.",
    ],
    reviewNotes: "Reviewed lesson: padding, margin, and flex layout.",
  },
  {
    id: "javascript-clicks",
    title: "Buttons and clicks with JavaScript",
    concept: "javascript-events",
    estimatedMinutes: 16,
    summary: {
      young: "JavaScript can listen for a click and change the page.",
      teen: "Use a button, find it in JavaScript, and run code when it is clicked.",
      older: "Query an element, then attach a click listener that updates the DOM.",
    },
    reviewedExplanation: {
      young: "A button is <button id=\"hello\">Say hello</button>. In script.js you can find it and change a message when someone clicks.",
      teen: "document.querySelector finds an element. addEventListener(\"click\", ...) runs a function after a click. textContent can change the words on the page.",
      older: "Prefer addEventListener over inline handlers. Update textContent for plain text changes.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <h1>${theme.title}</h1>
    <p id="message">Press the button to update this message about ${theme.subject}.</p>
    <button id="hello">Try it</button>`,
        baseCss(theme),
        `const button = document.querySelector("#hello");
const message = document.querySelector("#message");

// Listen for a click and change message.textContent.
`,
      ),
    exercise: {
      title: "Change the message on click",
      instructions: {
        young: "In script.js, make the button change the message when it is clicked.",
        teen: "Add a click listener that updates the message text.",
        older: "Attach a click listener to the button and update #message textContent.",
      },
      checks: [
        {
          id: "has-listener",
          label: "script.js listens for a click",
          file: "script.js",
          matches: "addEventListener\\(\\s*[\"']click[\"']",
        },
        {
          id: "updates-text",
          label: "script.js updates text on the page",
          file: "script.js",
          matches: "textContent",
        },
      ],
    },
    quiz: [
      {
        id: "js-q1",
        prompt: "What does addEventListener(\"click\", ...) do?",
        choices: [
          "Runs code when the element is clicked",
          "Changes the CSS file name",
          "Creates a new HTML tag automatically",
          "Closes the browser",
        ],
        answerIndex: 0,
        explanation: "It waits for a click, then runs your function.",
        concept: "javascript-events",
      },
      {
        id: "js-q2",
        prompt: "Which property can change the words inside an element?",
        choices: ["textContent", "href only", "alt only", "DOCTYPE"],
        answerIndex: 0,
        explanation: "textContent sets the text of an element.",
        concept: "javascript-events",
      },
    ],
    promptToCode: {
      goal: "Ask for a button that changes a message.",
      samplePrompt:
        "Write JavaScript that finds the button with id hello and, when it is clicked, sets the message text to Hello from the page.",
      requiredPromptIdeas: ["button", "click", "message"],
      fileChecks: [
        {
          id: "p2c-click",
          label: "A click listener exists",
          file: "script.js",
          matches: "addEventListener\\(\\s*[\"']click[\"']",
        },
        {
          id: "p2c-text",
          label: "The script updates text",
          file: "script.js",
          matches: "textContent",
        },
      ],
    },
    codeToPrompt: {
      language: "javascript",
      goal: "Describe this click handler as a prompt.",
      code: `const button = document.querySelector("#hello");
const message = document.querySelector("#message");
button.addEventListener("click", () => {
  message.textContent = "Hello from the page.";
});`,
      requiredIdeas: ["button", "click", "message"],
      samplePrompt:
        "When the hello button is clicked, change the message text to Hello from the page.",
    },
    hints: [
      "Use button.addEventListener(\"click\", () => { ... }).",
      "Inside the listener, set message.textContent to a new sentence.",
    ],
    reviewNotes: "Reviewed lesson: buttons, click listeners, and text updates.",
  },
  {
    id: "first-website",
    title: "Build a small first website",
    concept: "project-combine",
    estimatedMinutes: 20,
    summary: {
      young: "Now you can put HTML, CSS, and JavaScript together on one small site.",
      teen: "Combine structure, style, and a click action into one personal page.",
      older: "Ship a tiny static page that uses HTML for structure, CSS for layout, and JS for one interaction.",
    },
    reviewedExplanation: {
      young: "Keep index.html for the parts, styles.css for the look, and script.js for the button. Check the preview after each change.",
      teen: "A small site still needs a heading, a paragraph, styles, and one working interaction. Change one file at a time and preview.",
      older: "Separate concerns across the three files. Verify the interaction in the preview, then re-read the code.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <h1>${theme.title}</h1>
    <p>This is a starter page about ${theme.subject}.</p>
    <button id="hello">Cheer</button>
    <p id="message">The page is waiting.</p>`,
        baseCss(theme),
        `// Make the Cheer button update #message.
`,
      ),
    exercise: {
      title: "Finish the three-file page",
      instructions: {
        young: "Keep a heading, add a background or card style, and make the button change the message.",
        teen: "Keep the h1, add a CSS background or card style, and make the button update the message.",
        older: "Retain the heading, add a visible CSS rule, and implement the button interaction.",
      },
      checks: [
        {
          id: "site-h1",
          label: "The page has a heading",
          file: "index.html",
          matches: "<h1[\\s>]",
        },
        {
          id: "site-css",
          label: "CSS includes a color or background",
          file: "styles.css",
          matches: "color|background",
        },
        {
          id: "site-js",
          label: "JavaScript handles a click",
          file: "script.js",
          matches: "addEventListener\\(\\s*[\"']click[\"']",
        },
      ],
    },
    quiz: [
      {
        id: "site-q1",
        prompt: "Which file should hold the click code in this course?",
        choices: ["script.js", "styles.css", "The browser history", "A screenshot"],
        answerIndex: 0,
        explanation: "JavaScript for this page lives in script.js.",
        concept: "project-combine",
      },
      {
        id: "site-q2",
        prompt: "What should you do after changing the code?",
        choices: [
          "Look at the preview and check that the page still works",
          "Assume the change is finished",
          "Delete the HTML file",
          "Share a password",
        ],
        answerIndex: 0,
        explanation: "Previewing is how you check your work.",
        concept: "project-combine",
      },
    ],
    promptToCode: {
      goal: "Ask for a tiny three-file page with one button action.",
      samplePrompt:
        "Create a small page with an h1, a paragraph, CSS for the heading color, and JavaScript that changes a message when a button is clicked.",
      requiredPromptIdeas: ["heading", "css", "button"],
      fileChecks: [
        {
          id: "p2c-h1",
          label: "Heading exists",
          file: "index.html",
          matches: "<h1[\\s>]",
        },
        {
          id: "p2c-click",
          label: "Click handler exists",
          file: "script.js",
          matches: "click",
        },
      ],
    },
    codeToPrompt: {
      language: "html",
      goal: "Describe the whole tiny page, not only one tag.",
      code: `<h1>Night Walk</h1>
<p id="message">The path is quiet.</p>
<button id="hello">Cheer</button>`,
      requiredIdeas: ["heading", "button", "message"],
      samplePrompt:
        "Build a page with the heading Night Walk, a message that says The path is quiet, and a Cheer button that can update the message.",
    },
    hints: [
      "Keep the three files: index.html, styles.css, and script.js.",
      "The button id is hello and the message id is message.",
    ],
    reviewNotes: "Reviewed lesson: combining HTML, CSS, and JavaScript.",
  },
  {
    id: "ai-prompt-and-code",
    title: "Working with AI: prompts and code",
    concept: "ai-collaboration",
    estimatedMinutes: 18,
    summary: {
      young: "AI can help write code, but you still read it, try it, and decide if it is right.",
      teen: "A good prompt says what to build. After AI writes code, you check it against the goal.",
      older: "Treat model output as a draft. Specify constraints, then verify behavior and safety.",
    },
    reviewedExplanation: {
      young: "Tell the helper what you want: a heading, a color, a button. Then read the code. Never paste a password or home address into a prompt.",
      teen: "A useful prompt names the files, the goal, and the limits. After you get code, run it and compare it with the request. Do not share secrets.",
      older: "Prompts should include goal, constraints, and files. Review generated code for correctness, accessibility, and leaked secrets before keeping it.",
    },
    starterFiles: (theme) =>
      files(
        theme,
        `    <h1>${theme.title}</h1>
    <p>Practice writing a clear prompt, then edit the files to match it.</p>
    <button id="hello">Check the page</button>
    <p id="message">No check yet.</p>`,
        baseCss(theme),
        `// You may add a click check after you write a prompt.
`,
      ),
    exercise: {
      title: "Keep a safe, checkable page",
      instructions: {
        young: "Keep the heading, add a short note that you checked the page, and do not write any password in the files.",
        teen: "Keep the h1, add a sentence that you reviewed the page, and do not include secrets.",
        older: "Keep the heading, add a review note in the page, and keep secrets out of the files.",
      },
      checks: [
        {
          id: "ai-h1",
          label: "The page still has a heading",
          file: "index.html",
          matches: "<h1[\\s>]",
        },
        {
          id: "ai-review",
          label: "The page includes a review or check note",
          file: "index.html",
          matches: "review|checked|check",
        },
        {
          id: "ai-no-secret",
          label: "The files do not include a password field",
          file: "index.html",
          notIncludes: ["password", "api_key", "secret"],
        },
      ],
    },
    quiz: [
      {
        id: "ai-q1",
        prompt: "What belongs in a useful coding prompt?",
        choices: [
          "The goal, the files, and any limits",
          "Your password",
          "A demand to skip checking the result",
          "Only the word please",
        ],
        answerIndex: 0,
        explanation: "Clear goals and limits make the result easier to check.",
        concept: "ai-collaboration",
      },
      {
        id: "ai-q2",
        prompt: "What should you never put in a prompt?",
        choices: [
          "Passwords or private personal details",
          "The name of the file you are editing",
          "The heading you want on the page",
          "A request to explain a line of code",
        ],
        answerIndex: 0,
        explanation: "Secrets and private details should stay out of prompts.",
        concept: "ai-collaboration",
      },
    ],
    promptToCode: {
      goal: "Write a prompt that asks for a heading and a review note, then make the files match.",
      samplePrompt:
        "Update index.html so it keeps the h1 and adds a paragraph that says I checked this page. Do not add passwords or API keys.",
      requiredPromptIdeas: ["heading", "checked", "password"],
      fileChecks: [
        {
          id: "p2c-h1",
          label: "Heading remains",
          file: "index.html",
          matches: "<h1[\\s>]",
        },
        {
          id: "p2c-check",
          label: "A check or review note is present",
          file: "index.html",
          matches: "review|checked|check",
        },
      ],
    },
    codeToPrompt: {
      language: "html",
      goal: "Write a prompt that rebuilds this page and asks for a safety check.",
      code: `<h1>My Story Page</h1>
<p>I checked this page.</p>`,
      requiredIdeas: ["heading", "checked", "password"],
      samplePrompt:
        "Create HTML with the heading My Story Page and a paragraph that says I checked this page. Do not include passwords or API keys.",
    },
    hints: [
      "Add a paragraph such as I checked this page.",
      "Leave passwords and API keys out of every file.",
    ],
    reviewNotes:
      "Reviewed lesson: prompt writing, code checking, and keeping secrets out of prompts.",
  },
];

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(
  LESSONS.map((lesson) => [lesson.id, lesson]),
);

export function getLesson(lessonId: string): Lesson {
  const lesson = LESSON_BY_ID[lessonId];
  if (!lesson) {
    throw new Error(`Unknown lesson: ${lessonId}`);
  }
  return lesson;
}

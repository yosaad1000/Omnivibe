import type { Industry, Section } from "./schema";

type Link = { label: string; href: string };

function nav(brand: string, links: Link[]): Section {
  return { item: "nav-pill", props: { brand, links } };
}

function footer(wordmark: string, address: string, note: string, links: Link[]): Section {
  return { item: "footer-big-type", props: { wordmark, address, note, links } };
}

const cafeQuiz: Section = {
  item: "quiz-game",
  props: {
    kicker: "Taste test",
    title: "Four questions, one pot",
    intro: "A short game about extraction. Miss one, read why, pour again.",
    questions: [
      {
        prompt: "What is the bloom for?",
        choices: ["Letting gas leave the grounds", "Cooling the water", "Adding sugar", "Measuring the cup"],
        answer: 0,
        explain: "Fresh coffee releases carbon dioxide. A short bloom lets that gas out so the water can extract evenly.",
      },
      {
        prompt: "A 1:16 ratio means what?",
        choices: ["1 gram of coffee to 16 of water", "16 minutes on the heat", "One shot, sixteen beans", "Sixteen percent milk"],
        answer: 0,
        explain: "The first number is coffee, the second is water. 1:16 is a classic filter cup.",
      },
      {
        prompt: "If a pour tastes sour and thin, what usually happened?",
        choices: ["It was under-extracted", "It was burnt", "The cup was too wide", "The milk split"],
        answer: 0,
        explain: "Sour and quick usually means the water did not have long enough, or the grind was too coarse.",
      },
      {
        prompt: "Why grind just before brewing?",
        choices: ["Aroma leaves ground coffee fast", "Whole beans cannot get wet", "The grinder heats the water", "Filters need dust"],
        answer: 0,
        explain: "Most of the smell you want is volatile. Grinding at the last minute keeps it in the cup.",
      },
    ],
  },
};

const spaceQuiz: Section = {
  item: "quiz-game",
  props: {
    kicker: "Play the idea",
    title: "Orbit, in four tries",
    intro: "Answer, then read the line under the choice. The score is an excuse to replay.",
    questions: [
      {
        prompt: "What is an orbit, really?",
        choices: ["Falling, and missing the ground", "A circle drawn in space", "The planet pushing back", "An engine that never stops"],
        answer: 0,
        explain: "Sideways speed is high enough that the surface curves away as the body falls.",
      },
      {
        prompt: "A satellite in low orbit slows down. Then what?",
        choices: ["It drops closer", "It jumps higher", "It hangs still", "It turns around"],
        answer: 0,
        explain: "Less speed means the fall wins. The path tightens toward the planet.",
      },
      {
        prompt: "Why do astronauts feel weightless?",
        choices: ["They are falling with the ship", "Gravity stops in space", "The ship cancels mass", "The air holds them"],
        answer: 0,
        explain: "Gravity is still there. The ship and the people fall together, so nothing presses on their feet.",
      },
      {
        prompt: "Which burn raises an orbit?",
        choices: ["A forward boost", "A backward boost", "Opening a hatch", "Spinning faster"],
        answer: 0,
        explain: "A forward burn adds energy. The far side of the path lifts.",
      },
    ],
  },
};

export function sectionsFor(industry: Industry, name: string, topic: "coffee" | "space" | "design" | "motion"): Section[] {
  if (industry === "cafe") return cafe(name);
  if (industry === "portfolio") return portfolio(name);
  if (industry === "studio") return studio(name);
  if (industry === "education") return education(name, topic === "coffee" ? cafeQuiz : spaceQuiz);
  return generic(name);
}

export function sectionById(id: Section["item"], industry: Industry, name: string, topic: "coffee" | "space" | "design" | "motion"): Section | null {
  if (id === "quiz-game") return topic === "coffee" ? cafeQuiz : spaceQuiz;
  return sectionsFor(industry, name, topic).find((section) => section.item === id) ?? fallback(id, name);
}

function fallback(id: Section["item"], name: string): Section | null {
  const found = generic(name).find((section) => section.item === id);
  return found ?? null;
}

function cafe(name: string): Section[] {
  return [
    nav(name, [
      { label: "Menu", href: "#menu" },
      { label: "Story", href: "#story" },
      { label: "Visit", href: "#visit" },
    ]),
    {
      item: "hero-split-reveal",
      props: {
        eyebrow: "Small batch, daily",
        headline: "Slow mornings,\nstrong coffee",
        subhead: `${name} pours a short menu from beans roasted down the street. Stay while the cup stays warm.`,
        cta: "See the menu",
        ctaHref: "#menu",
        aside: "From first light. The window seat is first come, and laptops close at eleven.",
      },
    },
    { item: "marquee-text", props: { text: `Single origin  /  Small batch  /  Oat milk  /  ${name}` } },
    {
      item: "scroll-story",
      props: {
        kicker: "From the mill",
        title: "Three things,\ndone slowly",
        steps: [
          { title: "Bean", body: "Lots small enough to taste. This month is a washed coffee from Huila, floral and cocoa." },
          { title: "Roast", body: "Light enough to keep the fruit, developed enough to taste like caramel when it cools." },
          { title: "Pour", body: "One to sixteen, a steady kettle, and a cup that is still hot when it reaches the counter." },
        ],
      },
    },
    {
      item: "menu-cards",
      props: {
        kicker: "On the bar",
        title: "The short menu",
        items: [
          { name: "Flat white", detail: "Steamed tight, two shots.", meta: "4.50" },
          { name: "Oat cortado", detail: "Short, sweet, roasted sugar.", meta: "4.00" },
          { name: "Filter", detail: "A rotating single origin.", meta: "3.50" },
          { name: "Cardamom bun", detail: "Laminated, still warm.", meta: "3.75" },
        ],
      },
    },
    {
      item: "gallery-hover",
      props: {
        kicker: "The room",
        title: "Light, wood, and the pass",
        items: [
          { title: "The bar", caption: "Maple, a little worn.", tone: "#c4562a" },
          { title: "Window seat", caption: "Morning, from the east.", tone: "#ead7c3" },
          { title: "Roaster", caption: "In the room, not hidden.", tone: "#3c241c" },
          { title: "Pastry", caption: "Butter, cardamom, salt.", tone: "#f3e6d4" },
        ],
      },
    },
    {
      item: "testimonials-row",
      props: {
        kicker: "Regulars",
        title: "What people stay for",
        quotes: [
          { quote: "I come for the filter and stay because nobody rushes the table.", name: "Mina Alvarez", role: "Tuesday regular" },
          { quote: "The bun is the reason I cross town.", name: "Jon Park", role: "Baker, off duty" },
          { quote: "It tastes like someone paid attention.", name: "Ade Ellis", role: "Neighbor" },
        ],
      },
    },
    {
      item: "cta-band",
      props: {
        headline: "Come in while the pot is fresh.",
        body: `${name} is a counter, six stools, and whatever the roast decided this morning.`,
        cta: "Find the counter",
        ctaHref: "#footer",
      },
    },
    footer(name, "12 Mill Lane", "Open from 7. Closed Monday.", [
      { label: "Menu", href: "#menu" },
      { label: "Story", href: "#story" },
      { label: "Visit", href: "#visit" },
    ]),
  ];
}

function portfolio(name: string): Section[] {
  return [
    nav(name, [
      { label: "Work", href: "#work" },
      { label: "Notes", href: "#notes" },
      { label: "Contact", href: "#visit" },
    ]),
    {
      item: "hero-split-reveal",
      props: {
        eyebrow: "Independent designer",
        headline: "Type, pace,\nand a point of view",
        subhead: `${name} designs identities and sites for small cultural teams. Quiet, until the page needs to move.`,
        cta: "See the work",
        ctaHref: "#work",
        aside: "Open for a winter collaboration. Based wherever the brief is sharpest.",
      },
    },
    {
      item: "stat-strip",
      props: {
        stats: [
          { value: "14", label: "Identities" },
          { value: "9", label: "Sites shipped" },
          { value: "6yr", label: "Independent" },
        ],
      },
    },
    {
      item: "feature-bento",
      props: {
        kicker: "Selected",
        title: "A few recent briefs",
        tiles: [
          { title: "Harbor Press", body: "A publisher's site with a reading rhythm instead of a hero carousel.", size: "lg" },
          { title: "Atelier Sol", body: "Identity and a storefront that stays out of the way.", size: "sm" },
          { title: "Field Notes", body: "An editorial system for a year-long residency.", size: "sm" },
          { title: "North Room", body: "Exhibition titles that behave like posters.", size: "sm" },
        ],
      },
    },
    {
      item: "gallery-hover",
      props: {
        kicker: "Studies",
        title: "Frames from the archive",
        items: [
          { title: "Poster", caption: "Ink on a warm ground.", tone: "#1c1a17" },
          { title: "Type test", caption: "A serif at display size.", tone: "#9a3412" },
          { title: "Binding", caption: "Cloth, thread, a title.", tone: "#efeae2" },
          { title: "Still", caption: "The object, not the mock.", tone: "#c8b8a4" },
        ],
      },
    },
    {
      item: "testimonials-row",
      props: {
        kicker: "Notes",
        title: "From the people who shipped it",
        quotes: [
          { quote: "The homepage feels like a sequence, not a stack of boxes.", name: "Helena Cho", role: "Harbor Press" },
          { quote: "Nothing is there for decoration. It feels edited.", name: "Marc Ibarra", role: "Atelier Sol" },
          { quote: "Readers stay longer. I think the type is why.", name: "Priya Raman", role: "Field Notes" },
        ],
      },
    },
    {
      item: "cta-band",
      props: {
        headline: "Bring a brief, not a moodboard.",
        body: "A paragraph about the audience is enough to start a conversation with " + name + ".",
        cta: "Write to the studio",
        ctaHref: "#footer",
      },
    },
    footer(name, "Lisbon / remote", "New work from January.", [
      { label: "Work", href: "#work" },
      { label: "Notes", href: "#notes" },
      { label: "Contact", href: "#visit" },
    ]),
  ];
}

function studio(name: string): Section[] {
  return [
    nav(name, [
      { label: "Services", href: "#services" },
      { label: "Scene", href: "#scene" },
      { label: "Pricing", href: "#pricing" },
    ]),
    {
      item: "hero-split-reveal",
      props: {
        eyebrow: "Motion studio",
        headline: "Movement\nwith a job to do",
        subhead: `${name} designs animated sites and titles for teams tired of pages that sit still.`,
        cta: "Start a brief",
        ctaHref: "#visit",
        aside: "One producer, two designers. No retainer we do not believe in.",
      },
    },
    { item: "marquee-text", props: { text: `Titles  /  Launches  /  Scroll with intent  /  ${name}` } },
    {
      item: "feature-bento",
      props: {
        kicker: "Services",
        title: "What we actually make",
        tiles: [
          { title: "Launch films", body: "Ten to thirty seconds, built to be replayed without sound.", size: "lg" },
          { title: "Site direction", body: "Sections, motion, and the system underneath.", size: "sm" },
          { title: "One object", body: "A single lit solid. Never a gimmick scene.", size: "sm" },
          { title: "Titles", body: "Openings for talks, reels, and product films.", size: "sm" },
        ],
      },
    },
    {
      item: "scene-orb",
      props: {
        kicker: "Studio light",
        title: "One object, turning",
        caption: "A study, not a tour of the solar system. On a phone it rests as a poster.",
      },
    },
    {
      item: "pricing-stack",
      props: {
        kicker: "Engagements",
        title: "Three ways to begin",
        plans: [
          { name: "Sketch", price: "2.4k", detail: "A direction and a homepage.", featured: false, features: ["Two rounds", "One hero", "A written system"] },
          { name: "Site", price: "7.5k", detail: "A full page, handed off as code.", featured: true, features: ["Motion pass", "Mobile cut", "Source files"] },
          { name: "Partner", price: "14k", detail: "The site plus the titles around a launch.", featured: false, features: ["Film and page", "Shared reviews", "Launch week"] },
        ],
      },
    },
    {
      item: "cta-band",
      props: {
        headline: "Tell us what should move.",
        body: "A paragraph about the audience is enough. We will answer with a shape, not a deck.",
        cta: "Send a brief",
        ctaHref: "#footer",
      },
    },
    footer(name, "Studio 4, Northline", "Replies within two working days.", [
      { label: "Services", href: "#services" },
      { label: "Pricing", href: "#pricing" },
      { label: "Visit", href: "#visit" },
    ]),
  ];
}

function education(name: string, quiz: Section): Section[] {
  return [
    nav(name, [
      { label: "Lesson", href: "#story" },
      { label: "Play", href: "#play" },
      { label: "Start", href: "#visit" },
    ]),
    {
      item: "hero-split-reveal",
      props: {
        eyebrow: "A twenty-minute class",
        headline: "Learn it,\nthen play it",
        subhead: `${name} is a short lesson and a quiz you can finish before the bell. No accounts.`,
        cta: "Start the quiz",
        ctaHref: "#play",
        aside: "Works on the class tablet. The explanation matters more than the score.",
      },
    },
    {
      item: "stat-strip",
      props: {
        stats: [
          { value: "4", label: "Questions" },
          { value: "20m", label: "A period" },
          { value: "1", label: "Class set" },
        ],
      },
    },
    quiz.item === "quiz-game" && quiz.props.kicker === "Taste test"
      ? {
          item: "scroll-story",
          props: {
            kicker: "The idea",
            title: "Extraction\nis just contact",
            steps: [
              { title: "Bloom", body: "Hot water hits fresh grounds and gas leaves. Give it half a minute." },
              { title: "Ratio", body: "One part coffee, sixteen parts water, is a filter cup you can trust." },
              { title: "Taste", body: "Sour usually means too little contact. Bitter usually means too much." },
            ],
          },
        }
      : {
          item: "scroll-story",
          props: {
            kicker: "The idea",
            title: "An orbit is\na falling trick",
            steps: [
              { title: "Fall", body: "An orbit is a body falling toward a planet and missing the ground." },
              { title: "Speed", body: "Too slow and it drops. Too fast and the path stops being a loop." },
              { title: "Again", body: "The same fall, repeated, is a year, a day, or a class period." },
            ],
          },
        },
    quiz,
    {
      item: "feature-bento",
      props: {
        kicker: "In the room",
        title: "Built for one period",
        tiles: [
          { title: "Play it", body: "Four questions. An explanation sits under every answer, right or wrong.", size: "lg" },
          { title: "No shame", body: "You can run it again. The point is the sentence you read.", size: "sm" },
          { title: "Talk it", body: "The lesson beside the quiz is the whole theory.", size: "sm" },
          { title: "Stop on time", body: "It is designed to end before the bell, not after homework.", size: "sm" },
        ],
      },
    },
    {
      item: "cta-band",
      props: {
        headline: "Put it on the class screen.",
        body: `${name} does not need logins. Open the quiz, read the misses out loud, play once more.`,
        cta: "Jump to the quiz",
        ctaHref: "#play",
      },
    },
    footer(name, "Room 12", "A free period activity. Replay as needed.", [
      { label: "Lesson", href: "#story" },
      { label: "Play", href: "#play" },
      { label: "Start", href: "#visit" },
    ]),
  ];
}

function generic(name: string): Section[] {
  return [
    nav(name, [
      { label: "Work", href: "#services" },
      { label: "Pricing", href: "#pricing" },
      { label: "Visit", href: "#visit" },
    ]),
    {
      item: "hero-split-reveal",
      props: {
        eyebrow: "A moving page",
        headline: "A page with\na pulse",
        subhead: `${name} is a starting point with type, motion, and a point of view. Edit the words, keep the rhythm.`,
        cta: "Look around",
        ctaHref: "#services",
        aside: "Built from a library of sections, not a blank app template.",
      },
    },
    {
      item: "feature-bento",
      props: {
        kicker: "Inside",
        title: "What this page holds",
        tiles: [
          { title: "A hero", body: "Display type that arrives, then gets out of the way.", size: "lg" },
          { title: "Proof", body: "A few lines from people, not a wall of logos.", size: "sm" },
          { title: "An offer", body: "Plans you can rewrite in one pass.", size: "sm" },
          { title: "A close", body: "One invitation, then the name set huge.", size: "sm" },
        ],
      },
    },
    { item: "marquee-text", props: { text: `Type  /  Motion  /  A point of view  /  ${name}` } },
    {
      item: "pricing-stack",
      props: {
        kicker: "Offer",
        title: "Start smaller than you think",
        plans: [
          { name: "Look", price: "0", detail: "Read the page. Steal the rhythm.", featured: false, features: ["Public page", "No account", "One sitting"] },
          { name: "Make", price: "1:1", detail: "A working session on the real brief.", featured: true, features: ["Your words", "One direction", "A follow-up"] },
          { name: "Ship", price: "Full", detail: "The page, exported, in your repo.", featured: false, features: ["Source", "Theme", "Handoff"] },
        ],
      },
    },
    {
      item: "testimonials-row",
      props: {
        kicker: "Notes",
        title: "The bar for the first version",
        quotes: [
          { quote: "It should feel designed before anyone customizes a color.", name: "Studio note", role: "Internal" },
          { quote: "Motion has to survive a phone and a person who prefers less of it.", name: "Review", role: "Checklist" },
        ],
      },
    },
    {
      item: "cta-band",
      props: {
        headline: "Say what the page is for.",
        body: "A cafe, a portfolio, a studio, or a class. The next pass can be more specific.",
        cta: "Start again",
        ctaHref: "#top",
      },
    },
    footer(name, "Everywhere", "Replace this note with a real address.", [
      { label: "Work", href: "#services" },
      { label: "Pricing", href: "#pricing" },
      { label: "Visit", href: "#visit" },
    ]),
  ];
}

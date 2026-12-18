export const PROJECT_TEMPLATES = [
  {
    emoji: "🚀",
    title: "3D SaaS Launch",
    category: "SaaS",
    description: "Floating orbital core, layered glass UI rings, and interactive theme switching.",
    prompt:
      "Build an end-to-end 3D SaaS launch website for a fictional developer platform called OrbitStack. Feature an interactive procedural 3D orbital core with glowing glass rings, floating satellite nodes, studio key/rim lighting, OrbitControls, and pointer parallax. Include interactive controls to switch 3D accent color themes and toggle wireframe mode, plus sticky navbar, feature bento grid, interactive workflow timeline, pricing tiers, FAQ accordion, CTA section, and footer with smooth Framer Motion scroll reveals.",
  },
  {
    emoji: "🎧",
    title: "3D Product Showcase",
    category: "Product",
    description: "Sculpted studio hardware model with finish switcher and camera angle presets.",
    prompt:
      "Build an interactive 3D product showcase website for a flagship fictional studio headphone or spatial audio speaker called Forma One. Build the product entirely with procedural Three.js geometry (brushed aluminum arcs, matte cushions/chassis, acoustic grille rings, subtle emissive indicator). Add live controls for finish colorways (Obsidian, Silver, Emerald, Sand), camera angle presets (Hero, Detail, Top), exploded-view toggle, smooth OrbitControls with damped zoom, acoustic specs section, comparison table, pre-order drawer modal, and footer.",
  },
  {
    emoji: "🎨",
    title: "3D Creative Studio",
    category: "Studio",
    description: "Kinetic sculptural centerpiece with moody lighting presets and case study grid.",
    prompt:
      "Build a bold, editorial 3D creative studio website for a digital design practice called Monoform. Create a kinetic procedural 3D sculpture in the hero made of interlocking metallic torus knots, beveled monoliths, and drifting ambient sparkles with dramatic studio lighting. Add a lighting mood toggle (Studio Light, Emerald Night, Warm Sunset), interactive OrbitControls, selected works modal showcase, capabilities breakdown, studio process steps, project inquiry form with validation, and minimal footer.",
  },
  {
    emoji: "🪐",
    title: "3D Interactive Portfolio",
    category: "Portfolio",
    description: "Personal spatial playground with floating skill polyhedra and filterable work.",
    prompt:
      "Build an interactive 3D developer and designer portfolio website for a fictional creative engineer named Maya Chen. Feature a calm, interactive 3D centerpiece of floating geometric polyhedra connected by fine orbital rings that respond to pointer movement and click-to-focus. Include filterable project cards with detail dialogs, an interactive skills constellation section, career timeline, downloadable-style resume modal, contact form with validation, dark-compatible styling, and Framer Motion transitions.",
  },
  {
    emoji: "🏛️",
    title: "3D Spatial Architecture",
    category: "Architecture",
    description: "Layered architectural pavilion massing model with day/night sun angle slider.",
    prompt:
      "Build a refined 3D spatial architecture website for a fictional architectural studio called Atelier North. Generate a procedural 3D modernist pavilion with cantilevered slabs, recessed glass volumes, vertical timber louvers, terraced plaza, and soft contact shadows. Add an interactive sunlight angle / time-of-day slider (Morning, Noon, Dusk, Night) that dynamically moves the directional light and sky tint, plus camera presets (Exterior, Courtyard, Aerial), material palette showcase, project specs, studio manifesto, and consultation booking form.",
  },
  {
    emoji: "⚡",
    title: "3D Tech Startup",
    category: "Startup",
    description: "Procedural neural lattice and data stream scene with animated roadmap sections.",
    prompt:
      "Build a high-contrast 3D tech startup landing page for a fictional spatial AI infrastructure company called VectorMesh. Create a procedural 3D lattice sphere and pulsing energy nodes with delicate wireframe shells, subtle instanced particles, and smooth mouse-reactive parallax. Include interactive controls for lattice density/rotation speed and color mode, modular architecture overview, interactive API snippet tabs, security highlights, honest early-access waitlist form with validation, and crisp responsive footer.",
  },
] as const;

export const BUILDER_FEATURES = [
  {
    title: "Real Procedural 3D Scenes",
    description:
      "Generates Three.js, React Three Fiber, and Drei compositions with studio lighting and zero broken external model links.",
  },
  {
    title: "Interactive Controls Built In",
    description:
      "Creates OrbitControls, pointer parallax, lighting moods, camera presets, and Framer Motion scroll choreography.",
  },
  {
    title: "Safe SSR & WebGL Fallback",
    description:
      "Enforces client-only dynamic mounting, WebGL detection, and error boundaries so generated sites render reliably.",
  },
  {
    title: "Live Preview & Source Export",
    description:
      "Inspect every generated file in-browser, preview live in an E2B sandbox, and export the full project as a ZIP on Pro.",
  },
] as const;

# Omnivibe

Omnivibe turns a prompt into an animated website. A planner picks sections from a library of original components, and plain code assembles the page. The free-form coding agent runs only when the plan asks for something the library does not have.

Visitors can open the home page, pricing, gallery, and sample sites without an account. Signing in is required to generate a project.

## How a generation works

1. **Plan.** Starter prompts (the buttons on the home page) are planned locally, with no model call. Other prompts use one short completion on a cheap model (`PLANNER_MODEL`, default `claude-haiku-4-5`, max 3500 output tokens). The model sees a catalog card for each section, not the source.
2. **Validate.** Item ids, props, a single 3D scene, and a motion budget are checked. One retry goes back to the model with the errors. If that fails, a local recipe still produces a page.
3. **Assemble.** Registry files are copied into a Next.js project and `app/page.tsx` is written from the spec. Follow-up edits receive the previous spec, so they do not start from an empty project.
4. **Preview.** The saved spec renders at `/preview/[fragmentId]`. That URL does not depend on a live sandbox. Publish creates `/p/[slug]`. Export downloads a zip of the project files from `/api/export/[projectId]`.
5. **Gaps.** If the plan lists a custom section, the existing agent fills only that gap inside an E2B sandbox. Registry-only generations do not start a sandbox.

Credits are 10 per 30 days on the free plan and 100 on Pro. A generation that fails, or a follow-up that does not change the site, refunds the credit. The refund is recorded once per Inngest event so retries do not double it.

## Registry

Components live in `src/registry/components` and are the source of truth. Git can review them, the app can render them, and the assembler can copy the same files into an export. The database stores the chosen spec and the generated files on each project, not the component source. A Postgres table would need a migration for every visual tweak and still could not typecheck the TSX.

Sections: navigation, split hero, marquee, scroll story, tilt cards, gallery, bento, stats, pricing, quotes, quiz, one 3D solid, closing band, big-type footer. Cursor glow and a curtain wipe are global. Themes are token sets (colors and two fonts) in `src/registry/themes.ts`. Components read those CSS variables, so one palette reskins a page.

The components are original. Magic UI is MIT if you adapt from it later; keep its notice. Do not copy React Bits or Aceternity into this registry.

GSAP is used as generated code, which the GSAP standard license allows. Do not add a visual timeline editor. Motion, Lenis, Three.js, and React Three Fiber are MIT.

## Scripts

```bash
npm run dev
npm run test
npm run typecheck
npm run build
```

Apply the new migration before generating:

```bash
npx prisma migrate deploy
```

## Environment

Existing keys still apply: `DATABASE_URL`, Clerk keys, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `ANTHROPIC_API_KEY`, `E2B_API_KEY`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | For open-ended prompts and custom sections | Starter prompts work without it |
| `E2B_API_KEY` | Only for custom sections and the Sandbox button | Registry previews do not need it |
| `E2B_TEMPLATE` | No | Defaults to `yosaad1000/vibe-nextjs-test3` |
| `PLANNER_MODEL` | No | Defaults to `claude-haiku-4-5` |
| `NEXT_PUBLIC_APP_URL` | No | Baked into exported pages as the badge link. Defaults to `/` |

After pulling this change, rebuild the E2B template so new sandboxes already contain the animation libraries. Until you do, a custom-section run installs them once per new sandbox.

```bash
cd sandbox-templates/nextjs
npx e2b template build
```

If the template name changes, set `E2B_TEMPLATE` to the new name. The Inngest app id is still `my-app`, so the existing app keeps syncing.

Set the Clerk Billing plan text to the same limits the app enforces: 10 free generations and 100 Pro generations per 30 days.

## What is not in this version

Vector search over the registry, a screenshot critic, hosting exports on your own CDN, and custom domains. The catalog is small enough to sit in the planner prompt. Previews are rendered by this Next app, and the zip is the take-home.

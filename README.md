# LUMINCA — Personalised Study Planning & Prioritisation MVP

> **One-Line MVP Scope**: Students add subjects, topics, topic confidence, academic tasks, and available study time to receive a deterministic, prioritised daily study plan stored directly in the browser.

## Quick Links
- **Live MVP Link**: *Not yet deployed to a public URL* — deployment config is ready ([vercel.json](file:///Users/rochnasharma/LUMINCA/vercel.json), [netlify.toml](file:///Users/rochnasharma/LUMINCA/netlify.toml)); Vercel/Netlify CLIs and external deployment authentication are unavailable in this local environment.
- **GitHub Repository**: https://github.com/rochnasharma/LUMINCA-Project
- **Product Brief**: [PRODUCT_BRIEF.md](file:///Users/rochnasharma/LUMINCA/PRODUCT_BRIEF.md)
- **Implementation Plan**: [IMPLEMENTATION_PLAN.md](file:///Users/rochnasharma/LUMINCA/IMPLEMENTATION_PLAN.md)
- **Build Log**: [BUILD_LOG.md](file:///Users/rochnasharma/LUMINCA/BUILD_LOG.md)
- **Feature Checklist**: [FEATURE_CHECKLIST.md](file:///Users/rochnasharma/LUMINCA/FEATURE_CHECKLIST.md)
- **Design Specification**: [design.md](file:///Users/rochnasharma/LUMINCA/design.md)
- **Application Flow**: [flow.md](file:///Users/rochnasharma/LUMINCA/flow.md)

---

## Core Architecture, Tech Stack & Features
- **Authoritative User Journey**: `Landing Page (Get Started) → Optional Sign-In ("Skip for now") → Dashboard → Subjects & Topics → Academic Tasks (KPI summary, importance filters & search) → Daily Plan (available minutes → prioritised sequence)`
- **Technology Used**: Vite (`6.4.6`), React (`19.1.0`), TypeScript (`5.8.3`), Tailwind CSS (`4.3.5` / `@tailwindcss/vite`), `lucide-react`, minimal `shadcn/ui` primitives, `ReactDrops` (`LiquidGlassLogo`, `LiquidGlassOrb`, `SoapBubbleMaterial` in `light` theme, `ChromaticButton`, `TopographicFlow`), and browser `localStorage`.
- **Visual Theme**: Warm cream canvas (`#FAF8F4`), soft alabaster sidebar (`#F4F1EA`), crisp white elevated cards (`#FFFFFF`), and pastel Mint/Lavender/Sky/Buttercream highlights extracted from the LUMINCA design template ([reference/new-theme-tokens.md](file:///Users/rochnasharma/LUMINCA/reference/new-theme-tokens.md)).
- **Must-Have 1 — Subjects, Topics & Confidence**: Add and edit subjects, group topics under subjects, and rate confidence (`Low`, `Medium`, `High`).
- **Must-Have 2 — Academic Tasks**: Create, edit, and delete `Assignment`, `Quiz`, and `Study Task` items linked directly to a subject (`subjectId`), with calendar due date, estimated minutes, and `Low` / `Medium` / `High` importance.
- **Must-Have 3 — Daily Prioritisation Engine**: Deterministic `40/25/25/10` scoring across deadline urgency, importance, subject topic confidence, and duration fit, strictly guaranteeing `totalAllocatedMinutes <= availableMinutes`.
- **Visual Layers**:
  1. `LiquidGlassLogo` pure-black once-per-tab-session introduction (`public/logo.svg`).
  2. `LiquidGlassOrb` dashboard hero status indicator (`idle` / `thinking` / `success` / `error`, zero microphone permissions).
  3. `SoapBubbleMaterial` (`Bubble UI`) shared across left-side navigation, brand container, storage card, and left-column triggers, paired with `#0C162E` midnight-navy content cards.
- **Persistence**: Local-first browser `localStorage` (`luminca.v1.subjects`, `luminca.v1.tasks`, `luminca.v1.plan`) with safe recovery for corrupt/null payloads and deleted-task plan reconciliation.

---

## Local Development & Verification Commands
```bash
npm install          # Install dependencies
npm run dev          # Start local dev server (http://127.0.0.1:5173/)
npm test             # Run deterministic Node test suite (src/__tests__/*.test.ts)
npm run typecheck    # Run strict TypeScript check (tsc -b --noEmit)
npm run build        # Build production bundle into dist/
npm run preview      # Preview production bundle locally
```

---

## Deployment Procedure (Vercel or Netlify)

### Option A — Deploy to Vercel
1. Ensure repository is pushed on `main` (`https://github.com/rochnasharma/LUMINCA-Project`).
2. Import the repository at `https://vercel.com/new` (or run `npx vercel --prod` locally when authenticated).
3. [vercel.json](file:///Users/rochnasharma/LUMINCA/vercel.json) configures `framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, and SPA rewrite fallback excluding `/assets/*` and `/logo.svg`.
4. No environment variables or secrets are required (`localStorage` runs client-side on the deployed origin).

### Option B — Deploy to Netlify
1. Connect the GitHub repository in Netlify (or run `npx netlify deploy --prod --dir=dist`).
2. [netlify.toml](file:///Users/rochnasharma/LUMINCA/netlify.toml) sets `command = "npm run build"`, `publish = "dist"`, and `/* -> /index.html (200)` SPA fallback.
3. No server functions or secrets are needed.

---

## Two-Minute Demonstration Recording Outline
*(Script for recording the end-to-end MVP demo; no fake recording has been claimed or attached.)*

1. **0:00–0:15 — Launch & Identity**: Open LUMINCA cleanly in a fresh tab (`LiquidGlassLogo` pure-black entrance transitions into `Dashboard`), briefly pointing out the three empty workflow cards and `LiquidGlassOrb`.
2. **0:15–0:45 — Subjects, Topics & Confidence**: Open `Subjects & Topics`, add two subjects (`Linear Algebra`, `Computer Networks`), add topics (`Eigenvalues` with `Low` confidence, `Matrix Multiplication` with `High` confidence, `TCP Congestion Control` with `Medium` confidence).
3. **0:45–1:15 — Academic Tasks**: Open `Academic Tasks`, add an `Assignment` (High importance, tomorrow), a `Quiz` (Medium importance, 2 days out), and a `Study Task` (Low importance, 8 days out), showing deadline badges and subject tags.
4. **1:15–1:40 — Daily Plan Generation**: Open `Daily Plan`, enter `120` minutes, click `Generate Daily Plan`, observe `LiquidGlassOrb` transition and inspect the priority order, transparent factor badges, `90 / 120 min` budget bar, and unscheduled-task explanation.
5. **1:40–2:00 — Persistence Verification**: Reload the browser tab (`Cmd/Ctrl + R`) to show the intro skips in-session, confirm all subjects/topics/tasks/plan persist from `localStorage`, and regenerate the plan directly from saved data.

---

## Hallway Test Script & Recording Sheet
*(Prepared for a real participant unfamiliar with LUMINCA. **Status: Not yet completed** — do not fill in results until observed live.)*

### Pre-Test Setup
- Start from a cleared `localStorage` tab on LUMINCA (`Dashboard`).
- Ensure at least one subject exists *or* observe whether the participant finds `Subjects & Topics` naturally when `Tasks` prompts them.
- Moderator rule: Read the prompt neutrally without pointing at buttons or hints.

### Participant Prompt
> "Imagine you are a college student preparing for coursework tonight. Using LUMINCA, please add a subject and a topic with your confidence level, add an academic task with a due date and duration, and generate a daily study plan for the time you have today."

### Observation Log *(To Be Recorded Live)*
| Observation Item | Recorded Note |
|---|---|
| Participant familiarity / date | *Pending real participant* |
| Where did they hesitate? | *Not yet observed* |
| What was confusing (labels, forms, navigation)? | *Not yet observed* |
| Did they complete adding a task + generating a plan unassisted? | *Not yet tested* |
| Recommended follow-up refinement | *Pending observation* |

---

## Final Must-Have Feature Status Summary
- **Must-Have 1 — Subjects, Topics & Confidence**: **Done** (`src/lib/subjects.ts`, `SubjectsView.tsx`, `subjects.test.ts`, `qa-user-journey.test.ts`).
- **Must-Have 2 — Academic Tasks with Due Dates, Duration & Importance**: **Done** (`src/lib/tasks.ts`, `TasksView.tsx`, `tasks.test.ts`, `qa-user-journey.test.ts`).
- **Must-Have 3 — Available Study Time & Prioritised Daily Plan**: **Done** (`src/lib/planner.ts`, `DailyPlanView.tsx`, `planner.test.ts`, `qa-user-journey.test.ts`).
- **Browser UI Screenshots / Cloud Live URL / Hallway Execution**: **Partial** — automated test suites, TypeScript check, production build, and local preview asset checks pass; live Chrome DevTools inspection (`DevToolsActivePort` ENOENT), external Vercel/Netlify publish, and participant hallway testing remain to be run externally.
- **v2 Should-Have / Won't-Have Extras**: **Cut** per `LUMINCA-Rochna.pdf` MVP scope.

# LUMINCA — Implementation Plan

> **Authoritative Scope**: Strictly limited to the three Must-have groups in `LUMINCA-Rochna.pdf`. No backend, no authentication, no external database, no fake AI, and no v2 Should-have/Could-have features.

---

## 1. Architecture Overview
LUMINCA is a client-side single-page React + TypeScript application built with Vite and Tailwind CSS v4, persisted exclusively in browser `localStorage`.

### Planned Project File Structure
```text
/Users/rochnasharma/LUMINCA
├── PRODUCT_BRIEF.md
├── IMPLEMENTATION_PLAN.md
├── BUILD_LOG.md
├── FEATURE_CHECKLIST.md
├── README.md                      # Submission overview, demo outline, deploy guide & hallway script
├── design.md
├── flow.md
├── netlify.toml                   # Netlify build/publish & SPA fallback configuration
├── vercel.json                    # Vercel Vite build & SPA fallback rewrite configuration
├── public/
│   └── logo.svg                   # LUMINCA vector emblem for LiquidGlassLogo intro
├── reference/                     # Design research tokens, animation study, shortlist & screenshots
└── src/
    ├── main.tsx
    ├── App.tsx                    # Top-level state orchestration, orb feedback & directional view transitions
    ├── index.css                  # Midnight-navy theme tokens, glass card & motion primitives
    ├── types/
    │   └── study.ts               # Domain interfaces (Subject, Topic, AcademicTask, DailyPlan)
    ├── lib/
    │   ├── utils.ts               # Tailwind class merge helper
    │   ├── storage.ts             # Versioned localStorage persistence (luminca.v1.*)
    │   ├── subjects.ts            # Pure subject & topic CRUD + validation helpers
    │   ├── tasks.ts               # Pure academic task CRUD + validation helpers
    │   ├── planner.ts             # Deterministic prioritisation & time-cap allocator
    │   ├── intro.ts               # Session-scoped intro tracking & reduced-motion check
    │   └── bubble-material.ts     # Shared SoapBubbleMaterial presets & override resolver
    ├── components/
    │   ├── intro/
    │   │   └── LogoIntroOverlay.tsx # Pure-black once-per-tab-session LiquidGlassLogo intro
    │   ├── layout/
    │   │   └── AppShell.tsx       # Responsive left rail / top / bottom nav with shared SoapBubbleMaterial
    │   ├── soap-bubble/           # Official ReactDrops Bubble UI components, WebGL renderer & shaders
    │   ├── ui/                    # Minimal shadcn/ui primitives (button, card, badge)
    │   ├── views/
    │   │   ├── DashboardView.tsx  # Hero with LiquidGlassOrb, workflow cards & Today's Priority Overview
    │   │   ├── SubjectsView.tsx   # Must-Have 1: Subjects, topics & Low/Medium/High confidence
    │   │   ├── TasksView.tsx      # Must-Have 2: Subject-linked tasks, due dates, duration & importance
    │   │   └── DailyPlanView.tsx  # Must-Have 3: Available minutes input & ordered daily plan
    │   ├── liquid-glass-logo*.{ts,tsx} # LiquidGlassLogo WebGL component & optical renderer
    │   ├── liquid-glass-orb.{ts,tsx}   # LiquidGlassOrb WebGL component & state feedback renderer
    │   ├── topographic-flow.tsx   # Selective ReactDrops ambient midnight-blue contour backdrop
    │   └── chromatic-button.tsx   # Selective ReactDrops primary CTA button
    └── __tests__/                 # Deterministic tests (subjects, tasks, planner, storage, intro/orb, bubble UI, QA journey)
```

*(Three coordinated visual layers: Liquid Glass Logo opening experience, Liquid Glass Orb hero status, and shared Bubble UI left-side navigation/controls alongside clean midnight-navy glass content cards.)*

---

## 2. Data Architecture (`src/types/study.ts`)

```ts
export type ConfidenceLevel = 'Low' | 'Medium' | 'High';
export type ImportanceLevel = 'Low' | 'Medium' | 'High';
export type TaskType = 'Assignment' | 'Quiz' | 'Study Task';
export type AppView = 'dashboard' | 'subjects' | 'tasks' | 'plan';

export interface Topic {
  id: string;
  name: string;
  confidence: ConfidenceLevel;
}

export interface Subject {
  id: string;
  name: string;
  topics: Topic[];
}

export interface AcademicTask {
  id: string;
  title: string;
  subjectId: string; // Linked strictly to Subject (NO topicId relationship)
  type: TaskType;
  dueDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  importance: ImportanceLevel;
}

export interface PlannedStudyItem {
  taskId: string;
  rank: number;
  allocatedMinutes: number;
  priorityScore: number; // 0–100 normalised deterministic score
  breakdown: {
    urgency: number;      // 0–40
    importance: number;   // 0–25
    confidence: number;   // 0–25
    durationFit: number;  // 0–10
  };
  reasons: string[];
}

export interface UnscheduledTask {
  taskId: string;
  reason: string;
}

export interface DailyPlan {
  availableMinutes: number;
  generatedAt: string | null;
  items: PlannedStudyItem[];
  unscheduledTasks: UnscheduledTask[];
  totalAllocatedMinutes: number;
}
```

### Data Relationships & `localStorage` Keys
- `Subject (1) ──▶ Topic[] (embedded)`: Deleting a subject removes its embedded topics atomically with zero orphan records.
- `Subject (1) ──< AcademicTask (N)`: Each `AcademicTask` references `subjectId` only—**no `topicId` field exists**, matching the authoritative assignment requirement.
- **Persistence (`src/lib/storage.ts`)**:
  - `luminca.v1.subjects` → `Subject[]`
  - `luminca.v1.tasks` → `AcademicTask[]`
  - `luminca.v1.plan` → `DailyPlan`
  - Note: Milestone 1's placeholder flat `topics` key (`luminca.v1.topics`) will be simplified into `luminca.v1.subjects` at the start of Milestone 2.

---

## 3. Deterministic Prioritisation Architecture (`src/lib/planner.ts`)

Every task $t$ associated with subject $S_t$ is scored transparently on a **100-point normalised scale** using four weighted factors summing to `1.00`:

| Factor | Weight | Max Points | Normalised Scoring Rule |
|---|---:|---:|---|
| **1. Deadline Urgency ($U$)** | `0.40` | `40` | Calendar days $d = \text{dueDate} - \text{today}$:<br>• Overdue ($d < 0$): `1.00` (`40`)<br>• Due today ($d = 0$): `0.88` (`35.2`)<br>• Due tomorrow ($d = 1$): `0.78` (`31.2`)<br>• 2–3 days ($2 \le d \le 3$): `0.65` (`26`)<br>• 4–7 days ($4 \le d \le 7$): `0.45` (`18`)<br>• 8–14 days ($8 \le d \le 14$): `0.25` (`10`)<br>• >14 days ($d > 14$): `0.10` (`4`) |
| **2. Task Importance ($I$)** | `0.25` | `25` | • `High`: `1.00` (`25`)<br>• `Medium`: `0.60` (`15`)<br>• `Low`: `0.25` (`6.25`) |
| **3. Subject Topic Confidence ($C$)** | `0.25` | `25` | Computed across all `topics` inside $S_t$ (`Low` need = `1.00`, `Medium` = `0.50`, `High` = `0.15`):<br>$C = 0.60 \cdot \max(\text{need}) + 0.40 \cdot \text{mean}(\text{need})$.<br>If $S_t$ has 0 topics: neutral `0.50` (`12.5`). |
| **4. Estimated Duration Fit ($D$)** | `0.10` | `10` | Relative to `availableMinutes` ($A > 0$):<br>• $m \le 0.5 A$: `1.00` (`10`)<br>• $m \le A$: `0.60` (`6`)<br>• $m > A$: `0.00` (`0`) |

$$\text{priorityScore}(t) = \text{round}_1(40 U + 25 I + 25 C + 10 D)$$

### How Topic Confidence Contributes Without `topicId`
Because academic tasks link strictly to subjects (`subjectId`), `C` aggregates the confidence profile of the topics belonging to that subject. Using `0.60 * maxNeed + 0.40 * meanNeed` ensures that even a single `Low`-confidence topic raises urgency for tasks in that subject, while subjects with mostly `High`-confidence topics rank lower when deadlines and importance are equal.

### Deterministic Tie-Breaking Order
When two tasks produce the same `priorityScore`:
1. Higher `priorityScore` first.
2. Earlier `dueDate` (`YYYY-MM-DD` ascending) first.
3. Higher `importance` (`High > Medium > Low`) first.
4. Shorter `estimatedMinutes` first (fits tighter daily windows).
5. Lexical `title` ascending, then `id` ascending.

### Time-Cap & Non-Fitting Task Handling
- **Strict Invariant**: $\sum \text{allocatedMinutes} \le \text{availableMinutes}$ always holds.
- Tasks are scanned in sorted priority order with `remaining = availableMinutes`:
  - If `task.estimatedMinutes <= remaining`: add to `items` with sequential `rank`, `allocatedMinutes = task.estimatedMinutes`, and decrement `remaining`.
  - If `task.estimatedMinutes > remaining`: place in `unscheduledTasks` with a clear explanation (e.g., `"Requires 60 min; 35 min remaining"` or `"Exceeds 45 min daily budget"`) and continue scanning lower-ranked tasks so shorter high-value tasks can still fill remaining time cleanly without partial-task splitting.

---

## 4. Milestones, Tasks & Acceptance Criteria

### Milestone 1 — Project Foundation, Docs & Responsive Shell *(Completed)*
- **Deliverables**: 6 docs, GitHub remote (`rochnasharma/LUMINCA-Project`), Vite + React + TypeScript + Tailwind v4 + shadcn/ui + ReactDrops setup, dark-navy responsive shell (`1440px`, `768px`, `390px`).
- **Status**: `typecheck` & `build` passed and pushed (`0bc1388`); live Chrome screenshots pending remote debugging activation.

### Milestone 2 — Subjects, Topics & Confidence *(Must-Have Group 1 — Implemented & Unit-Verified)*
- **Tasks**:
  - Aligned `src/types/study.ts` and `src/lib/storage.ts` to nested `Subject.topics` (`Low` / `Medium` / `High`).
  - Implemented `src/lib/subjects.ts` (add/edit subject, add/edit topic, set topic confidence, blank/duplicate validation).
  - Built interactive `SubjectsView.tsx` and wired live `localStorage` persistence into `App.tsx` and `DashboardView.tsx`.
- **Acceptance Criteria**:
  - Student can add & edit subjects, add/edit topics under a subject, and assign `Low` / `Medium` / `High` confidence.
  - Refreshing the browser preserves all subjects, topics, and confidence levels in `localStorage`.
  - Verified via `src/__tests__/subjects.test.ts` (3/3 passing), `npm run typecheck`, and `npm run build` (browser UI click-through awaits Chrome remote debugging).

### Milestone 3 — Academic Tasks with Due Dates *(Must-Have Group 2 — Implemented & Unit-Verified)*
- **Tasks**:
  - Implemented `src/lib/tasks.ts` (add/edit/delete tasks with `title`, `subjectId`, `type`, `dueDate`, `estimatedMinutes`, `importance`; positive integer minute validation; calendar-date validation; duplicate submission check; deadline status helpers).
  - Built interactive `TasksView.tsx` (empty guard directing to Subjects when 0 subjects exist, subject dropdown with zero `topicId` field, past-due warning, inline edit form, inline delete confirmation, deadline-sorted task cards).
  - Wired `tasks` state & `saveTasks` persistence into `src/App.tsx` and validated `loadTasks()` in `src/lib/storage.ts`.
- **Acceptance Criteria**:
  - Student can add/edit/delete `Assignment`, `Quiz`, and `Study Task` entries linked strictly to a subject, with due date, estimated minutes, and `Low` / `Medium` / `High` importance.
  - Refreshing the browser preserves all tasks in `localStorage`.
  - Verified via `src/__tests__/tasks.test.ts` (4/4 task tests, 7/7 suite total passing), `npm run typecheck`, and `npm run build` (interactive Chrome browser check awaits remote debugging).

### Milestone 4 — Deterministic Daily Prioritisation Engine *(Must-Have Group 3 — Implemented & Unit-Verified)*
- **Tasks**:
  - Implemented deterministic `40/25/25/10` scoring, tie-breaking, and strict non-exceeding allocation in `src/lib/planner.ts` (with test-first acceptance specs in `src/__tests__/planner.test.ts`).
  - Built interactive `DailyPlanView.tsx` (available minutes input + presets, prominent `ChromaticButton` plan trigger, time budget progress summary, highlighted Rank #1 study activity, transparent factor breakdown, and unscheduled tasks explanation).
  - Surfaced top scheduled priority blocks on `DashboardView.tsx` and wired `saveDailyPlan`/`loadDailyPlan` in `src/App.tsx`.
- **Acceptance Criteria**:
  - Entering available minutes and generating a plan produces a deterministic ordered sequence prioritising deadline urgency, importance, subject topic confidence, and duration suitability.
  - `totalAllocatedMinutes <= availableMinutes` is verified across `30`, `60`, `120`, `0`, and empty/oversized edge cases (`13/13` tests passing, `tsc` & `vite build` clean).
  - Available minutes and generated plan persist across browser refreshes.

### Milestone 5 — localStorage & End-to-End Integration *(Implemented & Integration-Tested)*
- **Tasks**:
  - Hardened `src/lib/storage.ts` (`loadSubjects`, `loadTasks`, `loadDailyPlan`, `reconcilePlanWithTasks`, boolean write results) against invalid JSON, null/primitive payloads, invalid enum values, non-finite numbers, quota write failures, and deleted-task plan drift.
  - Wired storage warning banner and deleted-task plan reconciliation in `src/App.tsx`, plus orphaned-subject fallback in `src/components/views/TasksView.tsx`.
  - Added `src/__tests__/integration.test.ts` verifying the complete journey (`Subjects → Topics/Confidence → Tasks → Plan → Refresh → Regenerate`), malformed storage recovery, quota errors, and plan reconciliation.
- **Acceptance Criteria**:
  - All `16/16` unit and integration tests pass (`npm test`), `npm run typecheck` passes (`0` errors), and `npm run build` produces `dist/` cleanly. (Live Chrome console/viewport walkthrough remains pending Chrome remote debugging activation.)

---

## 5. Test Strategy
1. **Type & Build Gate (Every Milestone)**: `npm run typecheck` (`tsc -b --noEmit`) and `npm run build` (`vite build`).
2. **Deterministic Unit Tests (`node --test` / Vitest)**:
   - *Milestone 2*: Subject/topic creation, editing, deletion, duplicate/empty rejection, confidence updates, and `localStorage` round-trip parsing/fallback.
   - *Milestone 3*: Task validation (`estimatedMinutes > 0`, required `subjectId`, valid `dueDate`), CRUD operations, and subject-deletion cleanup.
   - *Milestone 4*: Urgency ordering (overdue > today > future), importance ordering, low-confidence subject boost without `topicId`, tie-breakers, lookahead packing when a high-score task exceeds remaining time, and strict invariant `totalAllocatedMinutes <= availableMinutes`.
3. **UI & Persistence Verification (Milestones 2–5)**: Interactive flow across `Dashboard`, `Subjects`, `Tasks`, and `Daily Plan`, browser reload persistence verification, and viewport checks at `1440px`, `768px`, and `390px`.

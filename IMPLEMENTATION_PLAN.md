# LUMINCA — Implementation Plan

## Architecture Overview
LUMINCA is a client-side single-page React + TypeScript application built with Vite and Tailwind CSS, backed exclusively by browser `localStorage`.

### Core Domain Model (`src/types/study.ts`)
```ts
export type ConfidenceLevel = 'low' | 'medium' | 'high';
export type ImportanceLevel = 'low' | 'medium' | 'high';
export type TaskType = 'assignment' | 'quiz' | 'study';

export interface Subject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
  confidence: ConfidenceLevel;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicTask {
  id: string;
  title: string;
  subjectId: string; // Associated directly with a Subject (no topicId)
  type: TaskType;
  dueDate: string; // ISO calendar date YYYY-MM-DD
  estimatedMinutes: number;
  importance: ImportanceLevel;
  createdAt: string;
  updatedAt: string;
}

export interface PlannedStudyItem {
  taskId: string;
  rank: number;
  allocatedMinutes: number;
  priorityScore: number;
  reasons: string[];
}

export interface DailyPlanState {
  availableMinutes: number;
  generatedAt: string | null;
  items: PlannedStudyItem[];
  unscheduledTaskIds: string[];
  totalAllocatedMinutes: number;
}
```

### Persistence Layer (`src/lib/storage.ts`)
- Keys namespaced under `luminca.v1.*` in `window.localStorage`:
  - `luminca.v1.subjects`
  - `luminca.v1.topics`
  - `luminca.v1.tasks`
  - `luminca.v1.plan`
- Defensive JSON parsing with schema validation and safe fallback to empty state if corrupted or unavailable.
- No network calls, no external database, no authentication.

### Deterministic Prioritisation Engine (`src/lib/planner.ts` — Milestone 4)
1. **Deadline Urgency**: Computes calendar day difference between `dueDate` and today (`overdue > due today > 1–2 days > 3–5 days > 6+ days`).
2. **Task Importance**: Maps `high > medium > low`.
3. **Topic Confidence Pressure**: Inspects topics belonging to the task's `subjectId`. Subjects containing `low` confidence topics receive a higher priority boost than subjects whose topics are `medium` or `high`, ensuring weak academic areas surface early.
4. **Estimated Duration & Time Cap**: Sorts candidate tasks by deterministic composite score (breaking ties by earliest due date, importance, then shorter duration) and greedily schedules items while strictly enforcing `totalAllocatedMinutes <= availableMinutes`.

---

## Milestones

### Milestone 1 — Documentation, Toolchain & App Shell (Current)
- Verify compatible Node.js LTS runtime and initialize Git remote (`rochnasharma/LUMINCA-Project`).
- Create all six specification and tracking documents.
- Scaffold Vite + React + TypeScript + Tailwind CSS + minimal shadcn/ui + selective ReactDrops components.
- Implement responsive dark navy & midnight-blue shell (`Dashboard`, `Subjects`, `Tasks`, `Daily Plan`) with clean empty states.
- Verify TypeScript compilation, production build, and screenshots at `1440px`, `768px`, and `390px`.

### Milestone 2 — Subjects, Topics & Confidence (Must-have Group 1)
- Implement `Subjects` screen & state store with `localStorage` persistence.
- Add and edit subjects; add, edit, and delete topics under each subject; set `Low` / `Medium` / `High` confidence per topic.
- Input validation, duplicate/empty-name guards, and interactive verification.

### Milestone 3 — Academic Tasks with Due Dates (Must-have Group 2)
- Implement `Tasks` screen & state store with `localStorage` persistence.
- Add, edit, and delete tasks (`Assignment`, `Quiz`, `Study Task`) associated strictly with a subject, with due date, estimated minutes, and importance (`Low` / `Medium` / `High`).
- Guard against missing subjects (clear guidance to add a subject first) and invalid dates/durations.

### Milestone 4 — Available Time & Daily Plan Generator (Must-have Group 3)
- Implement deterministic prioritisation algorithm in `src/lib/planner.ts` with unit tests.
- Implement `Daily Plan` screen allowing entry of available study time in minutes and generating an ordered study plan that never exceeds available minutes.
- Surface top priorities on `Dashboard` once generated.

### Milestone 5 — Polish, Persistence & Deployment Verification
- End-to-end journey verification across browser refreshes (`localStorage`), empty/edge states, responsive breakpoints, accessibility/contrast review, and final production build verification.

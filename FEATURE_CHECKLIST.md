# LUMINCA — Feature Checklist

> **Status Policy**: Every Must-have requirement remains `Pending` until its implementation and verification tests have been completed and observed.

## 1. Milestone 1 — Foundation & App Shell
| Item | Requirement | Status | Verification Evidence |
|---|---|---|---|
| M1-01 | Documentation suite (`PRODUCT_BRIEF.md`, `IMPLEMENTATION_PLAN.md`, `BUILD_LOG.md`, `FEATURE_CHECKLIST.md`, `design.md`, `flow.md`) | Done | Verified present in `/Users/rochnasharma/LUMINCA` |
| M1-02 | Vite + React + TypeScript + Tailwind CSS + minimal shadcn/ui + ReactDrops setup | Done | `npm run typecheck` (0 errors) and `npm run build` passed after storage/dashboard refinement |
| M1-03 | Responsive dark navy / midnight-blue shell (`1440px`, `768px`, `390px`) | Pending | Dev server running at `http://127.0.0.1:5173/`; automated Chrome console/screenshots blocked on Chrome remote debugging (`DevToolsActivePort` missing) |

## 2. Must-Have Group 1 — Subjects, Topics & Confidence
| ID | Requirement | Status | Verification Evidence |
|---|---|---|---|
| MH1-01 | Add a new subject | Done | Implemented in `src/lib/subjects.ts` & `SubjectsView.tsx`; verified in `src/__tests__/subjects.test.ts` |
| MH1-02 | Edit an existing subject | Done | Implemented in `updateSubjectName` & `SubjectsView.tsx`; duplicate/empty guards verified in `subjects.test.ts` |
| MH1-03 | Add topics under a specific subject | Done | Implemented in `addTopicToSubject`, `updateTopicName` & `SubjectsView.tsx`; verified grouped under subjects in `subjects.test.ts` |
| MH1-04 | Assign `Low`, `Medium`, or `High` confidence to each topic | Done | Implemented in `updateTopicConfidence` & `SubjectsView.tsx` segmented selector + badges; verified in `subjects.test.ts` |
| MH1-05 | Persist subjects, topics, and confidence in `localStorage` | Done | Wired `saveSubjects` in `App.tsx` & `src/lib/storage.ts`; round-trip verified in `subjects.test.ts` |

## 3. Must-Have Group 2 — Academic Tasks with Due Dates
| ID | Requirement | Status | Verification Evidence |
|---|---|---|---|
| MH2-01 | Add academic tasks with type (`Assignment`, `Quiz`, `Study Task`) | Done | Implemented in `src/lib/tasks.ts` & `TasksView.tsx`; verified in `src/__tests__/tasks.test.ts` |
| MH2-02 | Select associated subject directly (no topic relation on tasks) | Done | `TasksView.tsx` binds `subjectId` from `subjects` with zero `topicId`; verified in `tasks.test.ts` |
| MH2-03 | Enter task due date | Done | Calendar date validation & past-due handling (`getDeadlineInfo`) verified in `tasks.test.ts` |
| MH2-04 | Enter estimated study duration in minutes | Done | Positive integer validation & display verified in `tasks.test.ts` |
| MH2-05 | Set task importance (`Low`, `Medium`, `High`) | Done | Segmented selector & badges implemented in `TasksView.tsx`; verified in `tasks.test.ts` |
| MH2-06 | Persist academic tasks in `localStorage` | Done | Wired `saveTasks` in `App.tsx` & validated `loadTasks()` in `storage.ts`; round-trip verified in `tasks.test.ts` |

## 4. Must-Have Group 3 — Available Time & Daily Plan
| ID | Requirement | Status | Verification Evidence |
|---|---|---|---|
| MH3-01 | Enter available study time in minutes | Done | Validated input + quick presets (`30`, `60`, `90`, `120`m) in `DailyPlanView.tsx` & `validateAvailableMinutes` in `planner.test.ts` |
| MH3-02 | Generate an ordered daily study plan | Done | Implemented `generateDailyPlan` in `src/lib/planner.ts` & ordered sequence UI in `DailyPlanView.tsx` |
| MH3-03 | Prioritise deterministically by deadline urgency, importance, topic confidence, and estimated duration | Done | Normalised `40/25/25/10` scoring & tie-breakers verified across `30/60/120` min & equal-score cases in `planner.test.ts` |
| MH3-04 | Enforce strict constraint: total allocated time never exceeds available minutes | Done | Enforced `totalAllocatedMinutes <= availableMinutes` without splitting tasks; verified in `planner.test.ts` |
| MH3-05 | Persist available minutes and generated daily plan in `localStorage` | Done | Wired `saveDailyPlan` in `App.tsx` & round-trip verified in `planner.test.ts` |

## 5. Milestone 5 — End-to-End Integration & Storage Resilience
| ID | Requirement | Status | Verification Evidence |
|---|---|---|---|
| INT-01 | Unified `localStorage` persistence across all 3 Must-have groups | Done | `luminca.v1.subjects`, `luminca.v1.tasks`, `luminca.v1.plan` verified end-to-end in `src/__tests__/integration.test.ts` |
| INT-02 | Safe recovery from malformed/null `localStorage` & storage write errors | Done | Hardened `src/lib/storage.ts` & storage warning banner in `src/App.tsx`; verified in `integration.test.ts` |
| INT-03 | Cross-feature plan regeneration & deleted-task/orphaned-subject handling | Done | `reconcilePlanWithTasks` + `TasksView.tsx` fallback + confidence-change regeneration verified in `integration.test.ts` |
| INT-04 | Live Chrome E2E console & reload walkthrough | Pending | Blocked on Chrome remote debugging (`DevToolsActivePort` missing) |

## 6. Out-of-Scope / Deferred Features (Per `LUMINCA-Rochna.pdf`)
- **Deferred (v2 Should-have / Could-have)**: Mark tasks complete (F08), post-study topic confidence update (F09), pending/completed list (F10), calendar view (F11), study-session timer (F12), task subtasks (F13), subject progress summary (F14), reminders (F15), reschedule unfinished tasks (F16), weekly overview (F17), export/print (F18).
- **Excluded (Won't-have)**: ERP/LMS integration, AI chatbot/tutoring, social study groups/leaderboards, attendance tracking, grade prediction, multi-device sync/backend/auth.

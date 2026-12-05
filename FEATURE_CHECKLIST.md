# LUMINCA — Feature Checklist

> **Status Policy**: Every Must-have requirement remains `Pending` until its implementation and verification tests have been completed and observed.

## 1. Milestone 1 — Foundation & App Shell
| Item | Requirement | Status | Verification Evidence |
|---|---|---|---|
| M1-01 | Documentation suite (`PRODUCT_BRIEF.md`, `IMPLEMENTATION_PLAN.md`, `BUILD_LOG.md`, `FEATURE_CHECKLIST.md`, `design.md`, `flow.md`) | Done | Verified present in `/Users/rochnasharma/LUMINCA` |
| M1-02 | Vite + React + TypeScript + Tailwind CSS + minimal shadcn/ui + ReactDrops setup | Done | `npm run typecheck` (0 errors) and `npm run build` passed after storage/dashboard refinement |
| M1-03 | Responsive light cream & pastel shell (`1440px`, `768px`, `390px`) with preserved Bubble UI (`data-theme="light"`) | Partial | Warm cream/pastel tokens (`src/index.css`), Landing/Sign-In flow (`LandingView.tsx`, `SignInView.tsx`), light `AppShell.tsx` + `LIGHT_BUBBLE_MATERIAL` implemented & verified in `tsc` / `vite build`; automated Chrome screenshots/console inspection blocked (`DevToolsActivePort` ENOENT) |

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
| INT-04 | Complete 17-step QA user journey, reload persistence & functional edge cases | Done | Verified programmatically across all 17 steps (2 subjects, topics/confidence, Assignment/Quiz/Study Task, 120m cap, simulated browser reload, regeneration) in `src/__tests__/qa-user-journey.test.ts` |
| QA-01 | Live Chrome interactive viewport, animation & console verification (`1440px`/`768px`/`390px`) | Partial | CSS reduced-motion & zero-microphone guards verified (`intro-and-orb.test.ts`), WebGL configs & fallbacks audited; live Chrome console/screenshots blocked (`DevToolsActivePort` ENOENT) |
| QA-02 | Vercel / Netlify deployment preparation & production preview verification | Done | `vercel.json` & `netlify.toml` configured with SPA fallbacks; zero `.env`/secret exposure confirmed; `vite build` & `vite preview` static asset checks verified |
| ENH-01 | Site-wide warm cream & pastel colour transformation (`reference/new-theme-tokens.md`) | Done | Updated `index.html`, `src/index.css`, `AppShell.tsx`, `DashboardView.tsx`, `SubjectsView.tsx`, `TasksView.tsx`, `DailyPlanView.tsx`, `LandingView.tsx`, `SignInView.tsx` |
| ENH-02 | New Landing page (`LiquidGlassLogo` light showcase, 3 Must-have highlights, CTA) & Optional Sign-In screen with `"Skip for now"` | Done | Implemented `LandingView.tsx` & `SignInView.tsx` (email/password validation, visibility toggle, honest unconfigured-auth status notice, mandatory Skip path preserving `localStorage`) wired in `src/App.tsx` |
| ENH-03 | StudySync-adapted Academic Tasks KPI strip, importance filter pills & real-time search | Done | Adapted in `TasksView.tsx` & pure helpers (`filterTasks`, `summarizeTasks`) verified in `src/__tests__/tasks.test.ts` |
| ADV-01 | Signature ~2s Web Audio Liquid Glass Welcome Sound + mute/unmute/disable persistence | Done | Synthesized in `src/lib/sound.ts`; user-gesture playback + autoplay restriction check + sidebar/header controls in `AppShell.tsx` & `App.tsx`; verified in `rewards-analytics-sound.test.ts` |
| ADV-02 | Rewards system: idempotent XP, expandable levels, 8 achievement badges, streaks & weekly challenges | Done | Pure logic in `src/lib/rewards.ts`, UI in `RewardsView.tsx`, dismissible badge banner in `App.tsx`; verified in `rewards-analytics-sound.test.ts` |
| ADV-03 | Academic Analytics dashboard (time/subject/assignment/productivity/mastery/revision/goals) & Automatic Weekly Report | Done | Pure engine in `src/lib/analytics.ts`, interactive charts & multi-week selector in `AnalyticsView.tsx`, verified in `rewards-analytics-sound.test.ts` |
| ADV-04 | Bubble UI sidebar & localStorage migration preserving legacy subjects/tasks | Done | `Rewards` & `Analytics` added via `SoapBubbleButton` in `AppShell.tsx`; backward-compatible `storage.ts` loaders verified cleanly |
| ADV-05 | Global soft UI button click sound (~68ms glass tap, throttled, no input/disabled/welcome interference) | Done | `playClickSound` (`src/lib/sound.ts`) & `useGlobalButtonClickSound` (`src/hooks/useButtonClickSound.ts`) wired in `App.tsx`; verified muted/throttled/welcome-suppression in `rewards-analytics-sound.test.ts` |
| ADV-06 | Enhanced Rewards Dashboard, 8 categories, 17 achievements with locked progress & swipeable/draggable Bubble UI Rewards Carousel | Done | Expanded `src/lib/rewards.ts`, `RewardsCarousel.tsx`, `AchievementIcon.tsx`, `RewardsView.tsx`, and `luminca.v1.rewards` persistence; verified all categories, conditions & idempotency in `rewards-analytics-sound.test.ts` |
| ADV-07 | Celebratory achievement unlock banner with subtle animation, unlock chime & `"View in Rewards"` action | Done | `AchievementUnlockBanner.tsx` & `playRewardUnlockSound` wired in `App.tsx`; zero repeat after refresh via persisted `unlockedBadges` |
| ADV-08 | Four Aesthetic Website Themes (`Yellow`, `Pink`, `Blue`, `Dark`) via central CSS variables, persisted in `localStorage` without FOUC | Done | Defined palettes in `src/lib/theme.ts` & `src/index.css`; `luminca.v1.theme` loader/saver in `src/lib/storage.ts`; pre-paint `<script>` in `index.html`; verified in `src/__tests__/theme.test.ts` |
| ADV-09 | Theme Switcher in Settings Modal + Quick Navigation Swatch Selector across all screens, charts, Bubble UI, Orb & Logo | Done | `ThemeSwitcher.tsx`, `SettingsModal.tsx`, `AppShell.tsx`, `LandingView.tsx`, `SignInView.tsx`, `DashboardView.tsx`, `SubjectsView.tsx`, `TasksView.tsx`, `DailyPlanView.tsx`, `RewardsView.tsx`, `RewardsCarousel.tsx`, `AnalyticsView.tsx` migrated 100% to theme tokens |
| ADV-10 | Multi-theme 3-scene Opening Intro (`LogoIntroOverlay.tsx`) with Bubbles, Particles, Tagline, Progress Bar, `"Enter LUMINCA"`, `"Skip Intro"`, `localStorage` preference & Settings Replay | Done | Implemented in `src/lib/intro.ts`, `src/lib/storage.ts` (`luminca.v1.intro`), `src/components/intro/LogoIntroOverlay.tsx`, `SettingsModal.tsx`, `App.tsx`; verified in `src/__tests__/intro-and-orb.test.ts` |
| ADV-11 | Mobile-first responsive refinements (safe areas, `min-h-dvh`, 44px touch targets, non-wrapping Analytics chart bars, proportional Hero Orb) | Done | Updated `AppShell.tsx`, `DashboardView.tsx`, `AnalyticsView.tsx`, `SettingsModal.tsx` |
| ADV-12 | Installable PWA (manifest, 192/512/maskable/apple PNGs, SVG icon, update-friendly Service Worker & offline fallback) + updated Vercel SPA exclusions | Done | Added `public/manifest.webmanifest`, `public/sw.js`, `public/offline.html`, `public/icon.svg`, `public/icons/*.png`, `src/lib/pwa.ts`, updated `vercel.json` & `index.html`; verified in `intro-and-orb.test.ts` & `dist/` build output |
| ADV-13 | Compact 5-dot colour theme switcher with tooltips + White Mode (`#FFFFFF` / `#F8F9FC` / `#64748B` / `#202938`) | Done | Redesigned `ThemeSwitcher.tsx`, added `white` tokens in `src/lib/theme.ts`, `src/index.css`, and `index.html`; verified all 5 themes in `src/__tests__/theme.test.ts` |
| ADV-14 | Complete Authentication UI (Opening Welcome, Sign In, Register, Forgot Password), Supabase Auth client & idempotent Guest-to-Account data migration | Done | Built `src/lib/auth.ts`, `.env.example`, `LandingView.tsx`, `SignInView.tsx`, `RegisterView.tsx`, `ForgotPasswordView.tsx`, Sidebar Profile/Guest controls in `AppShell.tsx` & `SettingsModal.tsx`; verified in `src/__tests__/auth.test.ts` |
| ADV-15 | Per-user scoped storage & Supabase workspace sync (JWT refresh, `luminca_user_workspaces` RLS SQL schema, multi-user local isolation & cloud sync) | Done | Added `supabase/schema.sql`, `envPrefix` (`VITE_`, `NEXT_PUBLIC_SUPABASE_`) in `vite.config.ts`, per-user `getScopedStorageKey` in `src/lib/storage.ts`, `refreshAuthSession`/`fetchAccountWorkspace` & dual table/metadata sync in `src/lib/auth.ts`, scoped hydration & auto-sync in `src/App.tsx`; verified in `src/__tests__/auth.test.ts` |
| ADV-16 | Complete Supabase Backend (`@supabase/supabase-js`, `profiles`, `user_settings`, `tasks`, `study_sessions`, `assignments`, `exams`, `luminca_user_workspaces`, RLS policies, triggers, Realtime sync & Password Recovery completion) | Done | Installed `@supabase/supabase-js`, added `src/lib/supabase.ts`, `src/lib/database.ts`, `supabase/migrations/20261205_001_luminca_backend.sql`, `ResetPasswordView.tsx`, `AssignmentsExamsPanel.tsx`, Profile & Notification Preferences in `SettingsModal.tsx`, Study Session date/time/edit/delete in `DailyPlanView.tsx`, task categories in `TasksView.tsx`, route guard & Realtime sync in `App.tsx`, docs in `README.md`, tests in `src/__tests__/database.test.ts` |
| ADV-17 | Module 1 (Exam Countdown: Countdown cards, timeline filters, syllabus checklist & manual fallback, user-controlled revision planner, 7d/3d/1d/0d reminders) & Module 2 (CGPA & Grade Tracker: Semesters, credit-weighted GPA/CGPA, configurable grading scales, percentage calculator, charts & target CGPA) | Done | Added `supabase/migrations/20261206_002_exams_and_cgpa.sql`, `src/lib/exams.ts`, `src/lib/cgpa.ts`, `ExamCountdownView.tsx`, `AcademicPerformanceView.tsx`, nav tabs in `AppShell.tsx`, DB & Realtime sync in `src/lib/database.ts` & `src/App.tsx`; verified in `src/__tests__/exams-and-cgpa.test.ts` |

## 6. Final Must-Have Feature Summary (`Done` / `Partial` / `Cut`)
| Scope Group | Final Status | Evidence |
|---|---|---|
| Must-Have 1 — Subjects, topics & topic confidence | Done | `src/lib/subjects.ts`, `src/components/views/SubjectsView.tsx`, `src/__tests__/subjects.test.ts`, `src/__tests__/qa-user-journey.test.ts` |
| Must-Have 2 — Academic tasks with due dates, duration & importance | Done | `src/lib/tasks.ts`, `src/components/views/TasksView.tsx`, `src/__tests__/tasks.test.ts`, `src/__tests__/qa-user-journey.test.ts` |
| Must-Have 3 — Available study time & prioritised daily plan (`<=` budget) | Done | `src/lib/planner.ts`, `src/components/views/DailyPlanView.tsx`, `src/__tests__/planner.test.ts`, `src/__tests__/qa-user-journey.test.ts` |
| Browser `localStorage` persistence & refresh recovery | Done | `src/lib/storage.ts`, `src/__tests__/integration.test.ts`, `src/__tests__/qa-user-journey.test.ts` |
| Live cloud deploy URL, Chrome visual/console capture & Human Hallway Test | Partial | Repo & build/SPA configs ready (`vercel.json`, `netlify.toml`), Vite dev/preview verified; live browser console/screenshots (`DevToolsActivePort` ENOENT), cloud auth deploy & real-person hallway execution remain pending outside sandbox |
| Out-of-scope v2 / Won't-have features (`F08`–`F18`, AI chat, LMS/ERP, auth/backend) | Cut | Deliberately excluded per `LUMINCA-Rochna.pdf` MoSCoW MVP boundary |

## 7. Out-of-Scope / Cut Features (Per `LUMINCA-Rochna.pdf`)
- **Cut / Deferred (v2 Should-have / Could-have)**: Mark tasks complete (F08), post-study topic confidence update (F09), pending/completed list (F10), calendar view (F11), study-session timer (F12), task subtasks (F13), subject progress summary (F14), reminders (F15), reschedule unfinished tasks (F16), weekly overview (F17), export/print (F18).
- **Cut / Excluded (Won't-have)**: ERP/LMS integration, AI chatbot/tutoring, social study groups/leaderboards, attendance tracking, grade prediction, multi-device sync/backend/auth.

# LUMINCA — Application & User Flow

## Primary User Journey
`Landing Page (Get Started / Explore LUMINCA) → Optional Sign-In Page (Sign In notice OR mandatory "Skip for now") → Dashboard → Subjects & Topics (Add subjects, topics & confidence) → Academic Tasks (Filter, search, add/edit/delete tasks with subject, due date, duration & importance) → Daily Plan (Enter available minutes & generate prioritised plan)`

## Screen Architecture
LUMINCA orchestrates `entryStage` (`landing` → `signin` → `app`) and four workspace views in `src/App.tsx` (paired with static SPA fallback rewrites in `vercel.json` and `netlify.toml` so browser refreshes on any path always serve `index.html`):
1. **Landing Page (`LandingView.tsx`)**
   - Opening LUMINCA brand experience (`"Make every study session count."`) featuring the light-mode `LiquidGlassLogo` showcase, three Must-have pastel feature highlights, `"How LUMINCA works"`, and `"Get Started"` CTA.
2. **Optional Sign-In Page (`SignInView.tsx`)**
   - Clean `"Welcome to LUMINCA"` card with email/password validation, password visibility toggle, honest unconfigured-provider status feedback (no fake auth), and prominent **`"Skip for now"`** bypass entering the Dashboard directly with saved `localStorage`.
3. **Dashboard (`DashboardView.tsx`)**
   - Central entry point showing live counts and readiness across the three Must-have inputs (`Subjects & Topics`, `Academic Tasks`, `Daily Plan`), `LiquidGlassOrb` deterministic planner status, and top priority blocks once generated.
   - Direct navigation triggers (`Open Daily Plan`, `Add Subjects`, and workflow card CTAs) across all steps.
4. **Subjects & Topics (`SubjectsView.tsx`)**
   - Manage subjects (create, edit).
   - Manage topics embedded under each subject and assign each topic's confidence (`Low`, `Medium`, `High`).
5. **Academic Tasks (`TasksView.tsx`)**
   - Top 3 KPI strip (`Active Tasks`, `Due Within 7 Days`, `Total Study Load`), importance filter pills (`All`/`High`/`Medium`/`Low`), and real-time search across task titles and subjects.
   - Manage academic tasks (`Assignment`, `Quiz`, `Study Task`) selecting an associated **Subject** directly (no topic-level link), due date, estimated duration in minutes, and importance (`Low`, `Medium`, `High`).
6. **Daily Plan (`DailyPlanView.tsx`)**
   - Student enters available study time in minutes (or selects `30m` / `60m` / `90m` / `120m` quick presets).
   - Triggers deterministic plan generation (`40%` urgency, `25%` importance, `25%` subject topic confidence, `10%` duration fit).
   - Displays ordered study items with allocated minutes and transparent priority reasons, plus any unscheduled tasks that exceed remaining time, strictly guaranteeing `totalAllocatedMinutes <= availableMinutes`.

## Entity Relationships
```text
Subject
  ├── id
  ├── name
  └── topics: Topic[]
        ├── id
        ├── name
        └── confidence: Low | Medium | High

AcademicTask
  ├── id
  ├── title
  ├── subjectId ──▶ Subject.id (NO topicId link)
  ├── type: Assignment | Quiz | Study Task
  ├── dueDate: YYYY-MM-DD
  ├── estimatedMinutes: number
  └── importance: Low | Medium | High

DailyPlan
  ├── availableMinutes: number
  ├── generatedAt: string | null
  ├── items: PlannedStudyItem[] (ordered)
  ├── unscheduledTasks: UnscheduledTask[]
  └── totalAllocatedMinutes: number (<= availableMinutes)
```

## Key Edge Cases & Empty States
- **Empty workspace**: Dashboard guides the student to start with Step 1 (adding a subject).
- **Tasks before subjects**: Tasks view prompts the student to create at least one subject before adding a task.
- **Subject with no topics**: Prioritisation treats subject confidence neutrally (`0.50` = `12.5/25` pts) rather than failing.
- **Time budget smaller than smallest task**: Daily Plan explains which tasks exceed the entered budget instead of exceeding `availableMinutes`.
- **Browser refresh**: State restores automatically from `localStorage`.

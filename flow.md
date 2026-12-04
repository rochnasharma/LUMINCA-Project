# LUMINCA — Application & User Flow

## Primary User Journey
`Logo Intro (first visit per tab) → Dashboard → Subjects (Add subjects, topics & confidence) → Tasks (Add academic tasks with subject, due date, duration & importance) → Daily Plan (Enter available minutes & generate prioritised plan)`

## Screen Architecture
LUMINCA switches cleanly across four workspace views via React state in `src/App.tsx` (paired with static SPA fallback rewrites in `vercel.json` and `netlify.toml` so browser refreshes on any path always serve `index.html`):
1. **Dashboard**
   - Central entry point showing live counts and readiness across the three Must-have inputs (`Subjects & Topics`, `Academic Tasks`, `Daily Plan`), `LiquidGlassOrb` deterministic planner status, and top priority blocks once generated.
   - Direct navigation triggers (`Open Daily Plan`, `Add Subjects`, and workflow card CTAs) across all steps.
2. **Subjects & Topics**
   - Manage subjects (create, edit).
   - Manage topics embedded under each subject and assign each topic's confidence (`Low`, `Medium`, `High`).
3. **Academic Tasks**
   - Manage academic tasks (`Assignment`, `Quiz`, `Study Task`).
   - Each task selects an associated **Subject** directly (no topic-level link), due date, estimated duration in minutes, and importance (`Low`, `Medium`, `High`).
4. **Daily Plan**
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

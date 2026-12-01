# LUMINCA — Application & User Flow

## Primary User Journey
`Dashboard → Subjects (Add subjects, topics & confidence) → Tasks (Add academic tasks with subject, due date, duration & importance) → Daily Plan (Enter available minutes & generate prioritised plan)`

## Screen Architecture
1. **Dashboard (`/`)**
   - Central entry point showing the 3-step setup status (`Subjects & Topics`, `Academic Tasks`, `Daily Plan`) and a quick glance at today's available study budget and top prioritised blocks (once generated).
   - Direct navigation triggers to add subjects/topics, add tasks, or generate today's plan.
2. **Subjects (`/subjects`)**
   - Manage subjects (create and edit subject names).
   - Manage topics nested under each subject and assign each topic's confidence (`Low`, `Medium`, `High`).
3. **Tasks (`/tasks`)**
   - Manage academic tasks (`Assignment`, `Quiz`, `Study Task`).
   - Each task selects an associated **Subject** directly (no topic-level link), due date, estimated duration in minutes, and importance (`Low`, `Medium`, `High`).
4. **Daily Plan (`/plan`)**
   - Student enters available study time in minutes.
   - Triggers deterministic plan generation.
   - Displays ordered study items with allocated minutes, subject context, and transparent priority factors, strictly ensuring `totalAllocatedMinutes <= availableMinutes`.

## Entity Relationships
```text
Subject (1) ──< Topic (N)
  │               └── confidence: Low | Medium | High
  │
  └──< AcademicTask (N)
         ├── type: Assignment | Quiz | Study Task
         ├── dueDate: YYYY-MM-DD
         ├── estimatedMinutes: number
         └── importance: Low | Medium | High

DailyPlanGenerator(
  subjects,
  topics,
  tasks,
  availableMinutes
) ──▶ Ordered DailyPlan (sum(allocatedMinutes) <= availableMinutes)
```

## Key Edge Cases & Empty States
- **Empty workspace**: Dashboard guides the student step-by-step starting with adding a subject.
- **Tasks before subjects**: Tasks view prompts the student to create at least one subject before adding a task.
- **Subject with no topics**: Prioritisation treats subject confidence neutrally rather than failing.
- **Time budget smaller than smallest task**: Daily Plan explains that no tasks fit within the entered minutes instead of exceeding the limit.
- **Browser refresh**: State restores automatically from `localStorage`.

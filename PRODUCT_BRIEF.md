# LUMINCA — Product Brief

## Project Identity
- **Project**: LUMINCA — Personalised study planning and prioritisation for college students
- **Author**: Rochna Sharma (B.Tech CSE AI/ML · First Year, Mirai School of Technology)
- **Repository**: `https://github.com/rochnasharma/LUMINCA-Project`
- **Source Specification**: `LUMINCA-Rochna.pdf`

## Problem Context
Based on the discovery summary in `LUMINCA-Rochna.pdf` (five student interviews where two participants described concrete difficulty or disruption organising academic work and three found existing methods manageable), LUMINCA supports college students who need structured help deciding what to study next when deadlines, task importance, topic difficulty, and limited daily study time compete.

## One-Line MVP Scope
Students add subjects, topics, topic confidence, academic tasks and available study time to receive a prioritised daily study plan.

## Authoritative User Journey
`Dashboard → Add subjects and topics → Set topic confidence → Add academic tasks → Enter available study time → Generate daily plan`

## Strictly Scoped Must-Have Feature Groups
1. **Subjects, topics and confidence**
   - Add and edit subjects.
   - Add topics under subjects.
   - Assign `Low`, `Medium`, or `High` confidence to each topic.
2. **Academic tasks with due dates**
   - Add assignments, quizzes, and study tasks.
   - Select the associated subject (tasks link to subjects directly; no topic-level task foreign key).
   - Enter due date.
   - Enter estimated study duration (minutes).
   - Set importance (`Low`, `Medium`, or `High`).
3. **Available time and daily plan**
   - Enter available study time in minutes.
   - Generate an ordered daily plan.
   - Prioritise deterministically by deadline urgency, importance, subject topic confidence, and estimated duration.
   - Never allocate more time than the available minutes.

## Technology & Constraints
- **Frontend**: Vite, React, TypeScript, Tailwind CSS, selective shadcn/ui and ReactDrops (`LiquidGlassLogo`, `LiquidGlassOrb`, `SoapBubbleMaterial` left rail, `ChromaticButton`, `TopographicFlow`).
- **Persistence**: Browser `localStorage` only (`luminca.v1.subjects`, `luminca.v1.tasks`, `luminca.v1.plan`) with `sessionStorage` tab tracking (`luminca.v1.introSeen`).
- **Deployment Target**: Static SPA (`dist/`) configured for Vercel ([vercel.json](file:///Users/rochnasharma/LUMINCA/vercel.json)) and Netlify ([netlify.toml](file:///Users/rochnasharma/LUMINCA/netlify.toml)) with zero runtime environment secrets.
- **No backend / No auth / No external database**: No server, Supabase, or multi-device sync.
- **No fake AI**: Prioritisation is completely transparent and deterministic.

## Explicit Out-of-Scope Exclusions
Per `LUMINCA-Rochna.pdf` MoSCoW scope and MVP guardrails, the following are deliberately excluded from this MVP:
- AI chatbot, AI tutoring, or synthetic AI recommendations
- College ERP/LMS integrations, attendance tracking, or grade prediction
- Social study groups, leaderboards, or public profiles
- v2 Should-have / Could-have extras outside the three Must-have groups (study-session timer, calendar view, task completion tracking/progress analytics, deadline notifications, export/print)

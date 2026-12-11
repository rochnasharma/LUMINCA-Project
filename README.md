# Lumica — Student Planner & Study Productivity App

Lumica is a student-focused planning app that brings academic tasks, study sessions, exam preparation, progress tracking, and motivation tools into one workspace. It is built with React, TypeScript, Vite, Tailwind CSS, and Supabase.

**Live app:** https://luminca-project.vercel.app/  
**Repository:** https://github.com/rochnasharma/LUMINCA-Project

> The repository is named `LUMINCA-Project`; the product is referred to in the interface and documentation as **Lumica**.

---

## Features

### Planning and organisation
- Dashboard overview of study activity and upcoming work.
- Subjects and topics, including topic confidence and completion/revision tracking.
- Academic tasks with due dates, priorities, estimated time, and completion status.
- Daily study-plan generation based on available time and task priorities.
- Calendar for organising academic events.
- Exam countdowns, exam topics, and revision tasks.

### Study tools and progress
- Study timer with configurable focus/break sessions and task timers.
- Study-session history and study-goal tracking.
- Academic performance and grade tracking.
- Analytics and progress views.
- Rewards, achievements, streak-style motivation, and XP.
- Configurable sounds, alarms, notifications, and themes.

### Personalisation and account features
- Landing page, registration, sign-in, password recovery, and password reset flows.
- Guest/local workspace support and Supabase-backed account synchronisation.
- Theme settings and custom branding options.
- Installable Progressive Web App (PWA) support and service-worker registration.

---

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript 5 |
| Build tool | Vite 6 |
| Styling | Tailwind CSS 4 |
| Icons | lucide-react |
| UI primitives | Radix UI |
| Animation | GSAP |
| Backend / database | Supabase Auth and PostgreSQL |
| Hosting | Vercel |
| PWA | Web app manifest and service worker |

---

## Run Locally

### Requirements
- Node.js (use a current LTS release)
- npm
- A Supabase project for account and cloud-sync functionality

### Installation

```bash
git clone https://github.com/rochnasharma/LUMINCA-Project.git
cd LUMINCA-Project
npm install
```

Create a local environment file:

```bash
cp .env.example .env.local
```

Add your Supabase project values to `.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

Then start the development server:

```bash
npm run dev
```

Vite prints the local URL in the terminal (the current project configuration uses port `5174` when available).

---

## Supabase Setup

1. Create or open your project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy the project URL and public anon/publishable key from **Project Settings → API** into `.env.local`.
3. Open **SQL Editor** in Supabase.
4. Run the migration:
   - [supabase/migrations/20261205_001_luminca_backend.sql](supabase/migrations/20261205_001_luminca_backend.sql)
5. In **Authentication → URL Configuration**, set the deployed app URL as the Site URL and add your local and deployed app URLs to the allowed redirect URLs. Add any custom domain here after it is connected to Vercel.

The migration creates the app's user profile, settings, workspace, task, study-session, assignment, exam, and related academic data structures, with Row Level Security policies for user-owned records.

**Security notes**
- Only use the public anon/publishable key in browser-side `VITE_*` variables.
- Never put the Supabase `service_role` key, database password, or other server secrets in frontend code or commit them to Git.
- Keep Row Level Security enabled and review policies whenever adding tables or data access.

---

## Deploy to Vercel

1. Push the project to GitHub.
2. In [Vercel](https://vercel.com/), choose **Add New → Project** and import this repository.
3. Keep the Vite framework settings:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Project Settings → Environment Variables** for the environments you use.
5. Deploy, then add the deployed URL to Supabase's authentication redirect URL allowlist.

The repository includes [vercel.json](vercel.json) with the Vite build/output configuration, SPA route fallback, and a no-cache header for the service worker.

---

## Available Scripts

```bash
npm run dev        # Start the Vite development server
npm run typecheck  # Run the TypeScript project check
npm test           # Run the Node test suite
npm run build      # Type-check and create the production build
npm run preview    # Preview the production build locally
```

---

## Project Structure

```text
.
├── public/                 # Static assets, PWA assets and app icons
├── src/
│   ├── components/         # Shared UI and feature components
│   ├── hooks/              # Reusable React hooks
│   ├── lib/                # Auth, Supabase, storage and app logic
│   ├── types/              # TypeScript types
│   ├── views/              # Main application screens
│   ├── __tests__/          # Automated tests
│   ├── App.tsx             # Main application and workspace flow
│   └── main.tsx            # React entry point and service-worker setup
├── supabase/
│   └── migrations/         # Database schema and RLS migrations
├── .env.example            # Environment variable template
├── vercel.json             # Vercel deployment configuration
└── package.json
```

---

## Current Scope

Lumica is an actively developed project. The feature list above describes functionality represented in the current application source; availability of cloud features depends on completing the Supabase project configuration and applying the database migration. Deployment-specific services such as a custom domain, Vercel Web Analytics, Speed Insights, and advanced bot protection must be configured separately in the Vercel dashboard.


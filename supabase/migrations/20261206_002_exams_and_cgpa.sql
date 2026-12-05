-- ============================================================================
-- LUMINCA FEATURE UPGRADE MIGRATION 002:
-- MODULE 1 (EXAM COUNTDOWN) + MODULE 2 (CGPA & GRADE TRACKER)
-- Safe / non-destructive: preserves existing public.exams and all user data.
-- Execute in Supabase Dashboard -> SQL Editor (after 20261205_001_luminca_backend.sql).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Safely extend existing public.exams for Exam Countdown fields
-- ----------------------------------------------------------------------------
alter table public.exams
  add column if not exists exam_type text not null default 'End-semester',
  add column if not exists semester text not null default '',
  add column if not exists priority text not null default 'Medium',
  add column if not exists manual_progress integer not null default 0 check (manual_progress >= 0 and manual_progress <= 100);

-- ----------------------------------------------------------------------------
-- 2. Exam Syllabus Topics Checklist Table (public.exam_topics)
-- ----------------------------------------------------------------------------
create table if not exists public.exam_topics (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_exam_topics_user_exam on public.exam_topics (user_id, exam_id, sort_order);

drop trigger if exists trg_exam_topics_updated_at on public.exam_topics;
create trigger trg_exam_topics_updated_at
  before update on public.exam_topics
  for each row execute function public.set_luminca_updated_at();

alter table public.exam_topics enable row level security;

drop policy if exists "Users can read own exam topics" on public.exam_topics;
create policy "Users can read own exam topics"
  on public.exam_topics for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own exam topics" on public.exam_topics;
create policy "Users can insert own exam topics"
  on public.exam_topics for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own exam topics" on public.exam_topics;
create policy "Users can update own exam topics"
  on public.exam_topics for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own exam topics" on public.exam_topics;
create policy "Users can delete own exam topics"
  on public.exam_topics for delete to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. Exam Revision Tasks Table (public.revision_tasks)
-- ----------------------------------------------------------------------------
create table if not exists public.revision_tasks (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null,
  planned_date date not null,
  completed boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_revision_tasks_user_exam_date on public.revision_tasks (user_id, exam_id, planned_date);

drop trigger if exists trg_revision_tasks_updated_at on public.revision_tasks;
create trigger trg_revision_tasks_updated_at
  before update on public.revision_tasks
  for each row execute function public.set_luminca_updated_at();

alter table public.revision_tasks enable row level security;

drop policy if exists "Users can read own revision tasks" on public.revision_tasks;
create policy "Users can read own revision tasks"
  on public.revision_tasks for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own revision tasks" on public.revision_tasks;
create policy "Users can insert own revision tasks"
  on public.revision_tasks for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own revision tasks" on public.revision_tasks;
create policy "Users can update own revision tasks"
  on public.revision_tasks for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own revision tasks" on public.revision_tasks;
create policy "Users can delete own revision tasks"
  on public.revision_tasks for delete to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. Academic Semesters Table (public.academic_semesters)
-- ----------------------------------------------------------------------------
create table if not exists public.academic_semesters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  term_order integer not null default 1 check (term_order >= 1),
  is_completed boolean not null default false,
  include_in_cgpa boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_academic_semesters_user_order on public.academic_semesters (user_id, term_order);

drop trigger if exists trg_academic_semesters_updated_at on public.academic_semesters;
create trigger trg_academic_semesters_updated_at
  before update on public.academic_semesters
  for each row execute function public.set_luminca_updated_at();

alter table public.academic_semesters enable row level security;

drop policy if exists "Users can read own academic semesters" on public.academic_semesters;
create policy "Users can read own academic semesters"
  on public.academic_semesters for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own academic semesters" on public.academic_semesters;
create policy "Users can insert own academic semesters"
  on public.academic_semesters for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own academic semesters" on public.academic_semesters;
create policy "Users can update own academic semesters"
  on public.academic_semesters for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own academic semesters" on public.academic_semesters;
create policy "Users can delete own academic semesters"
  on public.academic_semesters for delete to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Academic Subjects & Grades Table (public.academic_subjects)
-- ----------------------------------------------------------------------------
create table if not exists public.academic_subjects (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.academic_semesters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  code text not null default '',
  credits numeric(5,2) not null default 3 check (credits >= 0),
  marks_obtained numeric(7,2),
  max_marks numeric(7,2) check (max_marks is null or max_marks > 0),
  grade_label text not null default '',
  grade_points numeric(5,2) check (grade_points is null or grade_points >= 0),
  subject_type text not null default 'Theory',
  is_graded boolean not null default false,
  include_in_gpa boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_academic_subjects_user_semester on public.academic_subjects (user_id, semester_id);

drop trigger if exists trg_academic_subjects_updated_at on public.academic_subjects;
create trigger trg_academic_subjects_updated_at
  before update on public.academic_subjects
  for each row execute function public.set_luminca_updated_at();

alter table public.academic_subjects enable row level security;

drop policy if exists "Users can read own academic subjects" on public.academic_subjects;
create policy "Users can read own academic subjects"
  on public.academic_subjects for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own academic subjects" on public.academic_subjects;
create policy "Users can insert own academic subjects"
  on public.academic_subjects for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own academic subjects" on public.academic_subjects;
create policy "Users can update own academic subjects"
  on public.academic_subjects for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own academic subjects" on public.academic_subjects;
create policy "Users can delete own academic subjects"
  on public.academic_subjects for delete to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. Custom Grading Scales Table (public.grading_scales)
-- ----------------------------------------------------------------------------
create table if not exists public.grading_scales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '10-Point Scale',
  max_gpa numeric(5,2) not null default 10 check (max_gpa > 0),
  passing_marks numeric(5,2) not null default 40 check (passing_marks >= 0),
  entries jsonb not null default '[]'::jsonb,
  percentage_divisor numeric(5,2) check (percentage_divisor is null or percentage_divisor > 0),
  percentage_offset numeric(5,2),
  is_default boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_grading_scales_user on public.grading_scales (user_id);

drop trigger if exists trg_grading_scales_updated_at on public.grading_scales;
create trigger trg_grading_scales_updated_at
  before update on public.grading_scales
  for each row execute function public.set_luminca_updated_at();

alter table public.grading_scales enable row level security;

drop policy if exists "Users can read own grading scales" on public.grading_scales;
create policy "Users can read own grading scales"
  on public.grading_scales for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own grading scales" on public.grading_scales;
create policy "Users can insert own grading scales"
  on public.grading_scales for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own grading scales" on public.grading_scales;
create policy "Users can update own grading scales"
  on public.grading_scales for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own grading scales" on public.grading_scales;
create policy "Users can delete own grading scales"
  on public.grading_scales for delete to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 7. Academic Preferences Table (public.academic_preferences)
-- ----------------------------------------------------------------------------
create table if not exists public.academic_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_cgpa numeric(5,2) check (target_cgpa is null or target_cgpa >= 0),
  active_scale_id uuid references public.grading_scales(id) on delete set null,
  exam_reminders_enabled boolean not null default true,
  browser_notifications_enabled boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_academic_preferences_updated_at on public.academic_preferences;
create trigger trg_academic_preferences_updated_at
  before update on public.academic_preferences
  for each row execute function public.set_luminca_updated_at();

alter table public.academic_preferences enable row level security;

drop policy if exists "Users can read own academic preferences" on public.academic_preferences;
create policy "Users can read own academic preferences"
  on public.academic_preferences for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own academic preferences" on public.academic_preferences;
create policy "Users can insert own academic preferences"
  on public.academic_preferences for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own academic preferences" on public.academic_preferences;
create policy "Users can update own academic preferences"
  on public.academic_preferences for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own academic preferences" on public.academic_preferences;
create policy "Users can delete own academic preferences"
  on public.academic_preferences for delete to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 8. Enable Realtime on New Tables Safely
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'exam_topics',
    'revision_tasks',
    'academic_semesters',
    'academic_subjects',
    'grading_scales',
    'academic_preferences'
  ]
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object or undefined_object then
        null;
    end;
  end loop;
end;
$$;

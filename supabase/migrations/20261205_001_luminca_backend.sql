-- ============================================================================
-- LUMINCA COMPLETE BACKEND SCHEMA & RLS MIGRATION
-- Safe / idempotent migration: preserves existing public.luminca_user_workspaces
-- Execute in Supabase Dashboard -> SQL Editor (or via `supabase db push`).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Helper Trigger Functions
-- ----------------------------------------------------------------------------
create or replace function public.set_luminca_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Profiles Table (linked to auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_luminca_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles
  for delete
  to authenticated
  using (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 3. User Settings Table
-- ----------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'white',
  sound_enabled boolean not null default true,
  welcome_disabled boolean not null default false,
  returning_visit_mode text not null default 'short',
  notification_enabled boolean not null default true,
  weekly_goal_minutes integer not null default 180 check (weekly_goal_minutes > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_user_settings_updated_at on public.user_settings;
create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_luminca_updated_at();

alter table public.user_settings enable row level security;

drop policy if exists "Users can read own settings" on public.user_settings;
create policy "Users can read own settings"
  on public.user_settings
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own settings" on public.user_settings;
create policy "Users can insert own settings"
  on public.user_settings
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own settings" on public.user_settings;
create policy "Users can update own settings"
  on public.user_settings
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own settings" on public.user_settings;
create policy "Users can delete own settings"
  on public.user_settings
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. Workspaces Envelope Table (preserved for subjects, plans, goals & rewards)
-- ----------------------------------------------------------------------------
create table if not exists public.luminca_user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  workspace jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.luminca_user_workspaces
  add column if not exists created_at timestamptz not null default timezone('utc', now());

drop trigger if exists trg_workspaces_updated_at on public.luminca_user_workspaces;
create trigger trg_workspaces_updated_at
  before update on public.luminca_user_workspaces
  for each row execute function public.set_luminca_updated_at();

alter table public.luminca_user_workspaces enable row level security;

drop policy if exists "Users can read own workspace" on public.luminca_user_workspaces;
create policy "Users can read own workspace"
  on public.luminca_user_workspaces
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own workspace" on public.luminca_user_workspaces;
create policy "Users can insert own workspace"
  on public.luminca_user_workspaces
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own workspace" on public.luminca_user_workspaces;
create policy "Users can update own workspace"
  on public.luminca_user_workspaces
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own workspace" on public.luminca_user_workspaces;
create policy "Users can delete own workspace"
  on public.luminca_user_workspaces
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Tasks Table
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id text not null,
  subject_name text not null default '',
  title text not null,
  category text not null default 'General',
  task_type text not null default 'Study Task',
  priority text not null default 'Medium',
  deadline date not null,
  estimated_minutes integer not null default 30 check (estimated_minutes > 0),
  completed boolean not null default false,
  completed_at timestamptz,
  postponed_count integer not null default 0 check (postponed_count >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tasks_user_deadline on public.tasks (user_id, deadline);
create index if not exists idx_tasks_user_completed on public.tasks (user_id, completed);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_luminca_updated_at();

alter table public.tasks enable row level security;

drop policy if exists "Users can read own tasks" on public.tasks;
create policy "Users can read own tasks"
  on public.tasks
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own tasks" on public.tasks;
create policy "Users can insert own tasks"
  on public.tasks
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own tasks" on public.tasks;
create policy "Users can update own tasks"
  on public.tasks
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own tasks" on public.tasks;
create policy "Users can delete own tasks"
  on public.tasks
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. Study Sessions Table
-- ----------------------------------------------------------------------------
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id text not null,
  subject_name text not null default '',
  task_id uuid references public.tasks(id) on delete set null,
  topic_id text,
  title text not null,
  kind text not null default 'study',
  study_date date not null,
  start_time time,
  end_time time,
  duration_minutes integer not null default 30 check (duration_minutes > 0),
  completed boolean not null default true,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_study_sessions_user_date on public.study_sessions (user_id, study_date desc);

drop trigger if exists trg_study_sessions_updated_at on public.study_sessions;
create trigger trg_study_sessions_updated_at
  before update on public.study_sessions
  for each row execute function public.set_luminca_updated_at();

alter table public.study_sessions enable row level security;

drop policy if exists "Users can read own study sessions" on public.study_sessions;
create policy "Users can read own study sessions"
  on public.study_sessions
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own study sessions" on public.study_sessions;
create policy "Users can insert own study sessions"
  on public.study_sessions
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own study sessions" on public.study_sessions;
create policy "Users can update own study sessions"
  on public.study_sessions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own study sessions" on public.study_sessions;
create policy "Users can delete own study sessions"
  on public.study_sessions
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 7. Assignments Table
-- ----------------------------------------------------------------------------
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id text not null default '',
  subject_name text not null default '',
  title text not null,
  description text not null default '',
  deadline date not null,
  estimated_minutes integer not null default 60 check (estimated_minutes > 0),
  priority text not null default 'Medium',
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_assignments_user_deadline on public.assignments (user_id, deadline);

drop trigger if exists trg_assignments_updated_at on public.assignments;
create trigger trg_assignments_updated_at
  before update on public.assignments
  for each row execute function public.set_luminca_updated_at();

alter table public.assignments enable row level security;

drop policy if exists "Users can read own assignments" on public.assignments;
create policy "Users can read own assignments"
  on public.assignments
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own assignments" on public.assignments;
create policy "Users can insert own assignments"
  on public.assignments
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own assignments" on public.assignments;
create policy "Users can update own assignments"
  on public.assignments
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own assignments" on public.assignments;
create policy "Users can delete own assignments"
  on public.assignments
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 8. Exams Table
-- ----------------------------------------------------------------------------
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id text not null default '',
  subject_name text not null default '',
  title text not null,
  description text not null default '',
  exam_date date not null,
  start_time time,
  location text not null default '',
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_exams_user_date on public.exams (user_id, exam_date);

drop trigger if exists trg_exams_updated_at on public.exams;
create trigger trg_exams_updated_at
  before update on public.exams
  for each row execute function public.set_luminca_updated_at();

alter table public.exams enable row level security;

drop policy if exists "Users can read own exams" on public.exams;
create policy "Users can read own exams"
  on public.exams
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own exams" on public.exams;
create policy "Users can insert own exams"
  on public.exams
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own exams" on public.exams;
create policy "Users can update own exams"
  on public.exams
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own exams" on public.exams;
create policy "Users can delete own exams"
  on public.exams
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 9. Automatic User Profile & Default Settings Seeding on Signup
-- ----------------------------------------------------------------------------
create or replace function public.handle_luminca_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  resolved_name text;
begin
  resolved_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'Student'), '@', 1)
  );

  insert into public.profiles (id, full_name, email)
  values (new.id, resolved_name, coalesce(new.email, ''))
  on conflict (id) do update
    set email = excluded.email;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_luminca on auth.users;
create trigger on_auth_user_created_luminca
  after insert on auth.users
  for each row execute function public.handle_luminca_new_user();

-- ----------------------------------------------------------------------------
-- 10. Enable Supabase Realtime Publication on User Tables
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'user_settings',
    'luminca_user_workspaces',
    'tasks',
    'study_sessions',
    'assignments',
    'exams'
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

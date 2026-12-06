-- ============================================================================
-- LUMINCA FEATURE MIGRATION 003: CALENDAR EVENTS TABLE
-- Safe / additive: preserves all existing data and integrates cleanly with tasks,
-- assignments, and exams via optional reference columns + strict auth.uid() RLS.
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  event_date date not null,
  start_time text,
  end_time text,
  category text not null default 'Other',
  priority text not null default 'Medium',
  completed boolean not null default false,
  completed_at timestamptz,
  linked_task_id text,
  linked_assignment_id text,
  linked_exam_id text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_calendar_events_user_date
  on public.calendar_events (user_id, event_date);

drop trigger if exists trg_calendar_events_updated_at on public.calendar_events;
create trigger trg_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_luminca_updated_at();

alter table public.calendar_events enable row level security;

drop policy if exists "Users can read own calendar events" on public.calendar_events;
create policy "Users can read own calendar events"
  on public.calendar_events for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own calendar events" on public.calendar_events;
create policy "Users can insert own calendar events"
  on public.calendar_events for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own calendar events" on public.calendar_events;
create policy "Users can update own calendar events"
  on public.calendar_events for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own calendar events" on public.calendar_events;
create policy "Users can delete own calendar events"
  on public.calendar_events for delete to authenticated
  using (auth.uid() = user_id);

alter publication supabase_realtime add table public.calendar_events;

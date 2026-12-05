-- Run this SQL once in your Supabase Dashboard -> SQL Editor to enable dedicated
-- per-user Postgres storage for LUMINCA tasks, schedules, subjects, and progress.
-- (LUMINCA also mirrors workspace snapshots safely in auth user metadata as fallback.)

create table if not exists public.luminca_user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  workspace jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);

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

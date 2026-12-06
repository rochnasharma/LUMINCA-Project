-- ============================================================================
-- LUMINCA MIGRATION 004: TASK TIMERS, DESCRIPTIONS & ALARM SETTINGS
-- Idempotent upgrade adding optional columns to public.tasks & public.user_settings
-- ============================================================================

alter table public.tasks
  add column if not exists description text,
  add column if not exists start_time text,
  add column if not exists timer_enabled boolean not null default false,
  add column if not exists timer_duration_seconds integer,
  add column if not exists timer_remaining_seconds integer,
  add column if not exists timer_status text not null default 'idle',
  add column if not exists timer_started_at bigint,
  add column if not exists timer_completed_at timestamptz,
  add column if not exists timer_alarm_sound text;

alter table public.user_settings
  add column if not exists alarm_enabled boolean not null default true,
  add column if not exists alarm_sound text not null default 'gentle-bell',
  add column if not exists alarm_volume integer not null default 80;

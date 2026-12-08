-- ============================================================================
-- LUMINCA MIGRATION 005: BRAND IDENTITY & CUSTOM LOGO PERSISTENCE
-- Adds optional user_settings.logo_config jsonb column and private per-user
-- Supabase Storage bucket (`luminca-brand-assets`) protected by auth.uid() RLS.
-- ============================================================================

alter table public.user_settings
  add column if not exists logo_config jsonb;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'luminca-brand-assets',
  'luminca-brand-assets',
  false,
  2097152,
  array['image/svg+xml', 'image/png', 'image/webp', 'image/jpeg']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can view own brand assets" on storage.objects;
create policy "Users can view own brand assets"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'luminca-brand-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can upload own brand assets" on storage.objects;
create policy "Users can upload own brand assets"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'luminca-brand-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own brand assets" on storage.objects;
create policy "Users can update own brand assets"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'luminca-brand-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'luminca-brand-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own brand assets" on storage.objects;
create policy "Users can delete own brand assets"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'luminca-brand-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

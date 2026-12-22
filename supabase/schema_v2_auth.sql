-- ============================================================================
-- Hán Ngữ Studio — Hardened Supabase Auth & Row Level Security (v2)
-- Replaces the legacy public `han_ngu_accounts` table (open RLS + SHA-256).
-- Run this in Supabase SQL Editor after enabling Email Auth (or Anonymous).
-- ============================================================================

create table if not exists public.han_ngu_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Người học',
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.han_ngu_profiles enable row level security;

-- Strict per-user RLS: users can ONLY read/insert/update/delete their own row.
drop policy if exists "Users read own profile" on public.han_ngu_profiles;
create policy "Users read own profile"
  on public.han_ngu_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own profile" on public.han_ngu_profiles;
create policy "Users insert own profile"
  on public.han_ngu_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own profile" on public.han_ngu_profiles;
create policy "Users update own profile"
  on public.han_ngu_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own profile" on public.han_ngu_profiles;
create policy "Users delete own profile"
  on public.han_ngu_profiles for delete
  using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.han_ngu_profiles to authenticated;

-- Once all users have migrated to Supabase Auth via exported JSON backups,
-- lock down the legacy public table:
-- drop policy if exists "Allow public access" on public.han_ngu_accounts;
-- revoke all on table public.han_ngu_accounts from anon, authenticated;

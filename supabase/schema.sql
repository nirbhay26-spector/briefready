-- BriefReady — Supabase PostgreSQL Schema
-- Run this script once in your Supabase SQL Editor (Project > SQL Editor > New query).
-- Note: For production multi-user apps with Supabase Auth, tighten the RLS policies
-- to check `auth.uid() = user_id` as shown in the comments below.

create extension if not exists "pgcrypto";

-- 1. Saved Project Briefs
create table if not exists public.briefs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  original_request text not null,
  confirmed_count integer not null default 0,
  unclear_count integer not null default 0,
  missing_count integer not null default 0,
  clarity_score integer not null default 0,
  brief_sections jsonb not null default '[]'::jsonb,
  checklist_confirmed jsonb not null default '[]'::jsonb,
  checklist_proposed jsonb not null default '[]'::jsonb,
  accepted_decisions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Saved Client Replies linked to a Brief
create table if not exists public.client_replies (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references public.briefs(id) on delete cascade,
  reply_text text not null,
  conflicts_count integer not null default 0,
  newly_confirmed_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Keep updated_at current automatically
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_briefs_updated_at on public.briefs;
create trigger set_briefs_updated_at
  before update on public.briefs
  for each row execute function public.handle_updated_at();

-- Enable Row Level Security
alter table public.briefs enable row level security;
alter table public.client_replies enable row level security;

-- Starter policies for quick personal / demo workspace setup using anon key.
-- For authenticated multi-user production apps, add `user_id uuid references auth.users`
-- and replace `using (true)` with `using (auth.uid() = user_id)`.
drop policy if exists "Allow anon read briefs" on public.briefs;
create policy "Allow anon read briefs" on public.briefs for select using (true);

drop policy if exists "Allow anon insert briefs" on public.briefs;
create policy "Allow anon insert briefs" on public.briefs for insert with check (true);

drop policy if exists "Allow anon update briefs" on public.briefs;
create policy "Allow anon update briefs" on public.briefs for update using (true) with check (true);

drop policy if exists "Allow anon delete briefs" on public.briefs;
create policy "Allow anon delete briefs" on public.briefs for delete using (true);

drop policy if exists "Allow anon read replies" on public.client_replies;
create policy "Allow anon read replies" on public.client_replies for select using (true);

drop policy if exists "Allow anon insert replies" on public.client_replies;
create policy "Allow anon insert replies" on public.client_replies for insert with check (true);

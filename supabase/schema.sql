-- ============================================================================
-- ExitPrep (CS Exam Prep) — Canonical Supabase PostgreSQL Schema & RLS Policies
-- ============================================================================
-- Run this script in the Supabase SQL Editor when provisioning or restoring
-- the database. All statements are written to be idempotent where possible.

-- 1. Extensions
create extension if not exists "pgcrypto";

-- 2. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null default '',
  email text,
  major text not null default 'Computer Science and Engineering',
  gender text not null default 'male',
  bio text default '',
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ensure older restored databases have every column expected by handle_new_user()
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists major text not null default 'Computer Science and Engineering';
alter table public.profiles add column if not exists gender text not null default 'male';
alter table public.profiles add column if not exists bio text default '';
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
alter table public.profiles alter column major set default 'Computer Science and Engineering';

-- Helper to check role cleanly inside RLS policies without recursion
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Trigger: create profile automatically on auth.users signup (always defaults role to 'user')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  candidate_username text;
  suffix_attempt integer := 0;
begin
  base_username := coalesce(
    nullif(trim(new.raw_user_meta_data->>'username'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'student'
  );
  candidate_username := base_username;

  while exists (
    select 1 from public.profiles where lower(username) = lower(candidate_username)
  ) loop
    suffix_attempt := suffix_attempt + 1;
    if suffix_attempt = 1 then
      candidate_username := base_username || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
    else
      candidate_username := base_username || '_' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
    end if;
    exit when suffix_attempt >= 10;
  end loop;

  insert into public.profiles (id, username, full_name, email, major, gender, avatar_url, role)
  values (
    new.id,
    candidate_username,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'major'), ''), 'Computer Science and Engineering'),
    coalesce(nullif(lower(trim(new.raw_user_meta_data->>'gender')), ''), 'male'),
    new.raw_user_meta_data->>'avatar_url',
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: block non-admins from changing their own role or id
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.role() <> 'service_role' and public.current_user_role() <> 'admin' then
      raise exception 'Only administrators may modify user roles';
    end if;
  end if;
  if new.id is distinct from old.id then
    raise exception 'Profile ID cannot be modified';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_self_escalation();

-- Safe RPC for username login without exposing profiles.email to anon SELECT
create or replace function public.get_email_by_username(p_username text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select email from public.profiles where lower(username) = lower(trim(p_username)) limit 1;
$$;

grant execute on function public.get_email_by_username(text) to anon, authenticated;

-- Safe RPC to check username availability without exposing profiles.email
create or replace function public.is_username_taken(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where lower(username) = lower(trim(p_username))
  );
$$;

grant execute on function public.is_username_taken(text) to anon, authenticated;

-- 3. Questions
create table if not exists public.questions (
  id text primary key,
  question text not null,
  options jsonb not null default '[]'::jsonb,
  answer text not null,
  explanation text not null default '',
  topic text not null,
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  source text not null default 'Manual',
  major text,
  sub_type text,
  year text,
  course text,
  chapter text,
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_topic on public.questions(topic);
create index if not exists idx_questions_source on public.questions(source);

-- 4. Courses
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  created_at timestamptz not null default now()
);

-- 5. Notes
create table if not exists public.notes (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  topic text not null,
  course text,
  title text not null,
  summary text,
  key_points jsonb default '[]'::jsonb,
  body text,
  images jsonb default '[]'::jsonb,
  source text default 'Cloud',
  links jsonb default '[]'::jsonb,
  date text,
  label text,
  major text default 'Both',
  github_url text,
  video_url text,
  video_urls jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 6. Learning Bytes
create table if not exists public.bytes (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  topic text not null,
  sub_topic text not null default '',
  title text not null,
  content text not null default '',
  images jsonb default '[]'::jsonb,
  video_url text,
  video_urls jsonb default '[]'::jsonb,
  related_question_ids jsonb default '[]'::jsonb,
  source text default 'Cloud',
  major text default 'Both',
  date text,
  github_url text,
  created_at timestamptz not null default now()
);

-- 7. Documents (PDF metadata)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  topic text not null,
  major text not null default 'Both',
  file_url text not null,
  file_name text,
  storage_path text,
  file_size bigint not null default 0,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 8. User Progress
create table if not exists public.user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  xp integer not null default 0,
  streak integer not null default 0,
  answered jsonb not null default '{}'::jsonb,
  correct jsonb not null default '{}'::jsonb,
  accuracy jsonb not null default '{}'::jsonb,
  completed_notes jsonb not null default '{}'::jsonb,
  completed_bytes jsonb not null default '{}'::jsonb,
  completed_exams jsonb not null default '{}'::jsonb,
  last_active_date text not null default '',
  last_topic text not null default '',
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Row-Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.courses enable row level security;
alter table public.notes enable row level security;
alter table public.bytes enable row level security;
alter table public.documents enable row level security;
alter table public.user_progress enable row level security;

-- Profiles: users read/update own row; admins read/delete all
drop policy if exists "Users read own profile or admin reads all" on public.profiles;
create policy "Users read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.current_user_role() = 'admin');

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id or public.current_user_role() = 'admin')
  with check (auth.uid() = id or public.current_user_role() = 'admin');

drop policy if exists "Admins delete profiles" on public.profiles;
create policy "Admins delete profiles"
  on public.profiles for delete
  using (public.current_user_role() = 'admin');

-- Questions: public read; admin/moderator write
drop policy if exists "Public read questions" on public.questions;
create policy "Public read questions"
  on public.questions for select using (true);

drop policy if exists "Admins and moderators manage questions" on public.questions;
create policy "Admins and moderators manage questions"
  on public.questions for all
  using (public.current_user_role() in ('admin', 'moderator'))
  with check (public.current_user_role() in ('admin', 'moderator'));

-- Courses, Notes, Bytes, Documents: public read; admin write
drop policy if exists "Public read courses" on public.courses;
create policy "Public read courses" on public.courses for select using (true);
drop policy if exists "Admins manage courses" on public.courses;
create policy "Admins manage courses"
  on public.courses for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

drop policy if exists "Public read notes" on public.notes;
create policy "Public read notes" on public.notes for select using (true);
drop policy if exists "Admins manage notes" on public.notes;
create policy "Admins manage notes"
  on public.notes for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

drop policy if exists "Public read bytes" on public.bytes;
create policy "Public read bytes" on public.bytes for select using (true);
drop policy if exists "Admins manage bytes" on public.bytes;
create policy "Admins manage bytes"
  on public.bytes for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

drop policy if exists "Public read documents" on public.documents;
create policy "Public read documents" on public.documents for select using (true);
drop policy if exists "Admins manage documents" on public.documents;
create policy "Admins manage documents"
  on public.documents for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- User progress: owner full access
drop policy if exists "Users manage own progress" on public.user_progress;
create policy "Users manage own progress"
  on public.user_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Aggregate active learner count RPC (never leaks per-user rows)
create or replace function public.get_active_learners_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.user_progress
  where updated_at >= now() - interval '5 minutes';
$$;

grant execute on function public.get_active_learners_count() to anon, authenticated;

-- ============================================================================
-- Storage Buckets & Policies
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('documents', 'documents', true)
on conflict (id) do nothing;

drop policy if exists "Public read avatars" on storage.objects;
create policy "Public read avatars"
  on storage.objects for select using (bucket_id = 'avatars');

drop policy if exists "Authenticated users upload own avatars" on storage.objects;
create policy "Authenticated users upload own avatars"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users update own avatars" on storage.objects;
create policy "Authenticated users update own avatars"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users delete own avatars" on storage.objects;
create policy "Authenticated users delete own avatars"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Public read documents bucket" on storage.objects;
create policy "Public read documents bucket"
  on storage.objects for select using (bucket_id = 'documents');

drop policy if exists "Admins manage documents bucket" on storage.objects;
create policy "Admins manage documents bucket"
  on storage.objects for all
  using (bucket_id = 'documents' and public.current_user_role() = 'admin')
  with check (bucket_id = 'documents' and public.current_user_role() = 'admin');

-- Digital Bhagavad Gita Platform — initial schema
-- Scripture tables mirror the git-versioned /content files (seeded by scripts/seed-supabase.ts);
-- user tables are protected by row-level security.

create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- ───────────────────────── roles ─────────────────────────
create type public.app_role as enum ('admin', 'editor', 'reviewer');
create type public.review_status as enum ('draft_review_pending', 'verified', 'rejected');
create type public.license_status as enum ('public_domain', 'licensed', 'original', 'unverified');
create type public.audio_kind as enum ('sanskrit', 'sanskrit_slow', 'marathi', 'english', 'chapter');

create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create or replace function public.has_role(r public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = r)
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid())
$$;

-- ───────────────────────── content ─────────────────────────
create table public.content_sources (
  id text primary key,
  name text not null,
  url text,
  license text not null,
  license_status public.license_status not null,
  sha256 text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.chapters (
  number smallint primary key check (number between 1 and 18),
  name_sanskrit text not null,
  name_iast text not null,
  title_english text not null,
  title_marathi text not null,
  summary_en text,
  summary_mr text,
  summary_status public.review_status not null default 'draft_review_pending',
  verse_count smallint not null
);

create table public.verses (
  id serial primary key,
  chapter smallint not null references public.chapters (number),
  verse smallint not null check (verse >= 0), -- 0 = supplementary (13.0)
  ref text generated always as (chapter::text || '.' || verse::text) stored unique,
  is_supplementary boolean not null default false,
  speaker_en text not null,
  speaker_sa text not null,
  sanskrit text not null,       -- lines joined with \n
  iast text not null,
  source_id text not null references public.content_sources (id),
  source_ref text not null,
  unique (chapter, verse)
);
create index verses_iast_trgm on public.verses using gin (iast gin_trgm_ops);
create index verses_sanskrit_trgm on public.verses using gin (sanskrit gin_trgm_ops);

create table public.translation_editions (
  id text primary key,
  title text not null,
  author text not null,
  lang text not null check (lang in ('en', 'mr', 'hi', 'sa')),
  license text not null,
  license_status public.license_status not null,
  source_id text references public.content_sources (id),
  is_published boolean not null default false,
  -- an edition may only be published when its license is clear
  constraint publish_requires_license check (not is_published or license_status <> 'unverified')
);

create type public.translation_kind as enum ('translation', 'bhavartha', 'explanation', 'lesson');

create table public.translations (
  id bigserial primary key,
  verse_id int not null references public.verses (id) on delete cascade,
  edition_id text not null references public.translation_editions (id),
  kind public.translation_kind not null default 'translation',
  body text not null check (length(body) between 1 and 20000),
  status public.review_status not null default 'draft_review_pending',
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now(),
  unique (verse_id, edition_id, kind)
);
create index translations_body_trgm on public.translations using gin (body gin_trgm_ops);

create table public.word_meanings (
  id bigserial primary key,
  verse_id int not null references public.verses (id) on delete cascade,
  edition_id text not null references public.translation_editions (id),
  position smallint not null,
  word_iast text not null,
  meaning_en text,
  meaning_mr text,
  status public.review_status not null default 'draft_review_pending',
  unique (verse_id, edition_id, position)
);

create table public.audio_files (
  id bigserial primary key,
  verse_id int references public.verses (id) on delete cascade,
  chapter smallint references public.chapters (number),
  kind public.audio_kind not null,
  storage_path text not null,
  artist text not null,
  license text not null,
  duration_sec numeric,
  status public.review_status not null default 'draft_review_pending',
  uploaded_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  check ((kind = 'chapter') = (chapter is not null and verse_id is null))
);

create table public.topics (
  slug text primary key,
  title_en text not null,
  title_mr text not null,
  description_en text,
  description_mr text
);
create table public.topic_verses (
  topic_slug text references public.topics (slug) on delete cascade,
  verse_id int references public.verses (id) on delete cascade,
  primary key (topic_slug, verse_id)
);

create table public.daily_shlokas (
  day date primary key,
  verse_id int not null references public.verses (id),
  chosen_by uuid references auth.users (id)
);

-- audit log for every content change (written by triggers / admin API)
create table public.content_changes (
  id bigserial primary key,
  table_name text not null,
  row_pk text not null,
  action text not null check (action in ('insert', 'update', 'delete', 'publish')),
  before jsonb,
  after jsonb,
  changed_by uuid references auth.users (id),
  changed_at timestamptz not null default now()
);

create or replace function public.log_content_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.content_changes (table_name, row_pk, action, before, after, changed_by)
  values (tg_table_name,
          coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'), ''),
          lower(tg_op),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end,
          auth.uid());
  return coalesce(new, old);
end $$;

create trigger translations_audit after insert or update or delete on public.translations
  for each row execute function public.log_content_change();
create trigger word_meanings_audit after insert or update or delete on public.word_meanings
  for each row execute function public.log_content_change();
create trigger audio_audit after insert or update or delete on public.audio_files
  for each row execute function public.log_content_change();

-- ───────────────────────── quizzes ─────────────────────────
create table public.quizzes (
  id bigserial primary key,
  title text not null,
  chapter smallint references public.chapters (number),
  level text not null check (level in ('beginner', 'intermediate', 'advanced')),
  is_published boolean not null default false
);
create table public.quiz_questions (
  id bigserial primary key,
  quiz_id bigint not null references public.quizzes (id) on delete cascade,
  kind text not null check (kind in ('mcq', 'identify', 'fill_blank', 'match', 'word_meaning')),
  prompt jsonb not null,
  options jsonb not null,
  answer_index smallint not null,
  explanation text,
  verse_id int references public.verses (id)
);

-- ───────────────────────── user data ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (length(display_name) <= 80),
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'mr')),
  created_at timestamptz not null default now()
);

create table public.bookmarks (
  user_id uuid not null references auth.users (id) on delete cascade,
  verse_ref text not null,
  is_favourite boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, verse_ref)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  verse_ref text not null,
  body text not null check (length(body) <= 10000),
  updated_at timestamptz not null default now()
);
create index notes_user on public.notes (user_id, verse_ref);

create table public.activity (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('read', 'listen')),
  verse_ref text not null,
  at timestamptz not null default now()
);
create index activity_user_at on public.activity (user_id, at desc);

create table public.quiz_results (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  quiz_key text not null,
  score smallint not null,
  total smallint not null,
  at timestamptz not null default now()
);

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  question text not null check (length(question) <= 2000),
  answer jsonb not null,
  cited_refs text[] not null default '{}',
  model text,
  input_tokens int,
  output_tokens int,
  saved boolean not null default false,
  created_at timestamptz not null default now()
);
create index ai_conversations_user on public.ai_conversations (user_id, created_at desc);

-- ───────────────────────── RLS ─────────────────────────
alter table public.user_roles enable row level security;
alter table public.content_sources enable row level security;
alter table public.chapters enable row level security;
alter table public.verses enable row level security;
alter table public.translation_editions enable row level security;
alter table public.translations enable row level security;
alter table public.word_meanings enable row level security;
alter table public.audio_files enable row level security;
alter table public.topics enable row level security;
alter table public.topic_verses enable row level security;
alter table public.daily_shlokas enable row level security;
alter table public.content_changes enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.profiles enable row level security;
alter table public.bookmarks enable row level security;
alter table public.notes enable row level security;
alter table public.activity enable row level security;
alter table public.quiz_results enable row level security;
alter table public.ai_conversations enable row level security;

-- public read of scripture & published material
create policy "read sources" on public.content_sources for select using (true);
create policy "read chapters" on public.chapters for select using (true);
create policy "read verses" on public.verses for select using (true);
create policy "read topics" on public.topics for select using (true);
create policy "read topic verses" on public.topic_verses for select using (true);
create policy "read daily" on public.daily_shlokas for select using (true);
create policy "read published editions" on public.translation_editions for select using (is_published or public.is_staff());
create policy "read published translations" on public.translations for select using (
  public.is_staff() or exists (select 1 from public.translation_editions e where e.id = edition_id and e.is_published));
create policy "read published word meanings" on public.word_meanings for select using (
  public.is_staff() or exists (select 1 from public.translation_editions e where e.id = edition_id and e.is_published));
create policy "read verified audio" on public.audio_files for select using (status = 'verified' or public.is_staff());
create policy "read published quizzes" on public.quizzes for select using (is_published or public.is_staff());
create policy "read questions of published quizzes" on public.quiz_questions for select using (
  public.is_staff() or exists (select 1 from public.quizzes q where q.id = quiz_id and q.is_published));

-- staff write access (editors edit, reviewers verify, admins everything)
create policy "editors write translations" on public.translations for all
  using (public.has_role('editor') or public.has_role('admin'))
  with check (public.has_role('editor') or public.has_role('admin'));
create policy "editors write word meanings" on public.word_meanings for all
  using (public.has_role('editor') or public.has_role('admin'))
  with check (public.has_role('editor') or public.has_role('admin'));
create policy "editors write audio" on public.audio_files for all
  using (public.has_role('editor') or public.has_role('admin'))
  with check (public.has_role('editor') or public.has_role('admin'));
create policy "admins manage editions" on public.translation_editions for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "admins manage daily" on public.daily_shlokas for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "admins manage quizzes" on public.quizzes for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "admins manage questions" on public.quiz_questions for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "admins read roles" on public.user_roles for select using (public.has_role('admin') or user_id = auth.uid());
create policy "admins manage roles" on public.user_roles for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "staff read audit" on public.content_changes for select using (public.is_staff());

-- private user data: owner only
create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own bookmarks" on public.bookmarks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notes" on public.notes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own activity" on public.activity for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own quiz results" on public.quiz_results for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own ai conversations" on public.ai_conversations for select using (user_id = auth.uid() or public.has_role('admin'));
create policy "own ai conversations update" on public.ai_conversations for update using (user_id = auth.uid()) with check (user_id = auth.uid());
-- inserts into ai_conversations happen server-side with the service role only.

-- create a profile row for every new user
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- storage bucket for audio (public read, editors write)
insert into storage.buckets (id, name, public) values ('audio', 'audio', true) on conflict do nothing;
create policy "editors upload audio" on storage.objects for insert
  with check (bucket_id = 'audio' and (public.has_role('editor') or public.has_role('admin')));
create policy "editors modify audio" on storage.objects for update
  using (bucket_id = 'audio' and (public.has_role('editor') or public.has_role('admin')));
create policy "editors delete audio" on storage.objects for delete
  using (bucket_id = 'audio' and (public.has_role('editor') or public.has_role('admin')));

-- Reader feedback, site settings (AI assistant) and editable guides (topics + everyday-life lessons).

-- ───────────────────────── reader feedback ─────────────────────────
create type public.feedback_kind as enum ('translation', 'word_meaning', 'sanskrit', 'audio', 'explanation', 'site', 'other');
create type public.feedback_status as enum ('new', 'in_progress', 'resolved', 'dismissed');

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  kind public.feedback_kind not null,
  ref text check (ref is null or ref ~ '^[0-9]{1,2}\.[0-9]{1,2}$'),
  message text not null check (length(message) between 5 and 2000),
  contact text check (contact is null or length(contact) <= 200),
  page text check (page is null or length(page) <= 300),
  user_id uuid references auth.users (id) on delete set null,
  status public.feedback_status not null default 'new',
  admin_note text check (admin_note is null or length(admin_note) <= 2000),
  handled_by uuid references auth.users (id),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index feedback_status_created on public.feedback (status, created_at desc);

-- Readers submit through a rate-limited server action (service role), never directly.
-- Signed-in readers may see their own reports; staff see all; editors and admins triage.
alter table public.feedback enable row level security;
create policy "own feedback" on public.feedback for select using (user_id = auth.uid() or public.is_staff());
create policy "staff triage feedback" on public.feedback for update
  using (public.has_role('admin') or public.has_role('editor'))
  with check (public.has_role('admin') or public.has_role('editor'));
create policy "admins delete feedback" on public.feedback for delete using (public.has_role('admin'));

create or replace function public.feedback_triage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- triage may change only status and the note; the reader's words are kept as written
  if new.kind is distinct from old.kind or new.ref is distinct from old.ref or new.message is distinct from old.message
     or new.contact is distinct from old.contact or new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at then
    raise exception 'feedback text cannot be edited' using errcode = 'check_violation';
  end if;
  if new.status is distinct from old.status or new.admin_note is distinct from old.admin_note then
    new.handled_by := auth.uid(); new.handled_at := now();
  end if;
  return new;
end $$;
create trigger feedback_triage before update on public.feedback for each row execute function public.feedback_triage();

-- ───────────────────────── site settings ─────────────────────────
-- Non-secret configuration only (keys stay in environment variables). Validated by the app (zod) on write and read.
create table public.app_settings (
  key text primary key check (key in ('ai')),
  value jsonb not null,
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create policy "read settings" on public.app_settings for select using (true);
create policy "admins manage settings" on public.app_settings for all using (public.has_role('admin')) with check (public.has_role('admin'));
create trigger app_settings_audit after insert or update or delete on public.app_settings
  for each row execute function public.log_content_change();

-- ───────────────────────── guides: topics and everyday-life lessons ─────────────────────────
-- Each row overrides (or adds to) the repository JSON with the same slug. Verse references are checked by the app
-- against the Sanskrit text before saving and again when read, so a guide can never cite a verse that does not exist.
create table public.content_guides (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('topic', 'life')),
  slug text not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  data jsonb not null,
  is_published boolean not null default false,
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now(),
  unique (kind, slug)
);
alter table public.content_guides enable row level security;
create policy "read published guides" on public.content_guides for select using (is_published or public.is_staff());
create policy "editors write guides" on public.content_guides for insert
  with check (public.has_role('admin') or public.has_role('editor'));
create policy "editors update guides" on public.content_guides for update
  using (public.has_role('admin') or public.has_role('editor')) with check (public.has_role('admin') or public.has_role('editor'));
create policy "admins delete guides" on public.content_guides for delete using (public.has_role('admin'));

create or replace function public.guide_publish_rule() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- only an admin can publish (or keep published) a guide; an editor's change returns it to unpublished
  if new.is_published and not public.has_role('admin') then new.is_published := false; end if;
  new.updated_by := auth.uid(); new.updated_at := now();
  return new;
end $$;
create trigger guide_publish_rule before insert or update on public.content_guides for each row execute function public.guide_publish_rule();
create trigger content_guides_audit after insert or update or delete on public.content_guides
  for each row execute function public.log_content_change();

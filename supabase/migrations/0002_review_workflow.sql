-- Review workflow: what the public can read, who may change what, and an audit trail.
--  * The public (anon key) sees only VERIFIED translations / word meanings of PUBLISHED editions.
--  * Editors write content; any content change sends the row back to draft_review_pending.
--  * Reviewers (or admins) change review status. A reviewer cannot verify their own edit.
--  * Every change is recorded in content_changes.

alter table public.word_meanings
  add column if not exists updated_by uuid references auth.users (id),
  add column if not exists updated_at timestamptz not null default now();

drop policy if exists "read published translations" on public.translations;
create policy "read published translations" on public.translations for select using (
  public.is_staff() or (status = 'verified' and exists (select 1 from public.translation_editions e where e.id = edition_id and e.is_published)));
drop policy if exists "read published word meanings" on public.word_meanings;
create policy "read published word meanings" on public.word_meanings for select using (
  public.is_staff() or (status = 'verified' and exists (select 1 from public.translation_editions e where e.id = edition_id and e.is_published)));

create policy "reviewers review translations" on public.translations for update
  using (public.has_role('reviewer')) with check (public.has_role('reviewer'));
create policy "reviewers review word meanings" on public.word_meanings for update
  using (public.has_role('reviewer')) with check (public.has_role('reviewer'));
create policy "reviewers review audio" on public.audio_files for update
  using (public.has_role('reviewer')) with check (public.has_role('reviewer'));
create policy "staff edit chapter summaries" on public.chapters for update
  using (public.is_staff()) with check (public.is_staff());

-- Generic guard for translations, word_meanings and audio_files.
create or replace function public.enforce_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  is_admin boolean := public.has_role('admin');
  can_edit boolean := is_admin or public.has_role('editor');
  can_review boolean := is_admin or public.has_role('reviewer');
  meta text[] := array['status', 'updated_by', 'updated_at', 'uploaded_by', 'created_at'];
  author uuid;
begin
  if uid is null then return new; end if; -- service role, seed scripts and migrations
  if tg_op = 'INSERT' then
    if new.status <> 'draft_review_pending' then
      raise exception 'New content must start as draft_review_pending' using errcode = '42501';
    end if;
    return jsonb_populate_record(new, jsonb_build_object('updated_by', uid, 'uploaded_by', uid, 'updated_at', now()));
  end if;
  if (to_jsonb(new) - meta) is distinct from (to_jsonb(old) - meta) then
    if not can_edit then raise exception 'Only editors can change content' using errcode = '42501'; end if;
    -- any content change needs a fresh review, whoever makes it
    return jsonb_populate_record(new, jsonb_build_object('status', 'draft_review_pending', 'updated_by', uid, 'updated_at', now()));
  end if;
  if new.status is distinct from old.status then
    if not can_review then raise exception 'Only reviewers can change review status' using errcode = '42501'; end if;
    author := coalesce((to_jsonb(old) ->> 'updated_by')::uuid, (to_jsonb(old) ->> 'uploaded_by')::uuid);
    if new.status = 'verified' and author = uid and not is_admin then
      raise exception 'Content must be verified by someone other than its last editor' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger review_translations before insert or update on public.translations for each row execute function public.enforce_review();
create trigger review_word_meanings before insert or update on public.word_meanings for each row execute function public.enforce_review();
create trigger review_audio before insert or update on public.audio_files for each row execute function public.enforce_review();

-- Chapters: staff may only touch the summaries; the names, numbering and counts are fixed.
alter table public.chapters add column if not exists summary_updated_by uuid references auth.users (id);
create or replace function public.enforce_chapter_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return new; end if;
  if (to_jsonb(new) - array['summary_en', 'summary_mr', 'summary_status', 'summary_updated_by'])
     is distinct from (to_jsonb(old) - array['summary_en', 'summary_mr', 'summary_status', 'summary_updated_by']) then
    raise exception 'Only chapter summaries can be edited' using errcode = '42501';
  end if;
  if (new.summary_en, new.summary_mr) is distinct from (old.summary_en, old.summary_mr) then
    if not (public.has_role('editor') or public.has_role('admin')) then raise exception 'Only editors can change content' using errcode = '42501'; end if;
    new.summary_status := 'draft_review_pending';
    new.summary_updated_by := uid;
  elsif new.summary_status is distinct from old.summary_status then
    if not (public.has_role('reviewer') or public.has_role('admin')) then raise exception 'Only reviewers can change review status' using errcode = '42501'; end if;
    if new.summary_status = 'verified' and old.summary_updated_by = uid and not public.has_role('admin') then
      raise exception 'Content must be verified by someone other than its last editor' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger review_chapters before update on public.chapters for each row execute function public.enforce_chapter_review();

-- Audit: also chapters, daily verse, editions, quizzes and roles.
create or replace function public.log_content_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb := coalesce(to_jsonb(new), to_jsonb(old));
begin
  insert into public.content_changes (table_name, row_pk, action, before, after, changed_by)
  values (tg_table_name,
          coalesce(r ->> 'id', r ->> 'number', r ->> 'day', r ->> 'slug', (r ->> 'user_id') || ':' || (r ->> 'role'), ''),
          lower(tg_op),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end,
          auth.uid());
  return coalesce(new, old);
end $$;
create trigger audit_chapters after update on public.chapters for each row execute function public.log_content_change();
create trigger audit_daily after insert or update or delete on public.daily_shlokas for each row execute function public.log_content_change();
create trigger audit_editions after insert or update or delete on public.translation_editions for each row execute function public.log_content_change();
create trigger audit_quizzes after insert or update or delete on public.quizzes for each row execute function public.log_content_change();
create trigger audit_roles after insert or delete on public.user_roles for each row execute function public.log_content_change();

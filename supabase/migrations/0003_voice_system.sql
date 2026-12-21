-- Voice system: AI narration voices that an administrator auditions and approves, kept strictly separate from
-- human recordings. Sanskrit recitation can only ever be a human recording.
--  * voice_profiles: a provider voice + model + settings, per language; at most one approved voice per language.
--  * voice_samples: audition clips (private bucket "voice-auditions"), never shown on the public site.
--  * audio_files.origin: 'human' or 'ai_generated'; AI audio must name the approved voice profile it came from.
--  * A verified (published) recording can be replaced or deleted only by an admin.
-- New enum values are added here but not used as literals in this file (Postgres forbids that in one transaction).

alter type public.audio_kind add value if not exists 'marathi_bhavarth';
alter type public.audio_kind add value if not exists 'english_explanation';
create type public.audio_origin as enum ('human', 'ai_generated');
create type public.voice_status as enum ('candidate', 'approved', 'rejected');

create table public.voice_profiles (
  id bigserial primary key,
  lang text not null check (lang in ('mr', 'en')),
  provider text not null,
  voice_id text not null,
  voice_name text not null,
  -- for a shared-library voice: its owner id, so it can be added to the account if the provider requires that
  library_owner_id text,
  model_id text not null,
  settings jsonb not null,
  status public.voice_status not null default 'candidate',
  notes text,
  -- the admin confirms the provider plan grants commercial use of generated audio before a voice can be approved
  commercial_rights_confirmed boolean not null default false,
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users (id),
  decided_at timestamptz,
  unique (lang, provider, voice_id, model_id),
  check (status <> 'approved' or commercial_rights_confirmed)
);
create unique index voice_profiles_one_approved_per_lang on public.voice_profiles (lang) where status = 'approved';

create table public.voice_samples (
  id bigserial primary key,
  profile_id bigint not null references public.voice_profiles (id) on delete cascade,
  ref text not null check (ref ~ '^\d{1,2}\.\d{1,2}$'),
  kind text not null check (kind in ('marathi', 'english', 'marathi_bhavarth', 'english_explanation')),
  text_hash text not null,
  storage_path text not null,
  characters int,
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now(),
  unique (profile_id, ref, kind, text_hash)
);

alter table public.audio_files
  add column origin public.audio_origin not null default 'human',
  add column voice_profile_id bigint references public.voice_profiles (id),
  add column text_hash text,
  add constraint audio_sanskrit_is_human check (origin = 'human' or kind not in ('sanskrit', 'sanskrit_slow')),
  add constraint audio_origin_voice check ((origin = 'ai_generated') = (voice_profile_id is not null and text_hash is not null));
-- the same text in the same voice is generated once
create unique index audio_files_ai_dedupe on public.audio_files (verse_id, kind, voice_profile_id, text_hash) where origin = 'ai_generated';

-- AI audio may only come from an approved voice of the right language.
create or replace function public.enforce_ai_audio() returns trigger
language plpgsql security definer set search_path = public as $$
declare v public.voice_profiles;
begin
  if new.origin <> 'ai_generated' then return new; end if;
  select * into v from public.voice_profiles where id = new.voice_profile_id;
  if v.status is distinct from 'approved' then
    raise exception 'AI audio must use an approved voice' using errcode = '42501';
  end if;
  if (v.lang = 'mr') <> (new.kind::text in ('marathi', 'marathi_bhavarth')) then
    raise exception 'Voice language does not match the audio kind' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger audio_ai_voice before insert or update of origin, voice_profile_id, kind on public.audio_files
  for each row execute function public.enforce_ai_audio();

-- Published recordings are never overwritten or removed except by an admin (the UI asks for confirmation).
create or replace function public.protect_verified_audio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or old.status <> 'verified' or public.has_role('admin') then return coalesce(new, old); end if;
  if tg_op = 'DELETE' or new.storage_path is distinct from old.storage_path then
    raise exception 'Only an admin can replace or delete a published recording' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger audio_protect_verified before update or delete on public.audio_files
  for each row execute function public.protect_verified_audio();

-- Approval bookkeeping.
create or replace function public.voice_decision() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.decided_by := auth.uid();
    new.decided_at := now();
  end if;
  return new;
end $$;
create trigger voice_profiles_decision before update on public.voice_profiles
  for each row execute function public.voice_decision();
create trigger voice_profiles_audit after insert or update or delete on public.voice_profiles
  for each row execute function public.log_content_change();

alter table public.voice_profiles enable row level security;
alter table public.voice_samples enable row level security;
create policy "admins manage voices" on public.voice_profiles for all using (public.has_role('admin')) with check (public.has_role('admin'));
-- editors/reviewers can see which voice an AI recording used
create policy "staff read voices" on public.voice_profiles for select using (public.is_staff());
create policy "admins manage voice samples" on public.voice_samples for all using (public.has_role('admin')) with check (public.has_role('admin'));

-- Private bucket for audition clips (admins only; served through short-lived signed URLs).
insert into storage.buckets (id, name, public) values ('voice-auditions', 'voice-auditions', false) on conflict do nothing;
create policy "admins read auditions" on storage.objects for select using (bucket_id = 'voice-auditions' and public.has_role('admin'));
create policy "admins write auditions" on storage.objects for insert with check (bucket_id = 'voice-auditions' and public.has_role('admin'));
create policy "admins delete auditions" on storage.objects for delete using (bucket_id = 'voice-auditions' and public.has_role('admin'));

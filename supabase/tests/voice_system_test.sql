-- Voice system tests. Run after 00_supabase_stubs.sql, all migrations, rls_test.sql and review_workflow_test.sql.
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000ad', '{}') on conflict do nothing;
insert into user_roles values ('00000000-0000-0000-0000-0000000000ad', 'admin') on conflict do nothing;
grant usage, select on all sequences in schema public to authenticated;
grant all on all tables in schema public to authenticated;

create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create or replace function pg_temp.expect_error(sql text, msg text) returns void language plpgsql as $$
begin
  begin execute sql; exception when insufficient_privilege or check_violation or unique_violation then return; end;
  raise exception 'VOICE FAIL: %', msg;
end $$;

set role authenticated;
-- an editor cannot create or see audition data
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect_error($$insert into voice_profiles (lang, provider, voice_id, voice_name, model_id, settings) values ('mr', 'elevenlabs', 'v1', 'X', 'm', '{}')$$, 'editor created a voice profile');

-- admin auditions two Marathi voices
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
insert into voice_profiles (lang, provider, voice_id, voice_name, model_id, settings) values
  ('mr', 'elevenlabs', 'v1', 'Voice One', 'eleven_v3', '{}'), ('mr', 'elevenlabs', 'v2', 'Voice Two', 'eleven_v3', '{}'), ('en', 'elevenlabs', 'v3', 'Voice Three', 'eleven_multilingual_v2', '{}');
insert into voice_samples (profile_id, ref, kind, text_hash, storage_path) select id, '2.47', 'marathi', 'h1', 'x.mp3' from voice_profiles where voice_id = 'v1';
select pg_temp.expect_error($$insert into voice_samples (profile_id, ref, kind, text_hash, storage_path) select id, '2.47', 'marathi', 'h1', 'y.mp3' from voice_profiles where voice_id = 'v1'$$, 'duplicate sample generated');
select pg_temp.expect_error($$insert into voice_samples (profile_id, ref, kind, text_hash, storage_path) select id, '2.47', 'sanskrit', 'h2', 'y.mp3' from voice_profiles where voice_id = 'v1'$$, 'AI sample of Sanskrit');
-- approval needs commercial rights confirmed; only one approved voice per language
select pg_temp.expect_error($$update voice_profiles set status = 'approved' where voice_id = 'v1'$$, 'approved without commercial rights');
update voice_profiles set status = 'approved', commercial_rights_confirmed = true where voice_id = 'v1';
select pg_temp.expect_error($$update voice_profiles set status = 'approved', commercial_rights_confirmed = true where voice_id = 'v2'$$, 'two approved Marathi voices');
do $$ begin
  if (select decided_by from voice_profiles where voice_id = 'v1') <> '00000000-0000-0000-0000-0000000000ad' then raise exception 'VOICE FAIL: decision not recorded'; end if;
end $$;

-- AI audio: never Sanskrit, only approved voices, language must match, no duplicates
select pg_temp.expect_error($$insert into audio_files (verse_id, kind, storage_path, artist, license, origin, voice_profile_id, text_hash)
  select (select id from verses where ref = '2.47'), 'sanskrit', 'p', 'AI', 'l', 'ai_generated', id, 'h' from voice_profiles where voice_id = 'v1'$$, 'AI Sanskrit audio accepted');
select pg_temp.expect_error($$insert into audio_files (verse_id, kind, storage_path, artist, license, origin, voice_profile_id, text_hash)
  select (select id from verses where ref = '2.47'), 'marathi', 'p', 'AI', 'l', 'ai_generated', id, 'h' from voice_profiles where voice_id = 'v2'$$, 'unapproved voice used');
select pg_temp.expect_error($$insert into audio_files (verse_id, kind, storage_path, artist, license, origin, voice_profile_id, text_hash)
  select (select id from verses where ref = '2.47'), 'english', 'p', 'AI', 'l', 'ai_generated', id, 'h' from voice_profiles where voice_id = 'v1'$$, 'Marathi voice used for English');
select pg_temp.expect_error($$insert into audio_files (verse_id, kind, storage_path, artist, license, origin) values ((select id from verses where ref = '2.47'), 'marathi', 'p', 'AI', 'l', 'ai_generated')$$, 'AI audio without a voice');
insert into audio_files (verse_id, kind, storage_path, artist, license, origin, voice_profile_id, text_hash)
  select (select id from verses where ref = '2.47'), 'marathi', 'ai/2.47/marathi.mp3', 'AI voice', 'l', 'ai_generated', id, 'h' from voice_profiles where voice_id = 'v1';
select pg_temp.expect_error($$insert into audio_files (verse_id, kind, storage_path, artist, license, origin, voice_profile_id, text_hash)
  select (select id from verses where ref = '2.47'), 'marathi', 'ai/2.47/marathi-2.mp3', 'AI voice', 'l', 'ai_generated', id, 'h' from voice_profiles where voice_id = 'v1'$$, 'duplicate AI audio');

-- human Sanskrit recording by an editor; a reviewer publishes it; then only an admin may replace or delete it
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into audio_files (verse_id, kind, storage_path, artist, license) values ((select id from verses where ref = '2.47'), 'sanskrit', 'verses/2.47/sanskrit-1.mp3', 'Pandit X', 'Written permission');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
update audio_files set status = 'verified' where storage_path = 'verses/2.47/sanskrit-1.mp3';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect_error($$update audio_files set storage_path = 'verses/2.47/sanskrit-2.mp3' where storage_path = 'verses/2.47/sanskrit-1.mp3'$$, 'editor overwrote a published recording');
select pg_temp.expect_error($$delete from audio_files where storage_path = 'verses/2.47/sanskrit-1.mp3'$$, 'editor deleted a published recording');
do $$ begin
  if (select count(*) from audio_files where storage_path = 'verses/2.47/sanskrit-1.mp3' and status = 'verified' and origin = 'human') <> 1 then
    raise exception 'VOICE FAIL: published recording changed';
  end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
delete from audio_files where storage_path = 'verses/2.47/sanskrit-1.mp3';
do $$ begin raise notice 'Voice system tests passed'; end $$;
reset role;

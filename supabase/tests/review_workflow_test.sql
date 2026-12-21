-- Review workflow tests. Run after 00_supabase_stubs.sql, all migrations and rls_test.sql.
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000e1', '{}'), ('00000000-0000-0000-0000-0000000000e2', '{}'), ('00000000-0000-0000-0000-0000000000f1', '{}');
insert into user_roles values ('00000000-0000-0000-0000-0000000000e1', 'editor'), ('00000000-0000-0000-0000-0000000000e2', 'editor'), ('00000000-0000-0000-0000-0000000000f1', 'reviewer');
insert into content_sources (id, name, license, license_status) values ('t', 't', 't', 'original');
insert into chapters (number, name_sanskrit, name_iast, title_english, title_marathi, verse_count) values (2, 'x', 'x', 'x', 'x', 72);
insert into verses (chapter, verse, speaker_en, speaker_sa, sanskrit, iast, source_id, source_ref) values (2, 47, 'K', 'K', 'S', 'I', 't', '2.47');
insert into translation_editions (id, title, author, lang, license, license_status, is_published) values ('ed-en', 't', 't', 'en', 'CC BY-SA', 'original', true);
grant select on all tables in schema public to anon;
grant usage on schema public to anon;

create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
create or replace function pg_temp.expect_denied(sql text, msg text) returns void language plpgsql as $$
begin
  begin execute sql; exception when insufficient_privilege then return; end;
  raise exception 'WORKFLOW FAIL: %', msg;
end $$;

set role authenticated;
-- plain user (a) cannot write content
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_denied($$insert into translations (verse_id, edition_id, body) values ((select id from verses where ref = '2.47'), 'ed-en', 'x')$$, 'plain user inserted a translation');

-- editor e1 writes a draft; cannot insert as verified
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect_denied($$insert into translations (verse_id, edition_id, body, status) values ((select id from verses where ref = '2.47'), 'ed-en', 'x', 'verified')$$, 'editor inserted pre-verified content');
insert into translations (verse_id, edition_id, body) values ((select id from verses where ref = '2.47'), 'ed-en', 'Your right is to action alone.');
do $$ begin
  if (select updated_by from translations limit 1) <> '00000000-0000-0000-0000-0000000000e1' then raise exception 'WORKFLOW FAIL: author not recorded'; end if;
end $$;
-- editor cannot verify (not a reviewer)
select pg_temp.expect_denied($$update translations set status = 'verified'$$, 'editor verified content');

-- anon cannot see the draft
reset role; set role anon; select pg_temp.as_user('');
do $$ begin if (select count(*) from translations) <> 0 then raise exception 'WORKFLOW FAIL: public can read a draft'; end if; end $$;
reset role; set role authenticated;

-- reviewer f1 verifies; reviewer cannot change the text
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_denied($$update translations set body = 'changed by reviewer'$$, 'reviewer edited content');
update translations set status = 'verified';

reset role; set role anon; select pg_temp.as_user('');
do $$ begin if (select count(*) from translations) <> 1 then raise exception 'WORKFLOW FAIL: public cannot read verified text'; end if; end $$;
reset role; set role authenticated;

-- editor e2 edits the verified text -> it goes back to draft automatically
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
update translations set body = 'Your right is to action alone, never to its fruits.', status = 'verified';
do $$ begin if (select status from translations limit 1) <> 'draft_review_pending' then raise exception 'WORKFLOW FAIL: edit did not reset review'; end if; end $$;

-- four-eyes rule: an editor who is also a reviewer cannot verify their own edit
reset role; insert into user_roles values ('00000000-0000-0000-0000-0000000000e2', 'reviewer'); set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect_denied($$update translations set status = 'verified'$$, 'self-verification allowed');

-- chapters: only summaries are editable; edits reset review; reviewer verifies
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect_denied($$update chapters set verse_count = 73 where number = 2$$, 'staff changed verse count');
update chapters set summary_en = 'Arjuna is taught about the self.', summary_status = 'verified' where number = 2;
do $$ begin if (select summary_status from chapters where number = 2) <> 'draft_review_pending' then raise exception 'WORKFLOW FAIL: chapter edit not reset'; end if; end $$;
select pg_temp.expect_denied($$update chapters set summary_status = 'verified' where number = 2$$, 'editor verified own chapter summary');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
update chapters set summary_status = 'verified' where number = 2;

-- plain user cannot touch chapters (RLS filters the row: zero rows updated)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update chapters set summary_en = 'vandal' where number = 2;
do $$ begin if (select summary_en from chapters where number = 2) = 'vandal' then raise exception 'WORKFLOW FAIL: plain user edited a chapter'; end if; end $$;

-- audit trail recorded the changes with their authors
reset role;
do $$ begin
  if (select count(*) from content_changes where table_name = 'translations' and changed_by is not null) < 3 then raise exception 'WORKFLOW FAIL: translation audit missing'; end if;
  if (select count(*) from content_changes where table_name = 'chapters') < 2 then raise exception 'WORKFLOW FAIL: chapter audit missing'; end if;
  raise notice 'Review workflow tests passed';
end $$;

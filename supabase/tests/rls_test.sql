-- Run against a scratch database after 00_supabase_stubs.sql and the migrations:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_stubs.sql -f supabase/migrations/0001_init.sql -f supabase/tests/rls_test.sql
grant usage on schema public, auth to authenticated;
grant all on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a', '{}'), ('00000000-0000-0000-0000-00000000000b', '{}');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into notes (user_id, verse_ref, body) values ('00000000-0000-0000-0000-00000000000a', '2.47', 'A private');
insert into bookmarks (user_id, verse_ref) values ('00000000-0000-0000-0000-00000000000a', '2.47');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin
  if (select count(*) from notes) <> 0 or (select count(*) from bookmarks) <> 0 then raise exception 'RLS LEAK: B can read A''s data'; end if;
  begin
    insert into notes (user_id, verse_ref, body) values ('00000000-0000-0000-0000-00000000000a', '2.47', 'forged');
    raise exception 'RLS FAIL: B forged a note for A';
  exception when insufficient_privilege then null; end;
  update notes set body = 'hacked';
  begin
    insert into translation_editions (id, title, author, lang, license, license_status) values ('x', 'x', 'x', 'en', 'x', 'unverified');
    raise exception 'RLS FAIL: non-admin created an edition';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin
  if (select body from notes limit 1) <> 'A private' then raise exception 'RLS FAIL: note was modified by another user'; end if;
  raise notice 'RLS tests passed';
end $$;

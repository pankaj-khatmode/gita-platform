-- Feedback, settings and guides tests. Run after all migrations and the earlier tests.
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000ad', '{}'), ('00000000-0000-0000-0000-0000000000e1', '{}'),
  ('00000000-0000-0000-0000-0000000000a1', '{}'), ('00000000-0000-0000-0000-0000000000a2', '{}') on conflict do nothing;
insert into user_roles values ('00000000-0000-0000-0000-0000000000ad', 'admin'), ('00000000-0000-0000-0000-0000000000e1', 'editor') on conflict do nothing;
grant all on all tables in schema public to authenticated;

-- submitted by the server (service role bypasses RLS)
insert into feedback (kind, ref, message, user_id) values
  ('translation', '2.47', 'The Marathi translation of the second line seems incomplete.', '00000000-0000-0000-0000-0000000000a1'),
  ('audio', '1.1', 'Audio is too quiet.', null);
do $$ begin
  begin insert into feedback (kind, ref, message) values ('other', '99', 'bad ref'); raise exception 'FB FAIL: bad ref accepted';
  exception when check_violation then null; end;
  begin insert into feedback (kind, message) values ('other', 'hi'); raise exception 'FB FAIL: too-short message accepted';
  exception when check_violation then null; end;
end $$;

create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
set role authenticated;

-- a reader sees only their own report and cannot insert directly
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ begin
  if (select count(*) from feedback) <> 1 then raise exception 'FB FAIL: reader sees others'' feedback'; end if;
  begin insert into feedback (kind, message) values ('site', 'direct insert should fail'); raise exception 'FB FAIL: direct insert allowed';
  exception when insufficient_privilege then null; end;
  update feedback set status = 'resolved';
  if (select count(*) from feedback where status = 'resolved') <> 0 then raise exception 'FB FAIL: reader triaged'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
do $$ begin if (select count(*) from feedback) <> 0 then raise exception 'FB FAIL: other reader sees feedback'; end if; end $$;

-- an editor triages; the reader's text cannot be altered; who/when is recorded
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
update feedback set status = 'in_progress', admin_note = 'Checking against the Sanskrit' where ref = '2.47';
do $$ begin
  if (select handled_by from feedback where ref = '2.47') <> '00000000-0000-0000-0000-0000000000e1' then raise exception 'FB FAIL: handler not recorded'; end if;
  begin update feedback set message = 'rewritten' where ref = '2.47'; raise exception 'FB FAIL: message edited';
  exception when check_violation then null; end;
end $$;

-- settings: anyone reads, only admins write
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
do $$ begin
  begin insert into app_settings (key, value) values ('ai', '{"enabled": false}'); raise exception 'FB FAIL: editor wrote settings';
  exception when insufficient_privilege then null; end;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
insert into app_settings (key, value) values ('ai', '{"enabled": true, "dailyLimit": 50}');
do $$ begin
  begin insert into app_settings (key, value) values ('api_key', '"x"'); raise exception 'FB FAIL: unknown setting key';
  exception when check_violation then null; end;
end $$;

-- guides: an editor's write is unpublished; an admin publishes; the public sees only published
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into content_guides (kind, slug, data, is_published) values ('life', 'stress', '{"titleEn": "Stress"}', true);
do $$ begin
  if (select is_published from content_guides where slug = 'stress') then raise exception 'FB FAIL: editor published a guide'; end if;
  begin delete from content_guides where slug = 'stress';
    if not exists (select 1 from content_guides where slug = 'stress') then raise exception 'FB FAIL: editor deleted a guide'; end if;
  end;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ begin if (select count(*) from content_guides) <> 0 then raise exception 'FB FAIL: public sees unpublished guide'; end if; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
update content_guides set is_published = true where slug = 'stress';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ begin if (select count(*) from content_guides) <> 1 then raise exception 'FB FAIL: published guide hidden'; end if; end $$;
-- an editor edit unpublishes it again (re-review by an admin)
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
update content_guides set data = '{"titleEn": "Stress and worry"}' where slug = 'stress';
do $$ begin if (select is_published from content_guides where slug = 'stress') then raise exception 'FB FAIL: edit kept it published'; end if; end $$;
reset role;
do $$ begin
  if not exists (select 1 from content_changes where table_name = 'content_guides') then raise exception 'FB FAIL: guide change not logged'; end if;
end $$;
do $$ begin raise notice 'Feedback, settings and guides tests passed'; end $$;

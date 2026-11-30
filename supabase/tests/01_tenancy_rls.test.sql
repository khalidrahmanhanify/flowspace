-- FlowSpace tenancy & RLS test suite.
-- Runs as a psql script (scripts/test-rls.mjs). Every assertion raises on failure, and
-- ON_ERROR_STOP aborts the run, so reaching the end means every check passed.
--
-- Cast: A owns "alpha"; B owns "beta" (an unrelated tenant); C joins alpha as member,
-- D as admin, V as viewer; U has an unverified email.

-- ---------------------------------------------------------------------------
-- Test helpers (invoker functions: they run with whatever role is active)
-- ---------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;
create table tests.ids (key text primary key, id uuid not null);
create table tests.tokens (key text primary key, token text not null);
grant select, insert on tests.ids, tests.tokens to authenticated;

create function tests.id(p_key text) returns uuid language sql stable as $$
  select id from tests.ids where key = p_key;
$$;
create function tests.tok(p_key text) returns text language sql stable as $$
  select token from tests.tokens where key = p_key;
$$;
create function tests.uid(p_who text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || p_who || '1')::uuid;
$$;
create function tests.login(p_who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', tests.uid(p_who), 'role', 'authenticated')::text, false);
end;
$$;
create function tests.throws(p_sql text, p_expect text, p_label text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    -- p_expect is either a SQLSTATE (5 chars) or an exact error message.
    if sqlstate = p_expect or sqlerrm = p_expect then
      raise notice 'ok - %', p_label;
      return;
    end if;
    raise exception 'FAIL % -> expected %, got % (%)', p_label, p_expect, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL % -> expected error %, but statement succeeded', p_label, p_expect;
end;
$$;
create function tests.affects(p_sql text, p_rows integer, p_label text) returns void language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  if n <> p_rows then
    raise exception 'FAIL % -> expected % row(s), got %', p_label, p_rows, n;
  end if;
  raise notice 'ok - %', p_label;
end;
$$;
create function tests.eq(p_actual bigint, p_expected bigint, p_label text) returns void language plpgsql as $$
begin
  if p_actual is distinct from p_expected then
    raise exception 'FAIL % -> expected %, got %', p_label, p_expected, p_actual;
  end if;
  raise notice 'ok - %', p_label;
end;
$$;
create function tests.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'FAIL %', p_label; end if;
  raise notice 'ok - %', p_label;
end;
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  (tests.uid('a'), 'alice@example.test', now(), '{"display_name":"Alice"}'),
  (tests.uid('b'), 'bob@example.test', now(), '{"display_name":"Bob"}'),
  (tests.uid('c'), 'carol@example.test', now(), '{"display_name":"Carol"}'),
  (tests.uid('d'), 'dan@example.test', now(), '{"display_name":"Dan"}'),
  (tests.uid('e'), 'vera@example.test', now(), '{"display_name":"Vera"}'),
  (tests.uid('f'), 'unverified@example.test', null, '{}');

select tests.eq((select count(*) from public.profiles), 6, 'profiles auto-created for new auth users');

-- ---------------------------------------------------------------------------
-- Workspace creation
-- ---------------------------------------------------------------------------
select tests.login('a');
set role authenticated;
insert into tests.ids select 'ws_alpha', id from public.create_workspace('Alpha', 'alpha-team', 'Alpha team', 'Europe/London');
select tests.eq((select count(*) from public.workspace_members where workspace_id = tests.id('ws_alpha') and role = 'owner'), 1,
  'creator becomes the owner');
reset role;

select tests.login('b');
set role authenticated;
insert into tests.ids select 'ws_beta', id from public.create_workspace('Beta', 'beta-team');
select tests.throws($$select public.create_workspace('Dup', 'alpha-team')$$, '23505', 'workspace slugs are unique');
select tests.throws($$select public.create_workspace('Bad tz', 'bad-tz', null, 'Mars/Olympus')$$, '22023', 'invalid timezone rejected');
reset role;

select tests.login('f');
set role authenticated;
select tests.throws($$select public.create_workspace('Nope', 'nope-team')$$, 'EMAIL_NOT_VERIFIED', 'unverified email cannot create a workspace');
reset role;

-- anon has no table access at all
set role anon;
select tests.throws($$select * from public.workspaces$$, '42501', 'anon cannot read workspaces');
select tests.throws($$select * from public.tasks$$, '42501', 'anon cannot read tasks');
select tests.throws($$select public.create_workspace('x', 'anon-ws')$$, '42501', 'anon cannot call RPCs');
reset role;

-- ---------------------------------------------------------------------------
-- Invitations
-- ---------------------------------------------------------------------------
select tests.login('a');
set role authenticated;
insert into tests.tokens select 'carol', token from public.create_invitation(tests.id('ws_alpha'), 'Carol@Example.test', 'member');
insert into tests.tokens select 'dan', token from public.create_invitation(tests.id('ws_alpha'), 'dan@example.test', 'admin');
insert into tests.tokens select 'vera', token from public.create_invitation(tests.id('ws_alpha'), null, 'viewer');
insert into tests.tokens select 'revoked', token from public.create_invitation(tests.id('ws_alpha'), null, 'member');
insert into tests.tokens select 'expired', token from public.create_invitation(tests.id('ws_alpha'), null, 'member', 1);
select tests.throws($$select public.create_invitation(tests.id('ws_alpha'), null, 'owner')$$, 'INVALID_ROLE', 'owner role can never be invited');
select tests.throws($$select public.create_invitation(tests.id('ws_alpha'), 'alice@example.test', 'member')$$, 'ALREADY_MEMBER', 'cannot invite an existing member');
select public.revoke_invitation(i.id) from public.workspace_invitations i
  where i.token_hash = extensions.digest(tests.tok('revoked'), 'sha256');
reset role;

select tests.ok((select bool_and(length(t.token) = 64) from tests.tokens t), 'tokens are 256-bit hex');
select tests.eq((select count(*) from public.workspace_invitations i join tests.tokens t on encode(i.token_hash, 'hex') = t.token), 0,
  'raw tokens are not stored');
update public.workspace_invitations set created_at = now() - interval '3 hours', expires_at = now() - interval '1 hour'
  where token_hash = extensions.digest(tests.tok('expired'), 'sha256');

-- An outsider cannot even see invitations of another workspace.
select tests.login('b');
set role authenticated;
select tests.eq((select count(*) from public.workspace_invitations), 0, 'outsider sees no invitations');
select tests.throws($$select public.create_invitation(tests.id('ws_alpha'), null, 'member')$$, 'FORBIDDEN', 'outsider cannot invite into another workspace');
select tests.throws($$select public.accept_invitation(tests.tok('carol'))$$, 'INVITATION_WRONG_ACCOUNT', 'email-bound invite rejects other accounts');
select tests.throws($$select public.accept_invitation(tests.tok('revoked'))$$, 'INVITATION_REVOKED', 'revoked invite rejected');
select tests.throws($$select public.accept_invitation(tests.tok('expired'))$$, 'INVITATION_EXPIRED', 'expired invite rejected');
select tests.throws($$select public.accept_invitation(repeat('0', 64))$$, 'INVITATION_INVALID', 'unknown token rejected');
select tests.ok((select status = 'pending' and workspace_name = 'Alpha' and email_matches = false from public.get_invitation(tests.tok('carol'))),
  'invite preview reports wrong account without leaking the address');
reset role;

select tests.login('f');
set role authenticated;
select tests.throws($$select public.accept_invitation(tests.tok('vera'))$$, 'EMAIL_NOT_VERIFIED', 'unverified email cannot accept');
reset role;

select tests.login('c');
set role authenticated;
select tests.ok(public.accept_invitation(tests.tok('carol')) = 'alpha-team', 'carol accepts member invite');
reset role;
select tests.login('b');
set role authenticated;
select tests.throws($$select public.accept_invitation(tests.tok('carol'))$$, 'INVITATION_USED', 'invitation is single-use');
reset role;
select tests.login('d');
set role authenticated;
select public.accept_invitation(tests.tok('dan'));
reset role;
select tests.login('e');
set role authenticated;
select public.accept_invitation(tests.tok('vera'));
reset role;

select tests.eq((select count(*) from public.workspace_members where workspace_id = tests.id('ws_alpha')), 4, 'alpha has 4 members');
select tests.ok((select role = 'admin' from public.workspace_members where user_id = tests.uid('d') and workspace_id = tests.id('ws_alpha')),
  'dan joined with the invited admin role');

-- Role rules for inviting
select tests.login('d');
set role authenticated;
select tests.throws($$select public.create_invitation(tests.id('ws_alpha'), null, 'admin')$$, 'ONLY_OWNER_CAN_INVITE_ADMINS', 'admins cannot invite admins');
select tests.ok((select count(*) from public.create_invitation(tests.id('ws_alpha'), null, 'member')) = 1, 'admins can invite members');
reset role;
select tests.login('c');
set role authenticated;
select tests.throws($$select public.create_invitation(tests.id('ws_alpha'), null, 'viewer')$$, 'FORBIDDEN', 'members cannot invite');
select tests.eq((select count(*) from public.workspace_invitations), 0, 'members cannot list invitations');
reset role;

-- ---------------------------------------------------------------------------
-- Content in alpha
-- ---------------------------------------------------------------------------
select tests.login('a');
set role authenticated;
with p as (
  insert into public.projects (workspace_id, name, created_by) values (tests.id('ws_alpha'), 'Website', tests.uid('a')) returning id
) insert into tests.ids select 'proj_alpha', id from p;
with t as (
  insert into public.tasks (workspace_id, project_id, title, assignee_id, created_by, start_at, due_at)
  values (tests.id('ws_alpha'), tests.id('proj_alpha'), 'Wireframes', tests.uid('c'), tests.uid('a'), now(), now() + interval '2 hours')
  returning id
) insert into tests.ids select 'task_alpha', id from t;
insert into public.events (workspace_id, title, start_at, end_at, created_by)
  values (tests.id('ws_alpha'), 'Kickoff', now() + interval '1 day', now() + interval '1 day 30 minutes', tests.uid('a'));
select tests.throws(format($$insert into public.projects (workspace_id, name, created_by) values (%L, 'Spoof', %L)$$,
  tests.id('ws_alpha'), tests.uid('c')), '42501', 'created_by cannot be spoofed');
reset role;

select tests.login('b');
set role authenticated;
with p as (
  insert into public.projects (workspace_id, name, created_by) values (tests.id('ws_beta'), 'Beta project', tests.uid('b')) returning id
) insert into tests.ids select 'proj_beta', id from p;
with t as (
  insert into public.tasks (workspace_id, title, created_by) values (tests.id('ws_beta'), 'Beta task', tests.uid('b')) returning id
) insert into tests.ids select 'task_beta', id from t;

-- Cross-tenant READ
select tests.eq((select count(*) from public.workspaces where id = tests.id('ws_alpha')), 0, 'B cannot read workspace alpha');
select tests.eq((select count(*) from public.workspace_members where workspace_id = tests.id('ws_alpha')), 0, 'B cannot read alpha members');
select tests.eq((select count(*) from public.projects where workspace_id = tests.id('ws_alpha')), 0, 'B cannot read alpha projects');
select tests.eq((select count(*) from public.tasks where id = tests.id('task_alpha')), 0, 'B cannot read alpha task by id');
select tests.eq((select count(*) from public.events where workspace_id = tests.id('ws_alpha')), 0, 'B cannot read alpha events');
select tests.eq((select count(*) from public.activity_logs where workspace_id = tests.id('ws_alpha')), 0, 'B cannot read alpha activity');
select tests.eq((select count(*) from public.profiles where id = tests.uid('c')), 0, 'B cannot read profiles of strangers');
-- Cross-tenant INSERT
select tests.throws(format($$insert into public.projects (workspace_id, name, created_by) values (%L, 'Evil', %L)$$,
  tests.id('ws_alpha'), tests.uid('b')), '42501', 'B cannot insert a project into alpha');
select tests.throws(format($$insert into public.tasks (workspace_id, title, created_by) values (%L, 'Evil', %L)$$,
  tests.id('ws_alpha'), tests.uid('b')), '42501', 'B cannot insert a task into alpha');
select tests.throws(format($$insert into public.task_comments (workspace_id, task_id, author_id, body) values (%L, %L, %L, 'hi')$$,
  tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('b')), '42501', 'B cannot comment in alpha');
select tests.throws(format($$insert into public.time_entries (workspace_id, task_id, user_id, started_at) values (%L, %L, %L, now())$$,
  tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('b')), '42501', 'B cannot log time in alpha');
-- Cross-workspace references from B's own workspace
select tests.throws(format($$insert into public.tasks (workspace_id, project_id, title, created_by) values (%L, %L, 'x', %L)$$,
  tests.id('ws_beta'), tests.id('proj_alpha'), tests.uid('b')), '23503', 'beta task cannot reference an alpha project');
select tests.throws(format($$update public.tasks set assignee_id = %L where id = %L$$,
  tests.uid('c'), tests.id('task_beta')), '23503', 'beta task cannot be assigned to a non-member');
select tests.throws(format($$insert into public.task_comments (workspace_id, task_id, author_id, body) values (%L, %L, %L, 'x')$$,
  tests.id('ws_beta'), tests.id('task_alpha'), tests.uid('b')), '23503', 'comment cannot point at another workspace''s task');
-- Cross-tenant UPDATE / DELETE silently affect nothing
select tests.affects(format($$update public.tasks set title = 'pwned' where id = %L$$, tests.id('task_alpha')), 0, 'B cannot update alpha task');
select tests.affects(format($$update public.workspaces set name = 'pwned' where id = %L$$, tests.id('ws_alpha')), 0, 'B cannot rename alpha');
select tests.affects(format($$delete from public.projects where id = %L$$, tests.id('proj_alpha')), 0, 'B cannot delete alpha project');
select tests.affects(format($$delete from public.workspaces where id = %L$$, tests.id('ws_alpha')), 0, 'B cannot delete alpha');
-- Moving own rows into another tenant is blocked
select tests.throws(format($$update public.tasks set workspace_id = %L where id = %L$$, tests.id('ws_alpha'), tests.id('task_beta')),
  '42501', 'workspace_id is not updatable');
-- Membership is never writable directly
select tests.throws(format($$insert into public.workspace_members (workspace_id, user_id, role) values (%L, %L, 'owner')$$,
  tests.id('ws_alpha'), tests.uid('b')), '42501', 'B cannot insert himself into alpha');
select tests.throws(format($$select public.update_member_role(%L, %L, 'admin')$$, tests.id('ws_alpha'), tests.uid('c')),
  'FORBIDDEN', 'B cannot change roles in alpha');
select tests.throws(format($$select public.remove_member(%L, %L)$$, tests.id('ws_alpha'), tests.uid('c')),
  'FORBIDDEN', 'B cannot remove alpha members');
select tests.throws(format($$select * from public.workspace_member_emails(%L)$$, tests.id('ws_alpha')),
  'FORBIDDEN', 'B cannot read alpha member emails');
reset role;

-- ---------------------------------------------------------------------------
-- Member (C): collaborates but cannot administer
-- ---------------------------------------------------------------------------
select tests.login('c');
set role authenticated;
select tests.ok((select count(*) from public.tasks where workspace_id = tests.id('ws_alpha')) = 1, 'member reads workspace tasks');
select tests.eq((select count(*) from public.notifications where type = 'task_assigned'), 1, 'assignee got one assignment notification');
select tests.eq((select count(*) from public.notifications where type = 'event_created'), 1, 'members are notified about new events');
select tests.eq((select count(*) from public.profiles where id = tests.uid('a')), 1, 'member can see co-member profile');
select tests.throws(format($$update public.workspace_members set role = 'owner' where user_id = %L$$, tests.uid('c')),
  '42501', 'member cannot self-promote by direct update');
select tests.throws(format($$select public.update_member_role(%L, %L, 'admin')$$, tests.id('ws_alpha'), tests.uid('c')),
  'FORBIDDEN', 'member cannot self-promote via RPC');
select tests.throws(format($$select public.remove_member(%L, %L)$$, tests.id('ws_alpha'), tests.uid('e')),
  'FORBIDDEN', 'member cannot remove others');
select tests.affects(format($$delete from public.workspaces where id = %L$$, tests.id('ws_alpha')), 0, 'member cannot delete the workspace');
select tests.affects(format($$update public.workspaces set name = 'x' where id = %L$$, tests.id('ws_alpha')), 0, 'member cannot edit workspace settings');
select tests.affects(format($$update public.tasks set status = 'in_progress', progress = 40 where id = %L$$, tests.id('task_alpha')), 1, 'member updates a task');
select tests.affects(format($$delete from public.tasks where id = %L$$, tests.id('task_alpha')), 0, 'member cannot delete a task created by someone else');
insert into public.task_comments (workspace_id, task_id, author_id, body) values (tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('c'), 'On it');
-- Time tracking
insert into public.time_entries (workspace_id, task_id, user_id, started_at) values (tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('c'), now() - interval '30 minutes');
select tests.throws(format($$insert into public.time_entries (workspace_id, task_id, user_id, started_at) values (%L, %L, %L, now())$$,
  tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('c')), '23505', 'only one running timer per user');
select tests.throws(format($$insert into public.time_entries (workspace_id, task_id, user_id, started_at, ended_at) values (%L, %L, %L, now(), now() - interval '1 hour')$$,
  tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('c')), '23514', 'negative durations rejected');
select tests.throws(format($$insert into public.time_entries (workspace_id, task_id, user_id, started_at, ended_at) values (%L, %L, %L, now() - interval '2 hours', now())$$,
  tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('a')), '42501', 'cannot log time as someone else');
select tests.affects($$update public.time_entries set ended_at = now() where ended_at is null$$, 1, 'member stops own timer');
reset role;

-- A (creator) is notified of the status change and the comment, exactly once each.
select tests.login('a');
set role authenticated;
select tests.eq((select count(*) from public.notifications where type = 'task_status'), 1, 'creator notified once about status change');
select tests.eq((select count(*) from public.notifications where type = 'comment_added'), 1, 'creator notified about comment');
select tests.eq((select count(*) from public.notifications where recipient_id <> tests.uid('a')), 0, 'owner sees only own notifications');
select tests.eq((select count(*) from public.notifications where type = 'member_joined'), 3, 'owner notified when each member joined');
select tests.affects($$update public.notifications set read_at = now() where read_at is null$$, 5, 'mark all read');
select tests.throws($$update public.notifications set message = 'x'$$, '42501', 'notification text is immutable');
-- completion bookkeeping
update public.tasks set status = 'completed' where id = tests.id('task_alpha');
select tests.ok((select completed_at is not null and progress = 100 from public.tasks where id = tests.id('task_alpha')), 'completing sets completed_at and 100%');
update public.tasks set status = 'review' where id = tests.id('task_alpha');
select tests.ok((select completed_at is null from public.tasks where id = tests.id('task_alpha')), 'reopening clears completed_at');
select tests.throws(format($$update public.tasks set progress = 140 where id = %L$$, tests.id('task_alpha')), '23514', 'progress is bounded 0-100');
select tests.throws(format($$update public.tasks set due_at = start_at - interval '1 day' where id = %L$$, tests.id('task_alpha')), '23514', 'due date cannot precede start');
select tests.throws(format($$insert into public.events (workspace_id, title, start_at, end_at, created_by) values (%L, 'Bad', now(), now() - interval '1 hour', %L)$$,
  tests.id('ws_alpha'), tests.uid('a')), '23514', 'event end must follow start');
select tests.ok((select count(*) from public.workspace_member_emails(tests.id('ws_alpha'))) = 4, 'owner can read member emails');
reset role;

-- ---------------------------------------------------------------------------
-- Viewer (Vera): strictly read-only
-- ---------------------------------------------------------------------------
select tests.login('e');
set role authenticated;
select tests.ok((select count(*) from public.tasks) = 1, 'viewer can read tasks');
select tests.throws(format($$insert into public.tasks (workspace_id, title, created_by) values (%L, 'x', %L)$$,
  tests.id('ws_alpha'), tests.uid('e')), '42501', 'viewer cannot create tasks');
select tests.throws(format($$insert into public.projects (workspace_id, name, created_by) values (%L, 'x', %L)$$,
  tests.id('ws_alpha'), tests.uid('e')), '42501', 'viewer cannot create projects');
select tests.throws(format($$insert into public.task_comments (workspace_id, task_id, author_id, body) values (%L, %L, %L, 'x')$$,
  tests.id('ws_alpha'), tests.id('task_alpha'), tests.uid('e')), '42501', 'viewer cannot comment');
select tests.throws(format($$insert into public.events (workspace_id, title, start_at, end_at, created_by) values (%L, 'x', now(), now() + interval '1 hour', %L)$$,
  tests.id('ws_alpha'), tests.uid('e')), '42501', 'viewer cannot create events');
select tests.affects($$update public.tasks set title = 'viewer edit'$$, 0, 'viewer cannot update tasks');
select tests.affects($$update public.projects set name = 'viewer edit'$$, 0, 'viewer cannot update projects');
select tests.affects($$delete from public.events$$, 0, 'viewer cannot delete events');
reset role;

-- ---------------------------------------------------------------------------
-- Admin (Dan) limits, owner protection, ownership transfer
-- ---------------------------------------------------------------------------
select tests.login('d');
set role authenticated;
select public.update_member_role(tests.id('ws_alpha'), tests.uid('c'), 'viewer');
select tests.ok((select role = 'viewer' from public.workspace_members where user_id = tests.uid('c') and workspace_id = tests.id('ws_alpha')), 'admin can demote a member');
select tests.throws(format($$select public.update_member_role(%L, %L, 'admin')$$, tests.id('ws_alpha'), tests.uid('c')), 'FORBIDDEN', 'admin cannot create admins');
select tests.throws(format($$select public.update_member_role(%L, %L, 'member')$$, tests.id('ws_alpha'), tests.uid('a')), 'USE_OWNERSHIP_TRANSFER', 'admin cannot demote the owner');
select tests.throws(format($$select public.remove_member(%L, %L)$$, tests.id('ws_alpha'), tests.uid('a')), 'OWNER_CANNOT_LEAVE', 'admin cannot remove the owner');
select tests.throws(format($$select public.transfer_ownership(%L, %L)$$, tests.id('ws_alpha'), tests.uid('d')), 'ONLY_OWNER', 'admin cannot take ownership');
select tests.throws(format($$select public.update_member_role(%L, %L, 'viewer')$$, tests.id('ws_alpha'), tests.uid('d')), 'CANNOT_CHANGE_OWN_ROLE', 'nobody changes their own role');
select tests.affects(format($$delete from public.workspaces where id = %L$$, tests.id('ws_alpha')), 0, 'admin cannot delete the workspace');
select tests.affects(format($$update public.workspaces set description = 'Edited by admin' where id = %L$$, tests.id('ws_alpha')), 1, 'admin can edit workspace settings');
select tests.throws(format($$update public.workspaces set owner_id = %L where id = %L$$, tests.uid('d'), tests.id('ws_alpha')), '42501', 'owner_id is not directly updatable');
reset role;

select tests.login('a');
set role authenticated;
select tests.throws(format($$select public.remove_member(%L, %L)$$, tests.id('ws_alpha'), tests.uid('a')), 'OWNER_CANNOT_LEAVE', 'last owner cannot leave');
select public.transfer_ownership(tests.id('ws_alpha'), tests.uid('d'));
select tests.ok((select owner_id = tests.uid('d') from public.workspaces where id = tests.id('ws_alpha')), 'ownership transferred');
select tests.eq((select count(*) from public.workspace_members where workspace_id = tests.id('ws_alpha') and role = 'owner'), 1, 'still exactly one owner');
select tests.ok((select role = 'admin' from public.workspace_members where user_id = tests.uid('a') and workspace_id = tests.id('ws_alpha')), 'previous owner becomes admin');
select tests.affects(format($$delete from public.workspaces where id = %L$$, tests.id('ws_alpha')), 0, 'former owner can no longer delete');
reset role;

-- Viewer leaves voluntarily
select tests.login('e');
set role authenticated;
select public.remove_member(tests.id('ws_alpha'), tests.uid('e'));
select tests.eq((select count(*) from public.tasks), 0, 'after leaving, workspace data is invisible');
reset role;

-- Owner deletes a workspace that has content (cascade incl. activity triggers)
select tests.login('b');
set role authenticated;
select tests.affects(format($$delete from public.workspaces where id = %L$$, tests.id('ws_beta')), 1, 'owner deletes workspace with content');
reset role;
select tests.eq((select count(*) from public.tasks where workspace_id = tests.id('ws_beta')), 0, 'workspace content cascaded');

-- An owner account cannot be deleted while it owns a workspace (no stranded workspaces).
select tests.throws(format($$delete from auth.users where id = %L$$, tests.uid('d')), '23001', 'workspace owner account cannot be deleted');

-- Every exposed table has RLS enabled.
select tests.eq((select count(*) from pg_tables where schemaname = 'public' and not rowsecurity), 0, 'RLS enabled on every public table');

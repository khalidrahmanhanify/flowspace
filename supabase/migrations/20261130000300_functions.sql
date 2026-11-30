-- FlowSpace privileged operations, notifications, activity and Realtime.
--
-- Pattern: each operation is implemented as a SECURITY DEFINER function in the non-exposed
-- `private` schema (empty search_path, schema-qualified names, explicit auth.uid() and role
-- checks). A thin SECURITY INVOKER wrapper in `public` exposes it as an RPC. This keeps
-- definer functions out of the exposed schema, as Supabase recommends, while the private
-- function performs every authorization check itself.

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create or replace function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  return uid;
end;
$$;

create or replace function private.notify(
  p_workspace uuid, p_recipient uuid, p_actor uuid, p_type text, p_entity_type text, p_entity uuid, p_message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_recipient is null or p_recipient is not distinct from p_actor then
    return; -- never notify people about their own actions
  end if;
  insert into public.notifications (workspace_id, recipient_id, actor_id, type, entity_type, entity_id, message)
  values (p_workspace, p_recipient, p_actor, p_type, p_entity_type, p_entity, left(p_message, 300));
end;
$$;

create or replace function private.log_activity(
  p_workspace uuid, p_action text, p_entity_type text, p_entity uuid, p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- During a cascading workspace delete the parent row is already gone; skip logging.
  if not exists (select 1 from public.workspaces w where w.id = p_workspace) then
    return;
  end if;
  insert into public.activity_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
  values (p_workspace, auth.uid(), p_action, p_entity_type, p_entity, coalesce(p_metadata, '{}'::jsonb));
end;
$$;

revoke all on function private.require_uid(), private.notify(uuid, uuid, uuid, text, text, uuid, text),
  private.log_activity(uuid, text, text, uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Workspaces
-- ---------------------------------------------------------------------------
create or replace function private.create_workspace(p_name text, p_slug text, p_description text, p_timezone text)
returns public.workspaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  ws public.workspaces;
begin
  if not exists (select 1 from auth.users u where u.id = uid and u.email_confirmed_at is not null) then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;
  if (select count(*) from public.workspaces w where w.owner_id = uid) >= 20 then
    raise exception 'WORKSPACE_LIMIT' using errcode = '54000';
  end if;

  insert into public.workspaces (name, slug, description, owner_id, timezone)
  values (btrim(p_name), lower(btrim(p_slug)), nullif(btrim(coalesce(p_description, '')), ''), uid,
          coalesce(nullif(btrim(p_timezone), ''), 'UTC'))
  returning * into ws;

  insert into public.workspace_members (workspace_id, user_id, role) values (ws.id, uid, 'owner');
  perform private.log_activity(ws.id, 'workspace.created', 'workspace', ws.id, jsonb_build_object('name', ws.name));
  return ws;
end;
$$;

create or replace function private.transfer_ownership(p_workspace uuid, p_new_owner uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  -- Lock the workspace row so concurrent transfers serialize.
  perform 1 from public.workspaces w where w.id = p_workspace for update;
  if private.workspace_role(p_workspace) is distinct from 'owner' then
    raise exception 'ONLY_OWNER' using errcode = '42501';
  end if;
  if p_new_owner = uid then
    raise exception 'ALREADY_OWNER' using errcode = '22023';
  end if;
  if not exists (select 1 from public.workspace_members m where m.workspace_id = p_workspace and m.user_id = p_new_owner) then
    raise exception 'NOT_A_MEMBER' using errcode = '22023';
  end if;

  update public.workspace_members set role = 'admin' where workspace_id = p_workspace and user_id = uid;
  update public.workspace_members set role = 'owner' where workspace_id = p_workspace and user_id = p_new_owner;
  update public.workspaces set owner_id = p_new_owner where id = p_workspace;

  perform private.notify(p_workspace, p_new_owner, uid, 'ownership_transferred', 'workspace', p_workspace,
    'made you the owner of this workspace');
  perform private.log_activity(p_workspace, 'workspace.ownership_transferred', 'member', p_new_owner);
end;
$$;

-- ---------------------------------------------------------------------------
-- Membership management
-- ---------------------------------------------------------------------------
create or replace function private.update_member_role(p_workspace uuid, p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  caller_role text := private.workspace_role(p_workspace);
  target_role text;
begin
  if p_role not in ('admin', 'member', 'viewer') then
    raise exception 'INVALID_ROLE' using errcode = '22023';
  end if;
  if caller_role is null or caller_role not in ('owner', 'admin') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_user = uid then
    raise exception 'CANNOT_CHANGE_OWN_ROLE' using errcode = '42501';
  end if;

  select m.role into target_role from public.workspace_members m
  where m.workspace_id = p_workspace and m.user_id = p_user for update;
  if target_role is null then
    raise exception 'NOT_A_MEMBER' using errcode = '22023';
  end if;
  if target_role = 'owner' then
    raise exception 'USE_OWNERSHIP_TRANSFER' using errcode = '42501';
  end if;
  -- Admins manage members and viewers only, and cannot create admins.
  if caller_role = 'admin' and (target_role = 'admin' or p_role = 'admin') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if target_role = p_role then
    return;
  end if;

  update public.workspace_members set role = p_role where workspace_id = p_workspace and user_id = p_user;
  perform private.notify(p_workspace, p_user, uid, 'role_changed', 'member', p_user, 'changed your role to ' || p_role);
  perform private.log_activity(p_workspace, 'member.role_changed', 'member', p_user,
    jsonb_build_object('from', target_role, 'to', p_role));
end;
$$;

create or replace function private.remove_member(p_workspace uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  caller_role text := private.workspace_role(p_workspace);
  target_role text;
begin
  if caller_role is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select m.role into target_role from public.workspace_members m
  where m.workspace_id = p_workspace and m.user_id = p_user for update;
  if target_role is null then
    raise exception 'NOT_A_MEMBER' using errcode = '22023';
  end if;
  -- The single owner can never be removed or leave: transfer ownership or delete the workspace.
  if target_role = 'owner' then
    raise exception 'OWNER_CANNOT_LEAVE' using errcode = '42501';
  end if;
  if p_user <> uid then
    if caller_role = 'admin' and target_role not in ('member', 'viewer') then
      raise exception 'FORBIDDEN' using errcode = '42501';
    elsif caller_role not in ('owner', 'admin') then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  -- Stop any running timer the person had in this workspace.
  update public.time_entries set ended_at = least(now(), started_at + interval '24 hours')
  where workspace_id = p_workspace and user_id = p_user and ended_at is null;
  delete from public.workspace_members where workspace_id = p_workspace and user_id = p_user;
  perform private.log_activity(p_workspace, case when p_user = uid then 'member.left' else 'member.removed' end,
    'member', p_user);
end;
$$;

create or replace function private.workspace_member_emails(p_workspace uuid)
returns table (user_id uuid, email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin(p_workspace) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
    select m.user_id, u.email::text
    from public.workspace_members m
    join auth.users u on u.id = m.user_id
    where m.workspace_id = p_workspace;
end;
$$;

-- ---------------------------------------------------------------------------
-- Invitations (tokens: 256-bit random, only the SHA-256 hash is stored)
-- ---------------------------------------------------------------------------
create or replace function private.create_invitation(p_workspace uuid, p_email text, p_role text, p_expires_hours integer)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  caller_role text := private.workspace_role(p_workspace);
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_token text;
  v_id uuid;
  v_expires timestamptz;
begin
  if caller_role is null or caller_role not in ('owner', 'admin') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'member', 'viewer') then
    raise exception 'INVALID_ROLE' using errcode = '22023';
  end if;
  if p_role = 'admin' and caller_role <> 'owner' then
    raise exception 'ONLY_OWNER_CAN_INVITE_ADMINS' using errcode = '42501';
  end if;
  if p_expires_hours is null or p_expires_hours < 1 or p_expires_hours > 720 then
    raise exception 'INVALID_EXPIRY' using errcode = '22023';
  end if;
  -- Abuse controls.
  if (select count(*) from public.workspace_invitations i
      where i.invited_by = uid and i.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'RATE_LIMITED' using errcode = '54000';
  end if;
  if (select count(*) from public.workspace_invitations i
      where i.workspace_id = p_workspace and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()) >= 100 then
    raise exception 'TOO_MANY_PENDING' using errcode = '54000';
  end if;
  if v_email is not null and exists (
    select 1 from public.workspace_members m join auth.users u on u.id = m.user_id
    where m.workspace_id = p_workspace and lower(u.email) = v_email) then
    raise exception 'ALREADY_MEMBER' using errcode = '23505';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires := now() + make_interval(hours => p_expires_hours);

  insert into public.workspace_invitations (workspace_id, email, role, token_hash, invited_by, expires_at)
  values (p_workspace, v_email, p_role, extensions.digest(v_token, 'sha256'), uid, v_expires)
  returning id into v_id;

  perform private.log_activity(p_workspace, 'invitation.created', 'invitation', v_id,
    jsonb_build_object('role', p_role));
  return query select v_id, v_token, v_expires;
end;
$$;

create or replace function private.get_invitation(p_token text)
returns table (
  status text, workspace_name text, workspace_slug text, role text, inviter_name text,
  expires_at timestamptz, email_hint text, email_matches boolean, already_member boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  inv public.workspace_invitations;
  ws public.workspaces;
  my_email text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return query select 'invalid'::text, null::text, null::text, null::text, null::text, null::timestamptz, null::text, false, false;
    return;
  end if;
  select * into inv from public.workspace_invitations i where i.token_hash = extensions.digest(p_token, 'sha256');
  if inv.id is null then
    return query select 'invalid'::text, null::text, null::text, null::text, null::text, null::timestamptz, null::text, false, false;
    return;
  end if;
  select * into ws from public.workspaces w where w.id = inv.workspace_id;
  select lower(u.email) into my_email from auth.users u where u.id = uid;

  return query select
    case
      when inv.revoked_at is not null then 'revoked'
      when inv.accepted_at is not null then 'accepted'
      when inv.expires_at <= now() then 'expired'
      else 'pending'
    end,
    ws.name, ws.slug, inv.role,
    (select p.display_name from public.profiles p where p.id = inv.invited_by),
    inv.expires_at,
    case when inv.email is null then null
         else left(split_part(inv.email, '@', 1), 1) || '***@' || split_part(inv.email, '@', 2) end,
    (inv.email is null or inv.email = my_email),
    exists (select 1 from public.workspace_members m where m.workspace_id = inv.workspace_id and m.user_id = uid);
end;
$$;

create or replace function private.accept_invitation(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  inv public.workspace_invitations;
  ws_slug text;
  my_email text;
  confirmed timestamptz;
  admin_id uuid;
  my_name text;
begin
  select lower(u.email), u.email_confirmed_at into my_email, confirmed from auth.users u where u.id = uid;
  if confirmed is null then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'INVITATION_INVALID' using errcode = '22023';
  end if;

  select * into inv from public.workspace_invitations i
  where i.token_hash = extensions.digest(p_token, 'sha256')
  for update;

  if inv.id is null then raise exception 'INVITATION_INVALID' using errcode = '22023'; end if;
  if inv.revoked_at is not null then raise exception 'INVITATION_REVOKED' using errcode = '22023'; end if;
  if inv.accepted_at is not null then raise exception 'INVITATION_USED' using errcode = '22023'; end if;
  if inv.expires_at <= now() then raise exception 'INVITATION_EXPIRED' using errcode = '22023'; end if;
  if inv.email is not null and inv.email <> my_email then
    raise exception 'INVITATION_WRONG_ACCOUNT' using errcode = '42501';
  end if;

  select w.slug into ws_slug from public.workspaces w where w.id = inv.workspace_id;

  -- Already a member: don't consume the invitation, just send them to the workspace.
  if exists (select 1 from public.workspace_members m where m.workspace_id = inv.workspace_id and m.user_id = uid) then
    return ws_slug;
  end if;

  insert into public.workspace_members (workspace_id, user_id, role) values (inv.workspace_id, uid, inv.role);
  update public.workspace_invitations set accepted_at = now(), accepted_by = uid where id = inv.id;

  select p.display_name into my_name from public.profiles p where p.id = uid;
  for admin_id in
    select m.user_id from public.workspace_members m
    where m.workspace_id = inv.workspace_id and m.role in ('owner', 'admin') and m.user_id <> uid
  loop
    perform private.notify(inv.workspace_id, admin_id, uid, 'member_joined', 'member', uid,
      'joined the workspace as ' || inv.role);
  end loop;
  perform private.log_activity(inv.workspace_id, 'member.joined', 'member', uid, jsonb_build_object('role', inv.role));
  return ws_slug;
end;
$$;

create or replace function private.revoke_invitation(p_invitation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ws uuid;
begin
  perform private.require_uid();
  select i.workspace_id into ws from public.workspace_invitations i where i.id = p_invitation;
  if ws is null or not private.is_admin(ws) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.workspace_invitations
  set revoked_at = now()
  where id = p_invitation and accepted_at is null and revoked_at is null;
  perform private.log_activity(ws, 'invitation.revoked', 'invitation', p_invitation);
end;
$$;

-- ---------------------------------------------------------------------------
-- Account deletion pre-check (used by the delete-account Edge Function and the UI)
-- ---------------------------------------------------------------------------
create or replace function private.owned_workspaces()
returns table (id uuid, name text, slug text, member_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.name, w.slug,
    (select count(*) from public.workspace_members m where m.workspace_id = w.id)
  from public.workspaces w
  where w.owner_id = (select auth.uid());
$$;

-- Grants on private implementations: callable only through the public wrappers by signed-in users.
revoke all on function
  private.create_workspace(text, text, text, text),
  private.transfer_ownership(uuid, uuid),
  private.update_member_role(uuid, uuid, text),
  private.remove_member(uuid, uuid),
  private.workspace_member_emails(uuid),
  private.create_invitation(uuid, text, text, integer),
  private.get_invitation(text),
  private.accept_invitation(text),
  private.revoke_invitation(uuid),
  private.owned_workspaces()
from public, anon;
grant execute on function
  private.create_workspace(text, text, text, text),
  private.transfer_ownership(uuid, uuid),
  private.update_member_role(uuid, uuid, text),
  private.remove_member(uuid, uuid),
  private.workspace_member_emails(uuid),
  private.create_invitation(uuid, text, text, integer),
  private.get_invitation(text),
  private.accept_invitation(text),
  private.revoke_invitation(uuid),
  private.owned_workspaces()
to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Public RPC wrappers (SECURITY INVOKER)
-- ---------------------------------------------------------------------------
create or replace function public.create_workspace(p_name text, p_slug text, p_description text default null, p_timezone text default 'UTC')
returns public.workspaces language sql security invoker set search_path = ''
as $$ select * from private.create_workspace(p_name, p_slug, p_description, p_timezone); $$;

create or replace function public.transfer_ownership(p_workspace uuid, p_new_owner uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.transfer_ownership(p_workspace, p_new_owner); $$;

create or replace function public.update_member_role(p_workspace uuid, p_user uuid, p_role text)
returns void language sql security invoker set search_path = ''
as $$ select private.update_member_role(p_workspace, p_user, p_role); $$;

create or replace function public.remove_member(p_workspace uuid, p_user uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.remove_member(p_workspace, p_user); $$;

create or replace function public.workspace_member_emails(p_workspace uuid)
returns table (user_id uuid, email text) language sql security invoker set search_path = ''
as $$ select * from private.workspace_member_emails(p_workspace); $$;

create or replace function public.create_invitation(p_workspace uuid, p_email text default null, p_role text default 'member', p_expires_hours integer default 168)
returns table (invitation_id uuid, token text, expires_at timestamptz) language sql security invoker set search_path = ''
as $$ select * from private.create_invitation(p_workspace, p_email, p_role, p_expires_hours); $$;

create or replace function public.get_invitation(p_token text)
returns table (status text, workspace_name text, workspace_slug text, role text, inviter_name text,
  expires_at timestamptz, email_hint text, email_matches boolean, already_member boolean)
language sql security invoker set search_path = ''
as $$ select * from private.get_invitation(p_token); $$;

create or replace function public.accept_invitation(p_token text)
returns text language sql security invoker set search_path = ''
as $$ select private.accept_invitation(p_token); $$;

create or replace function public.revoke_invitation(p_invitation uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.revoke_invitation(p_invitation); $$;

create or replace function public.owned_workspaces()
returns table (id uuid, name text, slug text, member_count bigint) language sql security invoker set search_path = ''
as $$ select * from private.owned_workspaces(); $$;

revoke all on function
  public.create_workspace(text, text, text, text),
  public.transfer_ownership(uuid, uuid),
  public.update_member_role(uuid, uuid, text),
  public.remove_member(uuid, uuid),
  public.workspace_member_emails(uuid),
  public.create_invitation(uuid, text, text, integer),
  public.get_invitation(text),
  public.accept_invitation(text),
  public.revoke_invitation(uuid),
  public.owned_workspaces()
from public, anon;
grant execute on function
  public.create_workspace(text, text, text, text),
  public.transfer_ownership(uuid, uuid),
  public.update_member_role(uuid, uuid, text),
  public.remove_member(uuid, uuid),
  public.workspace_member_emails(uuid),
  public.create_invitation(uuid, text, text, integer),
  public.get_invitation(text),
  public.accept_invitation(text),
  public.revoke_invitation(uuid),
  public.owned_workspaces()
to authenticated;

-- ---------------------------------------------------------------------------
-- Notification + activity triggers
-- ---------------------------------------------------------------------------
create or replace function private.tasks_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    perform private.log_activity(new.workspace_id, 'task.created', 'task', new.id, jsonb_build_object('title', new.title));
    perform private.notify(new.workspace_id, new.assignee_id, actor, 'task_assigned', 'task', new.id,
      'assigned you "' || left(new.title, 120) || '"');
    return new;
  elsif tg_op = 'UPDATE' then
    if new.assignee_id is distinct from old.assignee_id then
      perform private.notify(new.workspace_id, new.assignee_id, actor, 'task_assigned', 'task', new.id,
        'assigned you "' || left(new.title, 120) || '"');
    end if;
    if new.status is distinct from old.status then
      perform private.log_activity(new.workspace_id, 'task.status_changed', 'task', new.id,
        jsonb_build_object('title', new.title, 'from', old.status, 'to', new.status));
      -- One notification per person per mutation: the assignee (unless just assigned above)
      -- and the creator if they're someone else.
      if new.assignee_id is not distinct from old.assignee_id then
        perform private.notify(new.workspace_id, new.assignee_id, actor, 'task_status', 'task', new.id,
          'moved "' || left(new.title, 120) || '" to ' || replace(new.status, '_', ' '));
      end if;
      if new.created_by is distinct from new.assignee_id then
        perform private.notify(new.workspace_id, new.created_by, actor, 'task_status', 'task', new.id,
          'moved "' || left(new.title, 120) || '" to ' || replace(new.status, '_', ' '));
      end if;
    end if;
    return new;
  else
    perform private.log_activity(old.workspace_id, 'task.deleted', 'task', old.id, jsonb_build_object('title', old.title));
    return old;
  end if;
end;
$$;

create trigger tasks_after_change after insert or update or delete on public.tasks
  for each row execute function private.tasks_after_change();

create or replace function private.task_comments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tasks;
begin
  select * into t from public.tasks where id = new.task_id;
  perform private.notify(new.workspace_id, t.assignee_id, new.author_id, 'comment_added', 'task', t.id,
    'commented on "' || left(t.title, 120) || '"');
  if t.created_by is distinct from t.assignee_id then
    perform private.notify(new.workspace_id, t.created_by, new.author_id, 'comment_added', 'task', t.id,
      'commented on "' || left(t.title, 120) || '"');
  end if;
  return new;
end;
$$;

create trigger task_comments_after_insert after insert on public.task_comments
  for each row execute function private.task_comments_after_insert();

create or replace function private.projects_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_activity(new.workspace_id, 'project.created', 'project', new.id, jsonb_build_object('name', new.name));
  elsif new.archived_at is distinct from old.archived_at then
    perform private.log_activity(new.workspace_id,
      case when new.archived_at is null then 'project.restored' else 'project.archived' end,
      'project', new.id, jsonb_build_object('name', new.name));
  elsif new.status is distinct from old.status then
    perform private.log_activity(new.workspace_id, 'project.status_changed', 'project', new.id,
      jsonb_build_object('name', new.name, 'from', old.status, 'to', new.status));
  end if;
  return new;
end;
$$;

create trigger projects_after_change after insert or update on public.projects
  for each row execute function private.projects_after_change();

create or replace function private.events_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_id uuid;
begin
  perform private.log_activity(new.workspace_id, 'event.created', 'event', new.id, jsonb_build_object('title', new.title));
  if new.start_at > now() and new.cancelled_at is null then
    for member_id in select m.user_id from public.workspace_members m where m.workspace_id = new.workspace_id loop
      perform private.notify(new.workspace_id, member_id, new.created_by, 'event_created', 'event', new.id,
        'scheduled "' || left(new.title, 120) || '"');
    end loop;
  end if;
  return new;
end;
$$;

create trigger events_after_insert after insert on public.events
  for each row execute function private.events_after_insert();

revoke all on function private.tasks_after_change(), private.task_comments_after_insert(),
  private.projects_after_change(), private.events_after_insert(), private.handle_new_user(),
  private.tasks_completion(), private.set_updated_at(), private.validate_timezone(),
  private.guard_tenant_columns()
from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: publish only the tables the UI subscribes to. postgres_changes authorizes each
-- event against the subscriber's RLS policies (DELETE payloads carry only the primary key).
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.projects, public.tasks, public.task_comments, public.events,
      public.workspace_members, public.notifications, public.time_entries;
  end if;
end;
$$;

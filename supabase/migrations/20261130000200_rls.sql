-- FlowSpace authorization: grants + Row Level Security.
--
-- Two separate layers (both required):
--   1. GRANTs decide whether a role can reach a table/column through the Data API at all.
--      Nothing is granted to `anon`; `authenticated` gets only the verbs it needs.
--   2. RLS policies decide which rows. Every policy combines `to authenticated` with an
--      explicit workspace-membership/role predicate — being signed in is never enough.
--
-- Helper functions live in the non-exposed `private` schema as SECURITY DEFINER (so policies
-- on workspace_members don't recurse), with an empty search_path and schema-qualified names.

grant usage on schema private to authenticated, service_role;

create or replace function private.workspace_role(ws uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.workspace_members m
  where m.workspace_id = ws
    and m.user_id = (select auth.uid());
$$;

create or replace function private.is_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;

-- owner/admin/member may create and edit content; viewer is read-only.
create or replace function private.can_write(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
      and m.role in ('owner', 'admin', 'member')
  );
$$;

create or replace function private.is_admin(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
      and m.role in ('owner', 'admin')
  );
$$;

-- True when the caller and `other` share at least one workspace (profile visibility).
create or replace function private.shares_workspace(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members mine
    join public.workspace_members theirs on theirs.workspace_id = mine.workspace_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = other
  );
$$;

revoke all on function private.workspace_role(uuid), private.is_member(uuid), private.can_write(uuid),
  private.is_admin(uuid), private.shares_workspace(uuid) from public, anon;
grant execute on function private.workspace_role(uuid), private.is_member(uuid), private.can_write(uuid),
  private.is_admin(uuid), private.shares_workspace(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Grants. Start from zero for anon/authenticated, then add the minimum.
-- ---------------------------------------------------------------------------
revoke all on table
  public.profiles, public.workspaces, public.workspace_members, public.workspace_invitations,
  public.projects, public.tasks, public.task_comments, public.events, public.time_entries,
  public.notifications, public.activity_logs
from anon, authenticated;

grant all on table
  public.profiles, public.workspaces, public.workspace_members, public.workspace_invitations,
  public.projects, public.tasks, public.task_comments, public.events, public.time_entries,
  public.notifications, public.activity_logs
to service_role;

grant select on public.profiles to authenticated;
grant update (display_name, avatar_url, timezone, onboarded_at) on public.profiles to authenticated;

-- Workspaces are created via public.create_workspace(); owner_id changes only via transfer.
grant select, delete on public.workspaces to authenticated;
grant update (name, slug, description, timezone) on public.workspaces to authenticated;

-- Membership rows are written only by audited functions (invitation acceptance, role change,
-- removal, ownership transfer). Clients can only read them.
grant select on public.workspace_members to authenticated;
grant select on public.workspace_invitations to authenticated;

grant select, insert, delete on public.projects to authenticated;
grant update (name, description, color, icon, status, start_at, due_at, archived_at) on public.projects to authenticated;

grant select, insert, delete on public.tasks to authenticated;
grant update (project_id, title, description, status, priority, assignee_id, start_at, due_at,
  estimated_minutes, progress, position, archived_at) on public.tasks to authenticated;

grant select, insert, delete on public.task_comments to authenticated;
grant update (body) on public.task_comments to authenticated;

grant select, insert, delete on public.events to authenticated;
grant update (project_id, title, description, start_at, end_at, timezone, meeting_url, cancelled_at) on public.events to authenticated;

grant select, insert, delete on public.time_entries to authenticated;
grant update (started_at, ended_at, note) on public.time_entries to authenticated;

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

grant select on public.activity_logs to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.events enable row level security;
alter table public.time_entries enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- profiles: yourself, plus people you share a workspace with. Only you can edit yours.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.shares_workspace(id)));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- workspaces
create policy workspaces_select on public.workspaces for select to authenticated
  using ((select private.is_member(id)));
create policy workspaces_update on public.workspaces for update to authenticated
  using ((select private.is_admin(id)))
  with check ((select private.is_admin(id)));
create policy workspaces_delete on public.workspaces for delete to authenticated
  using ((select private.workspace_role(id)) = 'owner');

-- workspace_members: members see the roster of their own workspaces only.
create policy workspace_members_select on public.workspace_members for select to authenticated
  using ((select private.is_member(workspace_id)));

-- invitations: only owners/admins of that workspace (token hashes are useless without the token).
create policy workspace_invitations_select on public.workspace_invitations for select to authenticated
  using ((select private.is_admin(workspace_id)));

-- projects: members/admins/owners write; viewers read. Delete: admins or the creator.
create policy projects_select on public.projects for select to authenticated
  using ((select private.is_member(workspace_id)));
create policy projects_insert on public.projects for insert to authenticated
  with check ((select private.can_write(workspace_id)) and created_by = (select auth.uid()));
create policy projects_update on public.projects for update to authenticated
  using ((select private.can_write(workspace_id)))
  with check ((select private.can_write(workspace_id)));
create policy projects_delete on public.projects for delete to authenticated
  using ((select private.is_admin(workspace_id))
    or ((select private.can_write(workspace_id)) and created_by = (select auth.uid())));

-- tasks
create policy tasks_select on public.tasks for select to authenticated
  using ((select private.is_member(workspace_id)));
create policy tasks_insert on public.tasks for insert to authenticated
  with check ((select private.can_write(workspace_id)) and created_by = (select auth.uid()));
create policy tasks_update on public.tasks for update to authenticated
  using ((select private.can_write(workspace_id)))
  with check ((select private.can_write(workspace_id)));
create policy tasks_delete on public.tasks for delete to authenticated
  using ((select private.is_admin(workspace_id))
    or ((select private.can_write(workspace_id)) and created_by = (select auth.uid())));

-- task comments: authors edit their own; admins can moderate (delete).
create policy task_comments_select on public.task_comments for select to authenticated
  using ((select private.is_member(workspace_id)));
create policy task_comments_insert on public.task_comments for insert to authenticated
  with check ((select private.can_write(workspace_id)) and author_id = (select auth.uid()));
create policy task_comments_update on public.task_comments for update to authenticated
  using (author_id = (select auth.uid()) and (select private.can_write(workspace_id)))
  with check (author_id = (select auth.uid()) and (select private.can_write(workspace_id)));
create policy task_comments_delete on public.task_comments for delete to authenticated
  using ((author_id = (select auth.uid()) and (select private.can_write(workspace_id)))
    or (select private.is_admin(workspace_id)));

-- events: anyone who can write creates; creator or admins edit/delete.
create policy events_select on public.events for select to authenticated
  using ((select private.is_member(workspace_id)));
create policy events_insert on public.events for insert to authenticated
  with check ((select private.can_write(workspace_id)) and created_by = (select auth.uid()));
create policy events_update on public.events for update to authenticated
  using ((select private.is_admin(workspace_id))
    or ((select private.can_write(workspace_id)) and created_by = (select auth.uid())))
  with check ((select private.can_write(workspace_id)));
create policy events_delete on public.events for delete to authenticated
  using ((select private.is_admin(workspace_id))
    or ((select private.can_write(workspace_id)) and created_by = (select auth.uid())));

-- time entries: visible to workspace members; each person manages only their own.
create policy time_entries_select on public.time_entries for select to authenticated
  using ((select private.is_member(workspace_id)));
create policy time_entries_insert on public.time_entries for insert to authenticated
  with check ((select private.can_write(workspace_id)) and user_id = (select auth.uid()));
create policy time_entries_update on public.time_entries for update to authenticated
  using (user_id = (select auth.uid()) and (select private.can_write(workspace_id)))
  with check (user_id = (select auth.uid()) and (select private.can_write(workspace_id)));
create policy time_entries_delete on public.time_entries for delete to authenticated
  using (user_id = (select auth.uid()) and (select private.can_write(workspace_id)));

-- notifications: strictly per recipient, and only while still a member of that workspace.
create policy notifications_select on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()) and (select private.is_member(workspace_id)));
create policy notifications_update on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated
  using (recipient_id = (select auth.uid()));

-- activity logs: read-only for members; written by triggers.
create policy activity_logs_select on public.activity_logs for select to authenticated
  using ((select private.is_member(workspace_id)));

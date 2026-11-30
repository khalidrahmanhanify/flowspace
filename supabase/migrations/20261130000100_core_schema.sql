-- FlowSpace core schema
-- Tenancy: every tenant-owned row carries workspace_id. Cross-workspace references are
-- prevented with composite (id, workspace_id) foreign keys. Authorization is enforced with
-- RLS (see 20261130000200_rls.sql); privileged multi-row operations live in
-- 20261130000300_functions.sql.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Generic trigger helpers
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Rejects IANA timezone names Postgres does not know.
create or replace function private.validate_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform now() at time zone new.timezone;
  return new;
exception when others then
  raise exception 'Invalid timezone: %', new.timezone using errcode = '22023';
end;
$$;

-- Tenant ownership and authorship must never move after creation.
create or replace function private.guard_tenant_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'workspace_id cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_url text check (avatar_url is null or (char_length(avatar_url) <= 500 and avatar_url ~ '^https://')),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger profiles_timezone before insert or update of timezone on public.profiles
  for each row execute function private.validate_timezone();

-- Every new auth user gets a profile. The metadata display name is only a cosmetic default;
-- it is never used for authorization.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), ''), 80)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- workspaces & membership
-- ---------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  description text check (description is null or char_length(description) <= 300),
  -- RESTRICT: an account that still owns a workspace cannot be deleted (no stranded workspaces).
  owner_id uuid not null references public.profiles (id) on delete restrict,
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workspaces_owner_idx on public.workspaces (owner_id);

create trigger workspaces_updated_at before update on public.workspaces
  for each row execute function private.set_updated_at();
create trigger workspaces_timezone before insert or update of timezone on public.workspaces
  for each row execute function private.validate_timezone();

create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member', 'viewer')),
  joined_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);

create table public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text check (email is null or (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  -- Owner can never be granted through an invitation.
  role text not null check (role in ('admin', 'member', 'viewer')),
  -- SHA-256 of the raw token. The raw token is returned once to the inviter and never stored.
  token_hash bytea not null unique,
  invited_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at),
  check (not (accepted_at is not null and revoked_at is not null))
);
create index workspace_invitations_ws_idx on public.workspace_invitations (workspace_id, expires_at);

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  color text not null default 'lime' check (color in ('lime', 'lavender', 'ink', 'coral', 'sky', 'amber', 'mint')),
  icon text not null default 'folder' check (icon ~ '^[a-z0-9-]{1,40}$'),
  -- "archived" is modelled by archived_at, so restoring returns the project to its prior status.
  status text not null default 'in_progress' check (status in ('in_progress', 'under_review', 'on_hold', 'completed')),
  start_at date,
  due_at date,
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  check (due_at is null or start_at is null or due_at >= start_at)
);
create index projects_ws_status_idx on public.projects (workspace_id, status) where archived_at is null;

create trigger projects_updated_at before update on public.projects
  for each row execute function private.set_updated_at();
create trigger projects_tenant before update on public.projects
  for each row execute function private.guard_tenant_columns();

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text check (description is null or char_length(description) <= 5000),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'completed', 'cancelled')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  assignee_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  start_at timestamptz,
  due_at timestamptz,
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes between 1 and 100000),
  progress smallint not null default 0 check (progress between 0 and 100),
  position double precision not null default 0,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  check (due_at is null or start_at is null or due_at >= start_at),
  -- Same-workspace guarantees: project and assignee must belong to this task's workspace.
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete set null (project_id),
  foreign key (workspace_id, assignee_id) references public.workspace_members (workspace_id, user_id) on delete set null (assignee_id)
);
create index tasks_ws_status_idx on public.tasks (workspace_id, status);
create index tasks_project_idx on public.tasks (project_id);
create index tasks_assignee_start_idx on public.tasks (assignee_id, start_at);
create index tasks_ws_completed_idx on public.tasks (workspace_id, completed_at) where completed_at is not null;
create index tasks_ws_due_idx on public.tasks (workspace_id, due_at);

-- completed_at tracks the *current* completion. Reopening a task clears it, so reopened
-- tasks drop out of "Tasks completed" totals (documented in docs/analytics.md).
create or replace function private.tasks_completion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status is distinct from 'completed' then
      new.completed_at := coalesce(new.completed_at, now());
      if tg_op = 'UPDATE' then new.completed_at := now(); end if;
    end if;
    new.progress := 100;
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_completion before insert or update of status on public.tasks
  for each row execute function private.tasks_completion();
create trigger tasks_updated_at before update on public.tasks
  for each row execute function private.set_updated_at();
create trigger tasks_tenant before update on public.tasks
  for each row execute function private.guard_tenant_columns();

-- ---------------------------------------------------------------------------
-- task comments
-- ---------------------------------------------------------------------------
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (task_id, workspace_id) references public.tasks (id, workspace_id) on delete cascade
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);
create index task_comments_ws_idx on public.task_comments (workspace_id);

create trigger task_comments_updated_at before update on public.task_comments
  for each row execute function private.set_updated_at();
create trigger task_comments_tenant before update on public.task_comments
  for each row execute function private.guard_tenant_columns();

-- ---------------------------------------------------------------------------
-- events
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text check (description is null or char_length(description) <= 2000),
  start_at timestamptz not null,
  end_at timestamptz not null,
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  meeting_url text check (meeting_url is null or (char_length(meeting_url) <= 500 and meeting_url ~ '^https://')),
  created_by uuid references public.profiles (id) on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete set null (project_id)
);
create index events_ws_start_idx on public.events (workspace_id, start_at);

create trigger events_updated_at before update on public.events
  for each row execute function private.set_updated_at();
create trigger events_tenant before update on public.events
  for each row execute function private.guard_tenant_columns();
create trigger events_timezone before insert or update of timezone on public.events
  for each row execute function private.validate_timezone();

-- ---------------------------------------------------------------------------
-- time entries
-- ---------------------------------------------------------------------------
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at),
  check (ended_at is null or ended_at - started_at <= interval '24 hours'),
  foreign key (task_id, workspace_id) references public.tasks (id, workspace_id) on delete cascade
);
create index time_entries_ws_started_idx on public.time_entries (workspace_id, started_at);
create index time_entries_task_idx on public.time_entries (task_id);
-- At most one running timer per user.
create unique index time_entries_one_active_per_user on public.time_entries (user_id) where ended_at is null;

create trigger time_entries_updated_at before update on public.time_entries
  for each row execute function private.set_updated_at();
create trigger time_entries_tenant before update on public.time_entries
  for each row execute function private.guard_tenant_columns();

-- ---------------------------------------------------------------------------
-- notifications & activity
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null check (type in ('task_assigned', 'task_status', 'comment_added', 'member_joined', 'role_changed', 'event_created', 'ownership_transferred')),
  entity_type text not null check (entity_type in ('task', 'project', 'event', 'member', 'workspace')),
  entity_id uuid,
  message text not null check (char_length(message) <= 300),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) <= 60),
  entity_type text not null check (entity_type in ('task', 'project', 'event', 'member', 'workspace', 'invitation')),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_ws_idx on public.activity_logs (workspace_id, created_at desc);

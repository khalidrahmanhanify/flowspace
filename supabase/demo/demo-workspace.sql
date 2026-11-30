-- LOCAL DEVELOPMENT ONLY. Never run against a production project.
-- Creates a "Demo workspace" with sample projects, tasks, an event and time entries for the most
-- recently created user in auth.users. Runs as the database owner (bypasses RLS by design).
--   npx supabase db query -f supabase/demo/demo-workspace.sql
do $$
declare
  owner_id uuid;
  ws uuid;
  p1 uuid;
  p2 uuid;
  p3 uuid;
  t1 uuid;
  tz text;
  today timestamptz;
begin
  select u.id into owner_id from auth.users u order by u.created_at desc limit 1;
  if owner_id is null then
    raise exception 'No users yet: sign up in the local app first.';
  end if;
  select coalesce(nullif(p.timezone, ''), 'UTC') into tz from public.profiles p where p.id = owner_id;
  today := date_trunc('day', now() at time zone tz) at time zone tz;

  update public.profiles set onboarded_at = coalesce(onboarded_at, now()),
    display_name = coalesce(nullif(display_name, ''), 'Demo owner') where id = owner_id;

  insert into public.workspaces (name, slug, description, owner_id, timezone)
  values ('Demo workspace', 'demo-' || substr(md5(random()::text), 1, 6),
          'Sample data for local development. Safe to delete.', owner_id, tz)
  returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, owner_id, 'owner');

  insert into public.projects (workspace_id, name, color, icon, status, created_by)
    values (ws, 'Website relaunch', 'lavender', 'layout', 'in_progress', owner_id) returning id into p1;
  insert into public.projects (workspace_id, name, color, icon, status, created_by)
    values (ws, 'Greenleaf', 'lime', 'leaf', 'in_progress', owner_id) returning id into p2;
  insert into public.projects (workspace_id, name, color, icon, status, created_by)
    values (ws, 'Brand guide', 'ink', 'palette', 'under_review', owner_id) returning id into p3;

  insert into public.tasks (workspace_id, project_id, title, status, progress, assignee_id, created_by, start_at, due_at)
  values
    (ws, p1, 'Wireframe UI', 'completed', 100, owner_id, owner_id, today + interval '10 hours', today + interval '13 hours'),
    (ws, p2, 'UI design', 'in_progress', 45, owner_id, owner_id, today + interval '13 hours', today + interval '17 hours'),
    (ws, p3, 'Motion design', 'cancelled', 0, owner_id, owner_id, today + interval '9 hours', today + interval '12 hours'),
    (ws, p1, 'App design', 'review', 80, owner_id, owner_id, today + interval '14 hours', today + interval '17 hours'),
    (ws, p2, 'Write release notes', 'todo', 0, owner_id, owner_id, null, today + interval '2 days');

  -- Completion history for the chart (completed_at is set explicitly for past dates).
  insert into public.tasks (workspace_id, project_id, title, status, assignee_id, created_by, completed_at)
  select ws, p3, 'Completed sample ' || g, 'completed', owner_id, owner_id, now() - (g * interval '4 days')
  from generate_series(1, 30) g;

  select id into t1 from public.tasks where workspace_id = ws and title = 'UI design';
  insert into public.time_entries (workspace_id, task_id, user_id, started_at, ended_at)
  select ws, t1, owner_id, today - (g * interval '1 day') + interval '9 hours',
         today - (g * interval '1 day') + interval '9 hours' + ((360 + g * 11) * interval '1 minute')
  from generate_series(1, 10) g;

  insert into public.events (workspace_id, project_id, title, start_at, end_at, timezone, created_by)
  values (ws, p2, 'Greenleaf check-in', today + interval '16 hours', today + interval '16 hours 30 minutes', tz, owner_id);

  raise notice 'Demo workspace created (id %). Reload the app.', ws;
end;
$$;

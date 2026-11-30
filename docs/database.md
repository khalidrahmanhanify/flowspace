# Database

Migrations (source of truth, applied in order):

| File                             | Contents                                                                    |
| -------------------------------- | --------------------------------------------------------------------------- |
| `20261130000100_core_schema.sql` | tables, constraints, indexes, generic triggers, auth user → profile trigger |
| `20261130000200_rls.sql`         | grants, RLS enablement, helper functions, policies                          |
| `20261130000300_functions.sql`   | privileged RPCs, notification/activity triggers, Realtime publication       |

## Tables

| Table                                     | Notes                                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `profiles`                                | 1:1 with `auth.users`; display name, avatar URL (https only), IANA timezone, `onboarded_at`         |
| `workspaces`                              | unique slug (`^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$`), `owner_id` **ON DELETE RESTRICT**                |
| `workspace_members`                       | unique `(workspace_id, user_id)`; role ∈ owner/admin/member/viewer                                  |
| `workspace_invitations`                   | `token_hash bytea` (SHA-256), role ∈ admin/member/viewer, expiry, accepted/revoked                  |
| `projects`                                | status ∈ in_progress/under_review/on_hold/completed; archive = `archived_at`                        |
| `tasks`                                   | status, priority, progress 0–100, position (board order), `completed_at` (trigger-managed)          |
| `task_comments`, `events`, `time_entries` | tenant-scoped; events `end_at > start_at`; entries ≤ 24 h, non-negative, one running timer per user |
| `notifications`, `activity_logs`          | written only by triggers/functions                                                                  |

### Tenant-safe relationships

Composite foreign keys make cross-workspace references impossible at the database level:

- `tasks (project_id, workspace_id) → projects (id, workspace_id)`
- `tasks (workspace_id, assignee_id) → workspace_members (workspace_id, user_id)` — the assignee
  must be a member of _that_ workspace; removing a member unassigns their tasks
- `task_comments/time_entries (task_id, workspace_id) → tasks (id, workspace_id)`
- `events (project_id, workspace_id) → projects (id, workspace_id)`

A `guard_tenant_columns` trigger (plus column-level grants) prevents moving rows between workspaces.

### Deletion behaviour

- Deleting a workspace cascades all its data.
- Deleting a project keeps its tasks (their `project_id` becomes null).
- Deleting an account: memberships and time entries are deleted; comments/tasks keep the row
  with author/creator null (“Former member”); blocked while the user owns a workspace.

## Types

`src/lib/supabase/types.ts` is hand-maintained to match the migrations. To regenerate from a
linked project and compare:

```bash
npx supabase gen types --lang typescript --remote > /tmp/generated.ts
```

## Demo data

`supabase/seed.sql` is a no-op (no fake data on reset). `supabase/demo/demo-workspace.sql` builds a
sample workspace for the newest **local** user: `npx supabase db query -f supabase/demo/demo-workspace.sql`.

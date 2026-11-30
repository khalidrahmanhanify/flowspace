# Testing

| Layer             | Command                              | Covers                                                                                                                                                                                               |
| ----------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit/component    | `npm test`                           | analytics (buckets, change %, best result, average time, progress), timezone/DST maths, CSV escaping + formula injection, validation schemas, safe redirects, board positions, accessible components |
| Database security | `npm run test:rls`                   | **106 assertions** — see below                                                                                                                                                                       |
| E2E (UI)          | `PW_CHANNEL=msedge npm run test:e2e` | landing/legal, dashboard composition at 1440×1024 and mobile, no page overflow, timeline popover → details, CSV download, create task, validation, list/board views                                  |
| Static            | `npm run check`                      | prettier, eslint, tsc, tests, build, bundle secret scan                                                                                                                                              |

## RLS suite (`supabase/tests/01_tenancy_rls.test.sql`)

Runs against Postgres in Docker, or **PGlite** (Postgres compiled to WASM) when Docker isn’t
available. `supabase/tests/shim/` emulates the Supabase pieces the migrations need
(`auth.users`, `auth.uid()` from JWT claims, `anon`/`authenticated`/`service_role`, publication).

Scenarios include:

- anon cannot read tables or call RPCs
- outsider **cannot SELECT** another workspace’s workspace/members/projects/tasks/events/activity/profiles
- outsider **cannot INSERT** projects/tasks/comments/time entries into another workspace
- outsider **UPDATE/DELETE** on another workspace affects 0 rows
- cross-workspace references (task→foreign project, assignee who isn’t a member, comment on a
  foreign task) fail with foreign-key errors
- rows can’t be moved between workspaces; `created_by`/`author_id`/`user_id` can’t be spoofed
- membership can’t be written directly; no self-promotion; admins can’t create admins, demote/remove
  the owner, take ownership or delete the workspace; nobody changes their own role
- viewers can read but not create/update/delete anything
- invitations: owner role never invitable, raw token not stored, wrong account / revoked / expired /
  reused / unknown tokens rejected, unverified emails rejected
- one running timer per user; negative or >24 h entries rejected
- completion trigger sets/clears `completed_at`; progress/date constraints
- notifications: one per person per mutation, private to recipient, only `read_at` editable
- ownership transfer keeps exactly one owner; last owner can’t leave; owners can’t delete their
  account while owning a workspace; cascade delete works with triggers
- RLS enabled on every `public` table

With a local Supabase stack the same file should also run against the real platform on a
**fresh** local database (it creates test users):
`npx supabase db query -f supabase/tests/01_tenancy_rls.test.sql`. This was not verified in the
build environment (no Docker), so treat the first run there as part of setup.

## Full-stack E2E (manual / future automation)

These need a real Supabase project + SMTP and aren’t automated yet:

1. Sign up (A) → confirm email → profile → create workspace.
2. Invite B as member → copy link → sign up B with that email → accept → lands in A’s workspace.
3. B creates a project + task assigned to A, moves it on the board → A sees it live and gets a
   notification.
4. Invite C as viewer → C cannot create/edit (buttons hidden; direct API calls rejected).
5. A switches between two workspaces; B cannot open A’s other workspace URL.
6. Password reset; account deletion (blocked while owning a workspace).

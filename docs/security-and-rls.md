# Security & Row Level Security

Tenant isolation is a release blocker. Two independent layers protect every table:

1. **Grants** — `anon` gets nothing. `authenticated` gets only the verbs (and, for updates, only the
   columns) it needs. E.g. `tasks.workspace_id`, `workspaces.owner_id` and `notifications.message`
   are not updatable at all.
2. **RLS policies** — every policy is `to authenticated` **and** an explicit predicate. Being signed in
   is never sufficient.

## Helper functions

In the non-exposed `private` schema, `SECURITY DEFINER`, `set search_path = ''`, fully-qualified,
`stable`, executable only by `authenticated`/`service_role`:

| Function                         | Meaning                                                  |
| -------------------------------- | -------------------------------------------------------- |
| `private.is_member(ws)`          | caller is in the workspace                               |
| `private.can_write(ws)`          | owner/admin/member                                       |
| `private.is_admin(ws)`           | owner/admin                                              |
| `private.workspace_role(ws)`     | caller’s role or null                                    |
| `private.shares_workspace(user)` | caller and user share ≥ 1 workspace (profile visibility) |

Being definer functions they read `workspace_members` without re-entering its RLS (no recursion).

## Policy matrix

| Table                 | SELECT                     | INSERT                    | UPDATE                    | DELETE             |
| --------------------- | -------------------------- | ------------------------- | ------------------------- | ------------------ |
| profiles              | self or co-member          | (trigger)                 | self (name/avatar/tz)     | —                  |
| workspaces            | member                     | via `create_workspace()`  | admin (name/slug/desc/tz) | owner              |
| workspace_members     | member                     | via functions only        | via functions only        | via functions only |
| workspace_invitations | admin                      | via `create_invitation()` | via `revoke_invitation()` | —                  |
| projects / tasks      | member                     | writer, `created_by = me` | writer                    | admin or creator   |
| task_comments         | member                     | writer, `author_id = me`  | author                    | author or admin    |
| events                | member                     | writer, `created_by = me` | creator or admin          | creator or admin   |
| time_entries          | member                     | writer, `user_id = me`    | own                       | own                |
| notifications         | own (while still a member) | triggers                  | own `read_at` only        | own                |
| activity_logs         | member                     | triggers                  | —                         | —                  |

“writer” = owner/admin/member. Viewers are read-only everywhere.

## Privileged functions

Pattern: `public.fn` (SECURITY INVOKER, exposed as RPC) → `private.fn` (SECURITY DEFINER, does every
check using `auth.uid()`). Execute revoked from `public`/`anon`.

- `create_workspace` — verified email required; creator becomes owner; max 20 owned workspaces.
- `create_invitation` — owner/admin only; only owners can invite admins; **never owner**;
  1 h–30 d expiry; 30/hour per inviter and 100 pending per workspace (abuse limits);
  returns the raw 256-bit token once, stores `sha256(token)`.
- `get_invitation` / `accept_invitation` — signed-in, verified email; checks revoked/used/expired and
  email binding; row-locked (`FOR UPDATE`) so a token can only be consumed once.
- `update_member_role` — no self-changes, owner role only via transfer, admins manage only
  members/viewers and cannot create admins.
- `remove_member` — the owner can never be removed or leave (transfer or delete first); stops the
  leaver’s running timer.
- `transfer_ownership` — owner only; atomically swaps roles and `workspaces.owner_id`.
- `workspace_member_emails` — admins only.

## Other controls

- `profiles` metadata (`display_name`) is cosmetic; **no authorization reads user metadata**.
- Account deletion runs in the `delete-account` Edge Function with the secret key held server-side;
  it identifies the caller only from their access token and refuses while they own workspaces (also
  enforced by `ON DELETE RESTRICT`).
- Realtime: tables are added to `supabase_realtime`; postgres_changes authorizes every event
  against the subscriber’s RLS; the client subscribes only to the open workspace.
- Static hosting headers (`public/_headers`): CSP limited to self + `*.supabase.co`, frame-ancestors
  none, nosniff, referrer policy.
- CSV export neutralises formula injection (`=`, `+`, `-`, `@` prefixes).
- `?next=` redirects are restricted to same-origin relative paths.
- `npm run check:secrets` fails the build check if a secret/service-role key appears in `dist/`.

## Verifying

```bash
npm run test:rls                                  # 106 assertions, see docs/testing.md
npx supabase db advisors --remote                 # after pushing to a hosted project
```

Expected advisor notes: none for RLS-disabled tables. If an advisor flags the `private.*` definer
functions, that is by design (non-exposed schema, fixed search_path, explicit checks).

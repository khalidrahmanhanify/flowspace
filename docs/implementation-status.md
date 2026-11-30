# Implementation status

_Last updated: 30 Nov 2026_

## Done

- All MVP modules from the product brief: landing, auth (sign-up with verification, sign-in,
  reset, callback), onboarding, multi-workspace + switcher, 4 roles, invitations, dashboard,
  projects (+ detail), tasks (board/list/timeline, comments, time), team, events, time tracking,
  analytics, notifications + activity inbox, workspace search (Ctrl/⌘ K), CSV exports, workspace &
  profile settings, personal data export, account deletion, integrations directory, privacy/terms drafts.
- Database: migrations, constraints, tenant-safe composite FKs, RLS on every table, privileged
  functions, triggers, realtime publication.
- Tests: 32 unit/component, 106 RLS/SQL assertions, 16 Playwright E2E (desktop + mobile).
- Responsive: 3 columns ≥1280 px, 2 columns on tablet, stacked on mobile with the timeline
  scrolling inside its own card.

## Verified in this environment

| Check                                    | Result                              |
| ---------------------------------------- | ----------------------------------- |
| `prettier --check`, `eslint`, `tsc -b`   | pass                                |
| `vitest run`                             | 32/32 pass                          |
| `npm run test:rls` (PGlite engine)       | 106/106 assertions pass             |
| `playwright test` (Edge, design preview) | 16/16 pass                          |
| `vite build` + `check:secrets`           | pass, no privileged keys in `dist/` |
| `supabase config validate`               | valid                               |

## Not verified here (needs credentials / Docker)

- Running against a real Supabase project (hosted or local stack): auth emails, Realtime delivery
  between two browsers, Edge Function deployment, `db advisors`.
- Cloudflare Pages deployment.
- RLS suite on a Docker/real Supabase Postgres (it ran on PGlite — same Postgres engine compiled to
  WASM, with a shim for the Supabase `auth` schema).

## Known limitations / next tasks

1. Invitation emails are not sent (copy-link only) — needs an email-provider Edge Function.
2. Avatars are URL-based; Storage uploads with per-user policies are a follow-up.
3. Event participants/RSVPs are not modelled; the event card shows the organiser.
4. Full-stack E2E (two real accounts) is documented in docs/testing.md but not automated.
5. Activity log retention / notification cleanup jobs are not scheduled.
6. Search is client-side over the workspace’s (RLS-filtered) projects/tasks/members — fine for
   small teams; move to Postgres full-text search for large workspaces.

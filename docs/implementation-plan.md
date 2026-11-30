# Implementation plan (as executed)

0. **Inspect** — empty folder; Node 24 / npm 11; no Supabase CLI (added as dev dependency, v3.4);
   Docker installed but unusable (WSL missing); no `gh` CLI. Reference image copied to
   `design-reference/`.
1. **Foundation** — Vite 8 + React 19 + TS 6 (typescript-eslint supports < 6.1), Tailwind 4 tokens,
   Radix primitives, TanStack Query, React Router 8, error boundary, config-missing screen.
2. **Schema & security** — three migrations (schema, grants+RLS, functions/triggers/realtime);
   RLS test suite with a Supabase shim, runnable on Docker or PGlite.
3. **Auth & tenancy** — sign-up/in, verification callback, reset, onboarding, workspace
   create/switch, invitations (hashed single-use tokens), roles, ownership transfer.
4. **Projects & tasks** — CRUD, archive/restore, Kanban (dnd-kit, keyboard), list, timeline,
   detail dialog with comments and time tracking, optimistic updates with rollback.
5. **Dashboard & modules** — reference-faithful dashboard wired to real queries, events,
   analytics, notifications/activity, search, CSV exports, settings, data export, account deletion,
   integrations directory (honest “Coming soon”).
6. **Quality** — unit/component tests, RLS suite, Playwright E2E on a design-preview mock, bundle
   secret scan, docs.

# Architecture

```
Browser (React SPA on Cloudflare Pages)
  ├─ supabase-js (publishable key) ──► Supabase Auth      (email/password, PKCE, email verification)
  ├─ PostgREST (Data API) ───────────► Postgres + RLS     (all reads/writes, tenant isolation)
  ├─ RPC (public.* invoker wrappers) ► private.* SECURITY DEFINER functions (membership, invites)
  ├─ Realtime postgres_changes ──────► per-workspace channel, RLS-authorised events
  └─ functions.invoke('delete-account') ► Edge Function (secret key, server-side only)
```

## Frontend layout

```
src/
  app/            App router, error boundary, WorkspaceLayout (shell), AppHeader
  components/     ui/ (button, form, dialog, menu, misc, confirm) · shared/ (Logo, PageHeader)
  features/
    auth/         AuthProvider (session + profile), guards, login/signup/reset/callback pages
    onboarding/   profile setup → first workspace
    workspaces/   queries, WorkspaceContext (role + members), create form, resolver
    dashboard/    WorkspaceHeader, ProjectsTeamCard, InsightCards, MyTaskCard, Timeline, StatusSummary
    projects/ tasks/ team/ events/ time/ notifications/ search/ analytics/ settings/ integrations/
    realtime/     useWorkspaceRealtime
    public/       landing, legal, 404, config-missing screen
  lib/            supabase client + types, dates (tz), analytics (pure), csv export, validation (zod)
  dev/            design-preview mock backend (dev only, tree-shaken from production)
```

## Key decisions

- **Server state** lives in TanStack Query. Query keys always start with `[resource, workspaceId]`
  so realtime events and mutations can invalidate a whole workspace slice.
- **Optimistic updates** only for task moves/edits (board drag, status), with snapshot rollback
  and an error toast when the database rejects the change (e.g. a viewer).
- **Routes:** `/app/:workspaceSlug/*`. Route guards are UX only; RLS is the boundary.
- **Timezones:** timestamps are `timestamptz` (UTC). The UI renders in the viewer’s profile
  timezone using `Intl` (`src/lib/dates.ts`), including day/week boundaries for the timeline and
  analytics buckets.
- **Privileged operations** are Postgres functions (atomic, transactional) rather than Edge
  Functions, except account deletion which needs the Auth admin API.
- **Code splitting:** each page is lazy-loaded; charts load only with the dashboard/analytics.
- **No fake data in real workspaces.** Empty states everywhere; sample data exists only in
  design-preview mode and the explicit local demo seed.

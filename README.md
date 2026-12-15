# FlowSpace

A multi-workspace project and team collaboration app: dashboard, projects, Kanban/list/timeline
tasks, team & invitations, events, time tracking, analytics, notifications and CSV reports.

- **Frontend:** React 19 + Vite 8 + TypeScript, Tailwind CSS 4, TanStack Query, React Router,
  Recharts, dnd-kit, React Hook Form + Zod, Radix primitives, lucide icons.
- **Backend:** Supabase (Postgres + Row Level Security, Auth, Realtime, one Edge Function).
- **Hosting:** Cloudflare Pages (static) + Supabase. Free tiers to start — see
  [docs/deployment.md](docs/deployment.md) for limits and what “free” does and doesn’t mean.

The visual target is the reference dashboard in [`design-reference/`](design-reference/) with
original FlowSpace branding. Product spec: [docs/product-brief.md](docs/product-brief.md).

## Quick start

### 1. Look at the UI without any backend (2 minutes)

```bash
npm install
npm run dev:preview        # http://localhost:5173/app/studio-north/dashboard
```

Design-preview mode answers API calls in the browser with fictional sample data (clearly
labelled on screen, nothing is saved). It is excluded from production builds.

### 2. Run against a real Supabase project

```bash
cp .env.example .env.local          # fill VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npx supabase login
npx supabase link                   # choose your project
npx supabase db push --remote       # applies supabase/migrations
npx supabase functions deploy delete-account --remote --use-api --no-verify-jwt
npm run dev                         # http://localhost:5173
```

Then configure Auth URLs and SMTP — **required before public sign-ups**:
[docs/deployment.md](docs/deployment.md) · [docs/smtp-setup.md](docs/smtp-setup.md).

### 3. Local Supabase stack (needs Docker)

```bash
npx supabase start                  # prints local URL + publishable key
npx supabase db reset               # applies migrations + seed.sql
npm run dev
```

## Scripts

| Command                                       | What it does                                                                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev` / `dev:preview`                 | Dev server (real backend / in-browser sample data)                                                                                                        |
| `npm run build`                               | Typecheck + production build to `dist/`                                                                                                                   |
| `npm run lint` · `typecheck` · `format:check` | Static checks                                                                                                                                             |
| `npm test`                                    | Unit + component tests (Vitest)                                                                                                                           |
| `npm run test:rls`                            | **Database security suite**: 106 assertions incl. cross-tenant SELECT/INSERT/UPDATE/DELETE denial (Docker Postgres, or PGlite when Docker is unavailable) |
| `npm run test:e2e`                            | Playwright flows against the design preview (desktop + mobile) — `PW_CHANNEL=msedge` reuses an installed browser                                          |
| `npm run check:secrets`                       | Scans `dist/` for privileged keys                                                                                                                         |
| `npm run check`                               | Everything above except E2E/RLS                                                                                                                           |

## Documentation

- [Architecture](docs/architecture.md) · [Database](docs/database.md) · [Security & RLS](docs/security-and-rls.md)
- [Analytics definitions](docs/analytics.md) · [Environment variables](docs/environment-variables.md)
- [SMTP setup](docs/smtp-setup.md) · [Deployment](docs/deployment.md) · [Testing](docs/testing.md)
- [Launch checklist](docs/launch-checklist.md) · [Implementation status](docs/implementation-status.md)

## Presentation

A 3D, single-file presentation of the project lives in [`presentation/`](presentation/README.md)
(`npm run presentation:build` → `presentation/dist/FlowSpace-Presentation.html`).

## Security in one paragraph

Every tenant table has RLS; policies combine `to authenticated` with explicit membership/role
checks via `SECURITY DEFINER` helpers in a non-exposed `private` schema. Membership is never
writable from the client — role changes, removals, ownership transfer and invitations go through
audited functions. Invitation tokens are 256-bit, single-use, expiring and stored only as SHA-256
hashes. The browser only ever sees the publishable key. See [docs/security-and-rls.md](docs/security-and-rls.md).

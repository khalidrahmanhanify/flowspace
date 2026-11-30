# Environment variables

## Browser (Vite) — public by definition

Everything prefixed `VITE_` is compiled into JavaScript that every visitor downloads.

| Variable                        | Required | Value                                                                                                                                              |
| ------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | yes      | `https://<project-ref>.supabase.co` (local: printed by `npx supabase start`)                                                                       |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | yes      | `sb_publishable_…` from Project Settings → API Keys. A legacy `anon` JWT also works until Supabase retires legacy keys (announced for early 2027). |
| `VITE_SITE_URL`                 | no       | Public origin for invite/auth links, e.g. `https://flowspace.pages.dev`. Defaults to the current origin.                                           |

Locally: copy `.env.example` → `.env.local` (git-ignored). On Cloudflare Pages: Settings →
Variables and Secrets (they are build-time values for Vite).

Without these the app shows a “not connected” screen instead of crashing.

## Server-side only — never `VITE_`

| Where                    | Variable                                                                       | Notes                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Edge Function runtime    | `SUPABASE_URL`, `SUPABASE_SECRET_KEYS` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) | Injected automatically by Supabase. `delete-account` reads the default secret key.                                                                                   |
| Edge Function (optional) | `ALLOWED_ORIGINS`                                                              | Comma-separated origins allowed by CORS, e.g. `https://flowspace.pages.dev,http://localhost:5173`. Set with `npx supabase secrets set --remote ALLOWED_ORIGINS=...`. |
| Supabase dashboard       | SMTP host/user/password                                                        | Auth → SMTP settings. See smtp-setup.md.                                                                                                                             |

`.env.design-preview` contains a deliberately fake host/key for the offline design preview.

`npm run check:secrets` scans the production bundle for `sb_secret_`, service-role JWTs and similar.

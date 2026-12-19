# Deployment

Target: static SPA on **Cloudflare Pages** + **Supabase** (database, Auth, Realtime, Edge Function).
Supabase CLI v3 targets the local stack by default; hosted operations take `--remote` and ask
for confirmation (pass `--yes` in CI). Discover flags with `npx supabase <cmd> --help`.

## 1. Supabase project

```bash
npx supabase login
npx supabase link                                   # pick the project (stored in supabase/.temp)
npx supabase db push --remote                       # apply migrations
npx supabase functions deploy delete-account --remote --use-api --no-verify-jwt
npx supabase functions deploy mirror-image --remote --use-api --no-verify-jwt   # backs up pasted avatar images
npx supabase secrets set --remote ALLOWED_ORIGINS=https://<your-site>,http://localhost:5173
npx supabase db advisors --remote                   # security/performance review
```

Dashboard settings:

- **Auth → Sign In / Providers → Email**: enabled, _Confirm email_ **on**.
- **Auth → URL Configuration**: Site URL + redirect URLs (`/auth/callback`, `/reset-password`).
- **Auth → SMTP**: custom SMTP (see smtp-setup.md). **Required for public sign-ups.**
- **Auth → Attack protection**: enable CAPTCHA if you see abusive sign-ups; leaked-password
  protection if your plan supports it.
- **API Keys**: copy the publishable key. Never share or commit the secret key.
- **Database → Publications**: `supabase_realtime` should list projects, tasks, task_comments,
  events, workspace_members, notifications, time_entries (the migration adds them).

## 2. Cloudflare Pages

1. Push the repository to GitHub.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the repo.
3. Build command `npm run build`, output directory `dist`, Node 22+ (`NODE_VERSION=22` variable
   if needed).
4. Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_URL=https://<project>.pages.dev`.
5. Deploy. `public/_redirects` provides SPA fallback; `public/_headers` sets security headers.
6. Add the `*.pages.dev` URL to Supabase Auth URL configuration and `ALLOWED_ORIGINS`.
7. Verify on the deployed URL: sign up → confirm email → onboarding → create workspace → invite a
   second account → accept → both see live task updates; password reset; account deletion.

## 2b. Netlify (alternative to Cloudflare Pages)

`netlify.toml` sets the build (`npm run build` → `dist`, Node 22); `public/_redirects` and
`public/_headers` work unchanged. In Netlify: Add new site → Import from GitHub → pick the repo →
Site configuration → Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
`VITE_SITE_URL=https://<site>.netlify.app` → Deploy. Then add that URL to Supabase Auth URL
configuration and `ALLOWED_ORIGINS`.

A custom domain is optional and normally costs money to register.

## Free-tier reality check

Re-check the live pricing pages before launch; as recorded in the product brief (Nov 2026):

| Provider            | Free plan notes                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Supabase            | 500 MB DB, 5 GB egress, 1 GB storage, 50k MAU; **pauses after ~1 week of inactivity; no automatic backups**; 2 free projects; Realtime 200 concurrent connections. |
| Supabase Auth email | Built-in sender is test-only → custom SMTP required.                                                                                                               |
| Cloudflare Pages    | 500 builds/month, 1 concurrent build, 20k files, 25 MiB per asset.                                                                                                 |

A free setup is right for development, classes and a small pilot. For a service people depend on,
move Supabase to a paid plan (backups, no pausing) and monitor egress, Realtime connections and
email volume. There is no uptime guarantee on free plans.

## Backups

Free projects have no automatic backups. Until upgrading, take periodic logical dumps:

```bash
npx supabase db dump --remote -f backups/schema.sql
npx supabase db dump --remote --data-only -f backups/data.sql
```

Store dumps privately (they contain personal data) and never commit them.

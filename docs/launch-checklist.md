# Launch checklist

## Must do before inviting the public

- [ ] Supabase project created; `db push --remote` applied all migrations
- [ ] `npx supabase db advisors --remote` reviewed (no RLS-disabled tables)
- [ ] `delete-account` Edge Function deployed; `ALLOWED_ORIGINS` set
- [ ] Auth: Confirm email ON; minimum password length 8+; Site URL + redirect URLs set
- [ ] **Custom SMTP configured and tested** with an outside address (smtp-setup.md)
- [ ] Auth email rate limits raised appropriately; CAPTCHA considered
- [ ] Cloudflare Pages deployed with the two public variables (+ `VITE_SITE_URL`)
- [ ] Deployed URL verified: sign-up, confirm, reset, invite/accept, realtime between two accounts,
      viewer read-only, workspace switching, CSV export, account deletion
- [ ] Privacy notice & terms reviewed by someone qualified for your jurisdiction; draft banner removed
- [ ] Support / abuse contact address published on the privacy page
- [ ] `npm run check`, `npm run test:rls`, `npm run test:e2e` green on the release commit
- [ ] No secrets in the repo or history (`git log -p | grep -i sb_secret` returns nothing)

## Operations

- [ ] Backup plan (paid plan with backups, or scheduled `db dump`) — Free has no automatic backups
- [ ] Watch Supabase usage: DB size, egress, Realtime connections, email sends
- [ ] Free projects pause after inactivity — upgrade before relying on it
- [ ] Decide data retention for deleted accounts and backups; document it in the privacy notice

## Nice to have soon

- [ ] Invitation emails via provider API (Edge Function)
- [ ] Avatar uploads with Supabase Storage + per-user path policies
- [ ] Automated full-stack E2E against a disposable Supabase branch

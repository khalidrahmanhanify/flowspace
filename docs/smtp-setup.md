# SMTP setup (required before public launch)

Supabase’s built-in email sender is for testing only: it delivers only to addresses on your
Supabase team and is rate-limited to a couple of emails per hour. Public sign-up verification and
password reset therefore need your own SMTP provider. **Do not disable email confirmation to work
around this.**

## Steps

1. Pick a transactional email provider (e.g. Resend, Postmark, Amazon SES, Brevo, Mailgun) and
   verify a sending domain you control (SPF + DKIM records; add DMARC).
2. Create SMTP credentials in the provider.
3. Supabase dashboard → **Authentication → Emails → SMTP Settings** → enable custom SMTP:
   - Sender email: `no-reply@your-domain`
   - Sender name: `FlowSpace`
   - Host / port (usually 587 with STARTTLS) / username / password from the provider
4. **Authentication → Rate Limits**: raise the email rate limit to fit expected sign-ups.
5. **Authentication → URL Configuration**:
   - Site URL: `https://<your-site>`
   - Redirect URLs: `https://<your-site>/auth/callback`, `https://<your-site>/reset-password`
     (plus `http://localhost:5173/...` for development)
6. Optional: customise the Confirm signup / Reset password templates (custom SMTP unlocks template
   editing on the Free plan). Keep `{{ .ConfirmationURL }}`.
7. Test: sign up with an address outside your Supabase team, confirm, sign in; request a password
   reset and complete it — in the **same browser** (PKCE flow).

## Invitation emails

This release does not send invitation emails; admins copy the single-use link from the invite
dialog. Emailing invitations is a planned enhancement (an Edge Function calling the provider’s API
with a server-side key).

## Local development

The local stack (`npx supabase start`) captures all auth emails in its local mail viewer; no SMTP
needed. `supabase/config.jsonc` has `enable_confirmations: true` so local behaviour matches production.

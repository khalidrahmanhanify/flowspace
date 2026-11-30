import { PublicLayout } from './PublicLayout';

const DRAFT_NOTE =
  'Draft for the pilot — this text has not been reviewed by a lawyer and must be reviewed for your jurisdiction before a public launch.';

export default function LegalPages({ kind }: { kind: 'privacy' | 'terms' }) {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl py-12">
        <p role="note" className="rounded-2xl bg-amber/25 px-4 py-3 text-sm text-text">
          {DRAFT_NOTE}
        </p>
        {kind === 'privacy' ? <Privacy /> : <Terms />}
      </article>
    </PublicLayout>
  );
}

function H({ children }: { children: string }) {
  return <h2 className="mt-8 text-xl font-medium">{children}</h2>;
}

function Privacy() {
  return (
    <div className="space-y-3 text-subtle-2 [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="mt-8 text-4xl font-medium tracking-tight text-text">Privacy notice</h1>
      <H>What we collect</H>
      <ul>
        <li>
          Account data: email address, hashed password (handled by our authentication provider),
          display name, optional avatar URL and timezone.
        </li>
        <li>
          Workspace content you or your teammates create: workspaces, projects, tasks, comments,
          events, time entries, notifications and activity history.
        </li>
        <li>
          Technical data needed to run the service, such as authentication session tokens stored in
          your browser.
        </li>
      </ul>
      <p>We do not run advertising trackers and do not sell personal data.</p>
      <H>Why</H>
      <p>
        To provide the service: signing you in, showing your workspaces to their members, sending
        account emails (verification, password reset) and keeping the service secure.
      </p>
      <H>Who can see your data</H>
      <p>
        Workspace content is visible only to members of that workspace, according to their role.
        Your profile (name, avatar) is visible to people you share a workspace with. Workspace
        owners and admins can see members’ email addresses.
      </p>
      <H>Processors</H>
      <ul>
        <li>Supabase — database, authentication and realtime infrastructure.</li>
        <li>Cloudflare — hosting of the web application.</li>
        <li>An email delivery (SMTP) provider configured by the operator, for account emails.</li>
      </ul>
      <H>Retention and your choices</H>
      <p>
        Data is kept while your account exists. From your profile page you can export your personal
        data as JSON and delete your account. If you own workspaces, you must transfer ownership or
        delete them first so they aren’t left without an owner. Backups, if any, may retain data for
        a limited period.
      </p>
      <H>Contact</H>
      <p>
        The operator of this FlowSpace instance should publish a support/abuse contact address here
        before launch.
      </p>
    </div>
  );
}

function Terms() {
  return (
    <div className="space-y-3 text-subtle-2 [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="mt-8 text-4xl font-medium tracking-tight text-text">Terms of use</h1>
      <H>The service</H>
      <p>
        FlowSpace is provided free of charge during its pilot, “as is”, without an uptime guarantee.
        Features and limits may change. It runs on third-party free tiers that may pause or limit
        the service.
      </p>
      <H>Your account</H>
      <p>
        Keep your credentials secure. You are responsible for activity in your account and for the
        content you add to workspaces.
      </p>
      <H>Acceptable use</H>
      <ul>
        <li>No unlawful, harmful or infringing content.</li>
        <li>
          No spam invitations, scraping, or attempts to access workspaces you are not a member of.
        </li>
        <li>No attempts to disrupt or overload the service.</li>
      </ul>
      <H>Workspace ownership</H>
      <p>The workspace owner controls membership and may delete the workspace and its content.</p>
      <H>Termination</H>
      <p>
        You can delete your account at any time from your profile. Accounts that break these terms
        may be suspended.
      </p>
      <H>Liability</H>
      <p>
        To the extent permitted by law, the operator is not liable for data loss or indirect
        damages. Keep your own exports of important data.
      </p>
    </div>
  );
}

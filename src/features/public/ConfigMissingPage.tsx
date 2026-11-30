import { LogoPill } from '@/components/shared/Logo';

/** Shown instead of crashing when the build has no Supabase configuration. */
export function ConfigMissingPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas p-4">
      <div className="w-full max-w-2xl rounded-[var(--radius-shell)] bg-shell p-8 sm:p-12">
        <LogoPill compact />
        <h1 className="mt-8 text-3xl font-medium tracking-tight">
          FlowSpace isn’t connected to a backend yet
        </h1>
        <p className="mt-3 text-subtle-2">
          This build was created without Supabase settings, so sign-in and data are unavailable. If
          you run this site, add the public environment variables and rebuild:
        </p>
        <pre className="mt-6 overflow-x-auto rounded-2xl bg-ink p-5 text-sm leading-relaxed text-lime">
          {`VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`}
        </pre>
        <p className="mt-4 text-sm text-subtle">
          Locally, copy <code>.env.example</code> to <code>.env.local</code>. On Cloudflare Pages,
          set them under Settings → Variables. Never use a secret or service-role key here. See{' '}
          <code>docs/environment-variables.md</code>.
        </p>
      </div>
    </main>
  );
}

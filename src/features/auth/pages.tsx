import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { MailCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { siteOrigin } from '@/lib/env';
import { errorMessage } from '@/lib/utils';
import { forgotSchema, loginSchema, resetSchema, signupSchema } from '@/lib/validation/schemas';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/form';
import { Spinner } from '@/components/ui/misc';
import { AuthLayout } from './AuthLayout';
import { safeNext } from './guards';
import { useAuth } from './AuthProvider';

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const next = safeNext(params.get('next'));

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    setUnconfirmed(null);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      if (/Email not confirmed/i.test(error.message)) setUnconfirmed(values.email);
      setError(errorMessage(error, 'Could not sign in.'));
      return;
    }
    navigate(next, { replace: true });
  });

  const resend = async () => {
    if (!unconfirmed) return;
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: unconfirmed,
      options: { emailRedirectTo: `${siteOrigin()}/auth/callback` },
    });
    setError(error ? errorMessage(error) : 'Verification email sent — check your inbox.');
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your FlowSpace account."
      footer={
        <>
          New to FlowSpace?{' '}
          <Link
            className="font-medium text-ink underline underline-offset-4"
            to={`/signup${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={error} />
        {unconfirmed && (
          <button
            type="button"
            onClick={resend}
            className="text-sm font-medium underline underline-offset-4"
          >
            Resend verification email
          </button>
        )}
        <Field label="Email" error={form.formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" {...form.register('email')} />}
        </Field>
        <Field label="Password" error={form.formState.errors.password?.message}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="current-password"
              {...form.register('password')}
            />
          )}
        </Field>
        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm text-subtle-2 underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}

export function SignupPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: { displayName: '', email: '', password: '', acceptTerms: false },
  });
  const next = safeNext(params.get('next'));

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { display_name: values.displayName },
        emailRedirectTo: `${siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      setError(errorMessage(error, 'Could not create your account.'));
      return;
    }
    // With email confirmation enabled (required for public use) there is no session yet.
    if (data.session) navigate(`/onboarding?next=${encodeURIComponent(next)}`, { replace: true });
    else setSentTo(values.email);
  });

  if (sentTo) {
    return (
      <AuthLayout
        title="Check your inbox"
        subtitle={
          <>
            We sent a verification link to <strong className="text-text">{sentTo}</strong>.
          </>
        }
      >
        <div className="flex items-start gap-4 rounded-3xl bg-lime-soft p-5">
          <MailCheck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
          <p className="text-sm text-text">
            Open the link to verify your email, then come back to sign in. Can’t find it? Check
            spam, or{' '}
            <button
              type="button"
              className="font-medium underline underline-offset-4"
              onClick={async () => {
                const { error } = await supabase.auth.resend({
                  type: 'signup',
                  email: sentTo,
                  options: { emailRedirectTo: `${siteOrigin()}/auth/callback` },
                });
                setError(error ? errorMessage(error) : null);
              }}
            >
              resend it
            </button>
            .
          </p>
        </div>
        <FormError message={error} />
        <Button asChild variant="secondary" className="mt-6">
          <Link to="/login">Back to sign in</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free to use. Set up a workspace in under a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link
            className="font-medium text-ink underline underline-offset-4"
            to={`/login${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={error} />
        <Field label="Your name" error={form.formState.errors.displayName?.message}>
          {(p) => <Input {...p} autoComplete="name" {...form.register('displayName')} />}
        </Field>
        <Field label="Email" error={form.formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" {...form.register('email')} />}
        </Field>
        <Field
          label="Password"
          error={form.formState.errors.password?.message}
          hint="At least 8 characters, with a letter and a number."
        >
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              {...form.register('password')}
            />
          )}
        </Field>
        <div>
          <label className="flex items-start gap-3 text-sm text-subtle-2">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink"
              {...form.register('acceptTerms')}
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="underline underline-offset-4" target="_blank">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="underline underline-offset-4" target="_blank">
                Privacy notice
              </Link>
              .
            </span>
          </label>
          {form.formState.errors.acceptTerms && (
            <p role="alert" className="mt-1.5 text-sm text-coral">
              {form.formState.errors.acceptTerms.message}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const onSubmit = form.handleSubmit(async ({ email }) => {
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteOrigin()}/reset-password`,
    });
    // Same response whether or not the account exists (no account enumeration).
    if (error && /rate limit/i.test(error.message)) setError(errorMessage(error));
    else setSent(true);
  });
  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We’ll email you a secure link to choose a new password."
      footer={
        <Link to="/login" className="underline underline-offset-4">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="rounded-3xl bg-lime-soft p-5 text-sm" role="status">
          If an account exists for that address, a reset link is on its way. The link expires after
          a short time.
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <FormError message={error} />
          <Field label="Email" error={form.formState.errors.email?.message}>
            {(p) => <Input {...p} type="email" autoComplete="email" {...form.register('email')} />}
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [waited, setWaited] = useState(false);
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirm: '' },
  });

  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 2500);
    return () => clearTimeout(t);
  }, []);

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setError(errorMessage(error, 'Could not update your password.'));
    navigate('/app', { replace: true });
  });

  if (!session) {
    return (
      <AuthLayout title="Reset your password">
        {loading || !waited ? (
          <Spinner label="Verifying your reset link" className="justify-start" />
        ) : (
          <div className="space-y-4">
            <FormError message="This reset link is invalid or has expired. Links must be opened in the same browser you requested them from." />
            <Button asChild variant="secondary">
              <Link to="/forgot-password">Request a new link</Link>
            </Button>
          </div>
        )}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={error} />
        <Field label="New password" error={form.formState.errors.password?.message}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              {...form.register('password')}
            />
          )}
        </Field>
        <Field label="Confirm password" error={form.formState.errors.confirm?.message}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              {...form.register('confirm')}
            />
          )}
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
          Update password
        </Button>
      </form>
    </AuthLayout>
  );
}

/** Landing point for email links (verification). supabase-js exchanges the PKCE code itself. */
export function AuthCallbackPage() {
  const { session, loading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [timedOut, setTimedOut] = useState(false);
  const urlError = params.get('error_description');

  useEffect(() => {
    if (session)
      navigate(`/onboarding?next=${encodeURIComponent(safeNext(params.get('next')))}`, {
        replace: true,
      });
  }, [session, navigate, params]);

  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 4000);
    return () => clearTimeout(t);
  }, []);

  if (urlError || (timedOut && !loading && !session)) {
    return (
      <AuthLayout title="Email link" subtitle="We couldn’t sign you in automatically.">
        <div className="space-y-4 text-sm text-subtle-2">
          <p>
            {urlError
              ? 'This link is invalid or has expired.'
              : 'If you opened the link in a different browser or device, your email is probably verified already — just sign in.'}
          </p>
          <Button asChild>
            <Link to="/login">Go to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Signing you in…">
      <Spinner label="Completing sign in" className="justify-start" />
    </AuthLayout>
  );
}

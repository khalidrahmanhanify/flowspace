import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

/** Slug with a short random suffix so two teams called "Design" don't collide. */
export function uniqueSlug(name: string): string {
  const base = slugify(name) || 'workspace';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base.length < 3 ? base + '-ws' : base}-${suffix}`;
}

const ERROR_MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: 'Your session has expired. Please sign in again.',
  EMAIL_NOT_VERIFIED: 'Please verify your email address first.',
  WORKSPACE_LIMIT: 'You have reached the limit of 20 owned workspaces.',
  FORBIDDEN: "You don't have permission to do that in this workspace.",
  ONLY_OWNER: 'Only the workspace owner can do that.',
  ALREADY_OWNER: 'That person is already the owner.',
  NOT_A_MEMBER: 'That person is not a member of this workspace.',
  INVALID_ROLE: 'That role is not allowed.',
  CANNOT_CHANGE_OWN_ROLE: "You can't change your own role.",
  USE_OWNERSHIP_TRANSFER: 'Use “Transfer ownership” to change the owner.',
  OWNER_CANNOT_LEAVE: 'The owner must transfer ownership (or delete the workspace) before leaving.',
  ONLY_OWNER_CAN_INVITE_ADMINS: 'Only the owner can invite admins.',
  INVALID_EXPIRY: 'Choose an expiry between 1 hour and 30 days.',
  RATE_LIMITED: 'Too many invitations in the last hour. Please try again later.',
  TOO_MANY_PENDING: 'This workspace has too many pending invitations. Revoke some first.',
  ALREADY_MEMBER: 'That person is already a member.',
  INVITATION_INVALID: 'This invitation link is not valid.',
  INVITATION_REVOKED: 'This invitation has been revoked.',
  INVITATION_USED: 'This invitation has already been used.',
  INVITATION_EXPIRED: 'This invitation has expired. Ask for a new one.',
  INVITATION_WRONG_ACCOUNT: 'This invitation was sent to a different email address.',
};

type MaybePgError = { message?: string; code?: string; details?: string };

/** Turns Supabase/Postgres errors into short, safe, user-facing text (no SQL internals). */
export function errorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!err) return fallback;
  const e = err as MaybePgError;
  const msg = e.message ?? (typeof err === 'string' ? err : '');
  if (msg && ERROR_MESSAGES[msg]) return ERROR_MESSAGES[msg];
  switch (e.code) {
    case '23505':
      return msg.includes('slug') ? 'That workspace URL is already taken.' : 'That already exists.';
    case '23503':
      return 'That item references something that no longer exists in this workspace.';
    case '23514':
      return 'Some values are out of range. Check dates, progress and durations.';
    case '42501':
      return "You don't have permission to do that.";
    case '22023':
      return msg.startsWith('Invalid timezone') ? 'Unknown timezone.' : fallback;
    case 'PGRST116':
      return 'Not found.';
    // Supabase Auth: the project's outgoing-email quota is used up (project-wide, not per user).
    case 'over_email_send_rate_limit':
      return 'We can’t send emails right now — FlowSpace has reached its hourly email limit. Please try again later.';
    // Supabase's built-in test sender only delivers to the project team's own addresses.
    case 'email_address_not_authorized':
      return 'We can’t send email to this address yet. The site owner needs to finish email setup.';
  }
  if (/email rate limit/i.test(msg))
    return 'We can’t send emails right now — FlowSpace has reached its hourly email limit. Please try again later.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Network error — check your connection.';
  if (/Invalid login credentials/i.test(msg)) return 'Incorrect email or password.';
  if (/Email not confirmed/i.test(msg))
    return 'Please confirm your email address — check your inbox.';
  if (/User already registered/i.test(msg)) return 'An account with this email already exists.';
  if (/rate limit/i.test(msg)) return 'Too many attempts. Please wait a moment and try again.';
  if (/Password should/i.test(msg)) return msg;
  return fallback;
}

export function pluralize(n: number, one: string, many = one + 's') {
  return `${n} ${n === 1 ? one : many}`;
}

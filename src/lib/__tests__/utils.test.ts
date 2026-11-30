import { describe, expect, it } from 'vitest';
import { errorMessage, initials, slugify, uniqueSlug } from '../utils';
import { safeNext } from '@/features/auth/guards';
import { positionBetween } from '@/features/tasks/KanbanBoard';
import { workspaceSchema, taskSchema, inviteSchema } from '../validation/schemas';

describe('utils', () => {
  it('slugifies names', () => {
    expect(slugify('  Design Studio - Kābul!  ')).toBe('design-studio-kabul');
    expect(uniqueSlug('Design')).toMatch(/^design-[a-z0-9]{4}$/);
    expect(uniqueSlug('A')).toMatch(/^a-ws-[a-z0-9]{4}$/);
  });

  it('builds initials', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('plato')).toBe('PL');
    expect(initials('')).toBe('?');
  });

  it('maps server error codes to safe messages', () => {
    expect(errorMessage({ message: 'INVITATION_EXPIRED' })).toMatch(/expired/);
    expect(
      errorMessage({ message: 'new row violates row-level security policy', code: '42501' }),
    ).toBe("You don't have permission to do that.");
    expect(errorMessage({ message: 'syntax error at or near "select"', code: '42601' })).toBe(
      'Something went wrong. Please try again.',
    );
  });

  it('explains auth email quota errors instead of blaming the user', () => {
    const quota = errorMessage({
      message: 'email rate limit exceeded',
      code: 'over_email_send_rate_limit',
    });
    expect(quota).toMatch(/hourly email limit/);
    expect(errorMessage({ message: 'email rate limit exceeded' })).toMatch(/hourly email limit/);
    expect(errorMessage({ message: 'x', code: 'email_address_not_authorized' })).toMatch(
      /email setup/,
    );
    expect(errorMessage({ message: 'Request rate limit reached' })).toMatch(/Too many attempts/);
  });

  it('only allows same-origin relative redirects', () => {
    expect(safeNext('/app/x/tasks')).toBe('/app/x/tasks');
    expect(safeNext('//evil.example')).toBe('/app');
    expect(safeNext('https://evil.example')).toBe('/app');
    expect(safeNext(encodeURIComponent('/invite/abc'))).toBe('/invite/abc');
    expect(safeNext(null)).toBe('/app');
  });

  it('computes board positions between neighbours', () => {
    expect(positionBetween(1, 2)).toBe(1.5);
    expect(positionBetween(3, undefined)).toBe(4);
    expect(positionBetween(undefined, 3)).toBe(2);
    expect(positionBetween(undefined, undefined)).toBe(1);
  });
});

describe('validation', () => {
  it('validates workspace slugs', () => {
    const base = { name: 'X', description: '', timezone: 'UTC' };
    expect(workspaceSchema.safeParse({ ...base, slug: 'good-slug' }).success).toBe(true);
    expect(workspaceSchema.safeParse({ ...base, slug: '-bad' }).success).toBe(false);
    expect(workspaceSchema.safeParse({ ...base, slug: 'ab' }).success).toBe(false);
  });

  it('rejects due before start and out-of-range progress', () => {
    const t = {
      title: 'T',
      description: '',
      projectId: '',
      assigneeId: '',
      status: 'todo',
      priority: 'low',
      estimatedMinutes: '',
      progress: '0',
    } as const;
    expect(
      taskSchema.safeParse({ ...t, startAt: '2026-01-02T10:00', dueAt: '2026-01-01T10:00' })
        .success,
    ).toBe(false);
    expect(taskSchema.safeParse({ ...t, startAt: '', dueAt: '', progress: '101' }).success).toBe(
      false,
    );
    expect(taskSchema.safeParse({ ...t, startAt: '', dueAt: '' }).success).toBe(true);
  });

  it('never allows inviting an owner', () => {
    expect(inviteSchema.safeParse({ email: '', role: 'owner', expiresHours: '168' }).success).toBe(
      false,
    );
    expect(
      inviteSchema.safeParse({ email: 'a@b.co', role: 'viewer', expiresHours: '24' }).success,
    ).toBe(true);
  });
});

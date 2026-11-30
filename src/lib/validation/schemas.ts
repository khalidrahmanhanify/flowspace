import { z } from 'zod';

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const optionalText = (max: number) =>
  z.string().trim().max(max, `Must be at most ${max} characters`).optional().or(z.literal(''));

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const signupSchema = z.object({
  displayName: trimmed(1, 80, 'Name'),
  email: emailSchema,
  password: passwordSchema,
  acceptTerms: z.boolean().refine((v) => v, 'Please accept the terms to continue'),
});

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });

export const profileSchema = z.object({
  displayName: trimmed(1, 80, 'Name'),
  timezone: z.string().min(1, 'Choose a timezone'),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .regex(/^https:\/\//, 'Use an https:// image URL')
    .optional()
    .or(z.literal('')),
});

export const workspaceSchema = z.object({
  name: trimmed(1, 80, 'Workspace name'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/, '3–48 lowercase letters, numbers or dashes'),
  description: optionalText(300),
  timezone: z.string().min(1, 'Choose a timezone'),
});

export const PROJECT_COLORS = ['lime', 'lavender', 'ink', 'coral', 'sky', 'amber', 'mint'] as const;
export const PROJECT_STATUSES = ['in_progress', 'under_review', 'on_hold', 'completed'] as const;
export const TASK_STATUSES = ['todo', 'in_progress', 'review', 'completed', 'cancelled'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date')
  .optional()
  .or(z.literal(''));

export const projectSchema = z
  .object({
    name: trimmed(1, 120, 'Project name'),
    description: optionalText(2000),
    color: z.enum(PROJECT_COLORS),
    icon: z.string().regex(/^[a-z0-9-]{1,40}$/),
    status: z.enum(PROJECT_STATUSES),
    startAt: dateOnly,
    dueAt: dateOnly,
  })
  .refine((v) => !v.startAt || !v.dueAt || v.dueAt >= v.startAt, {
    path: ['dueAt'],
    message: 'Due date must be on or after the start date',
  });

const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'Use a valid date and time')
  .optional()
  .or(z.literal(''));

export const taskSchema = z
  .object({
    title: trimmed(1, 200, 'Title'),
    description: optionalText(5000),
    projectId: z.string().optional().or(z.literal('')),
    assigneeId: z.string().optional().or(z.literal('')),
    status: z.enum(TASK_STATUSES),
    priority: z.enum(TASK_PRIORITIES),
    startAt: localDateTime,
    dueAt: localDateTime,
    estimatedMinutes: z
      .string()
      .regex(/^\d*$/, 'Use whole minutes')
      .refine(
        (v) => v === '' || (Number(v) >= 1 && Number(v) <= 100000),
        'Between 1 and 100000 minutes',
      ),
    progress: z
      .string()
      .regex(/^\d{1,3}$/, 'Use a whole number')
      .refine((v) => Number(v) <= 100, 'At most 100'),
  })
  .refine((v) => !v.startAt || !v.dueAt || v.dueAt >= v.startAt, {
    path: ['dueAt'],
    message: 'Due time must be after the start time',
  });

export const eventSchema = z
  .object({
    title: trimmed(1, 160, 'Title'),
    description: optionalText(2000),
    projectId: z.string().optional().or(z.literal('')),
    startAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'Start is required'),
    endAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'End is required'),
    meetingUrl: z
      .string()
      .trim()
      .max(500)
      .regex(/^https:\/\/\S+$/, 'Use an https:// link')
      .optional()
      .or(z.literal('')),
  })
  .refine((v) => v.endAt > v.startAt, { path: ['endAt'], message: 'End must be after start' });

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email').optional().or(z.literal('')),
  role: z.enum(['admin', 'member', 'viewer']),
  expiresHours: z.enum(['24', '72', '168', '720']),
});

export const manualTimeSchema = z
  .object({
    taskId: z.string().min(1, 'Choose a task'),
    startedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'Start is required'),
    endedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'End is required'),
    note: optionalText(500),
  })
  .refine((v) => v.endedAt > v.startedAt, {
    path: ['endedAt'],
    message: 'End must be after start',
  });

export const commentSchema = z.object({ body: trimmed(1, 5000, 'Comment') });

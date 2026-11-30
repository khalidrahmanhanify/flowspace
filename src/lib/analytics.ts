// Pure analytics calculations. Definitions are documented in docs/analytics.md and are
// deliberately simple so the dashboard can't overstate anything.
import type { Project, ProjectStatus, Task, TimeEntry } from '@/lib/supabase/types';
import {
  addDays,
  dayKey,
  dayRange,
  parseDayKey,
  startOfWeek,
  zonedToUtc,
  type DayKey,
} from './dates';

export type CompletionRange = 'weekly' | 'monthly' | 'yearly';

export type Bucket = {
  key: string;
  label: string;
  start: Date;
  end: Date;
  count: number;
  /** % change vs previous bucket; null when the previous bucket had zero (undefined growth). */
  change: number | null;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Buckets for the "Task completed" chart, in the viewer's timezone.
 *  - weekly:  last 8 Monday-based weeks (incl. current)
 *  - monthly: last 6 calendar months (incl. current)
 *  - yearly:  January..current month of the current year
 */
export function completionBuckets(
  range: CompletionRange,
  now: Date,
  tz: string,
): Omit<Bucket, 'count' | 'change'>[] {
  const today = dayKey(now, tz);
  if (range === 'weekly') {
    const thisWeek = startOfWeek(today);
    return Array.from({ length: 8 }, (_, i) => {
      const startKey = addDays(thisWeek, (i - 7) * 7);
      const s = parseDayKey(startKey);
      return {
        key: startKey,
        label: `${s.day} ${MONTHS[s.month - 1]}`,
        start: dayRange(startKey, tz).start,
        end: dayRange(addDays(startKey, 7), tz).start,
      };
    });
  }
  const { year, month } = parseDayKey(today);
  const monthsBack = range === 'monthly' ? 5 : month - 1;
  return Array.from({ length: monthsBack + 1 }, (_, i) => {
    const offset = i - monthsBack;
    const d = new Date(Date.UTC(year, month - 1 + offset, 1));
    const n = new Date(Date.UTC(year, month + offset, 1));
    return {
      key: d.toISOString().slice(0, 7),
      label: MONTHS[d.getUTCMonth()],
      start: zonedToUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, tz),
      end: zonedToUtc(n.getUTCFullYear(), n.getUTCMonth() + 1, 1, 0, 0, tz),
    };
  });
}

/** Counts tasks whose *current* completed_at falls inside each bucket. */
export function countCompletions(
  buckets: Omit<Bucket, 'count' | 'change'>[],
  tasks: Pick<Task, 'completed_at'>[],
): Bucket[] {
  const counts = buckets.map(() => 0);
  for (const t of tasks) {
    if (!t.completed_at) continue;
    const ms = new Date(t.completed_at).getTime();
    const idx = buckets.findIndex((b) => ms >= b.start.getTime() && ms < b.end.getTime());
    if (idx >= 0) counts[idx] += 1;
  }
  return buckets.map((b, i) => {
    const prev = i > 0 ? counts[i - 1] : null;
    const change =
      prev === null || prev === 0 ? null : Math.round(((counts[i] - prev) / prev) * 100);
    return { ...b, count: counts[i], change };
  });
}

/** "Best result" = the highest number of completions in a single bucket of the range. */
export function bestBucket(buckets: Bucket[]): Bucket | null {
  let best: Bucket | null = null;
  for (const b of buckets) if (b.count > 0 && (!best || b.count > best.count)) best = b;
  return best;
}

export function entryDurationMs(
  e: Pick<TimeEntry, 'started_at' | 'ended_at'>,
  now = new Date(),
): number {
  const start = new Date(e.started_at).getTime();
  const end = e.ended_at ? new Date(e.ended_at).getTime() : now.getTime();
  return Math.max(0, end - start);
}

/**
 * Average time spent = total duration of *completed* time entries in the period divided by
 * the number of distinct (person, local day) pairs that have tracked time. In words: on a day
 * someone tracks time, how long do they track on average. Running timers are excluded.
 */
export function averageTimePerTrackedDay(
  entries: Pick<TimeEntry, 'started_at' | 'ended_at' | 'user_id'>[],
  tz: string,
): { averageMs: number; totalMs: number; trackedDays: number } {
  let total = 0;
  const days = new Set<string>();
  for (const e of entries) {
    if (!e.ended_at) continue;
    const ms = entryDurationMs(e);
    if (ms <= 0) continue;
    total += ms;
    days.add(`${e.user_id}:${dayKey(new Date(e.started_at), tz)}`);
  }
  return {
    averageMs: days.size ? total / days.size : 0,
    totalMs: total,
    trackedDays: days.size,
  };
}

export function projectStatusCounts(projects: Pick<Project, 'status' | 'archived_at'>[]) {
  const counts: Record<ProjectStatus, number> = {
    in_progress: 0,
    under_review: 0,
    on_hold: 0,
    completed: 0,
  };
  let active = 0;
  for (const p of projects) {
    if (p.archived_at) continue;
    counts[p.status] += 1;
    active += 1;
  }
  return { counts, total: active };
}

/**
 * Project progress = completed tasks / all non-cancelled, non-archived tasks.
 * Returns null when there is nothing to measure (so the UI shows "No tasks" instead of 0%).
 */
export function projectProgress(tasks: Pick<Task, 'status' | 'archived_at'>[]): {
  percent: number | null;
  done: number;
  total: number;
} {
  const relevant = tasks.filter((t) => t.status !== 'cancelled' && !t.archived_at);
  const done = relevant.filter((t) => t.status === 'completed').length;
  return {
    percent: relevant.length ? Math.round((done / relevant.length) * 100) : null,
    done,
    total: relevant.length,
  };
}

/** Effective schedule for timeline placement; null when the task has no dates. */
export function taskSpan(
  t: Pick<Task, 'start_at' | 'due_at' | 'estimated_minutes'>,
): { start: Date; end: Date } | null {
  const hour = 3600_000;
  if (t.start_at && t.due_at) return { start: new Date(t.start_at), end: new Date(t.due_at) };
  if (t.start_at) {
    const s = new Date(t.start_at);
    return {
      start: s,
      end: new Date(s.getTime() + (t.estimated_minutes ? t.estimated_minutes * 60000 : hour)),
    };
  }
  if (t.due_at) {
    const e = new Date(t.due_at);
    return {
      start: new Date(e.getTime() - (t.estimated_minutes ? t.estimated_minutes * 60000 : hour)),
      end: e,
    };
  }
  return null;
}

export function overlaps(span: { start: Date; end: Date }, range: { start: Date; end: Date }) {
  return span.start < range.end && span.end > range.start;
}

export function weekDays(key: DayKey): DayKey[] {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

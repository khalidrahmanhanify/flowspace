import { describe, expect, it } from 'vitest';
import {
  averageTimePerTrackedDay,
  bestBucket,
  completionBuckets,
  countCompletions,
  projectProgress,
  projectStatusCounts,
  taskSpan,
} from '../analytics';

describe('completion analytics', () => {
  const now = new Date('2026-05-20T10:00:00Z');

  it('yearly buckets run January..current month', () => {
    const b = completionBuckets('yearly', now, 'UTC');
    expect(b.map((x) => x.label)).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May']);
    expect(b[0].start.toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('monthly buckets cover the last six months in the viewer timezone', () => {
    const b = completionBuckets('monthly', now, 'Asia/Kabul');
    expect(b).toHaveLength(6);
    // Kabul is UTC+4:30, so local midnight on 1 Dec is 19:30 UTC the day before.
    expect(b[0].start.toISOString()).toBe('2025-11-30T19:30:00.000Z');
  });

  it('weekly buckets are 8 Monday-based weeks', () => {
    const b = completionBuckets('weekly', now, 'UTC');
    expect(b).toHaveLength(8);
    expect(b[7].start.toISOString()).toBe('2026-05-18T00:00:00.000Z'); // Monday
  });

  it('counts completions per bucket and computes change vs previous', () => {
    const shape = completionBuckets('yearly', now, 'UTC');
    const tasks = [
      { completed_at: '2026-01-10T00:00:00Z' },
      { completed_at: '2026-02-02T00:00:00Z' },
      { completed_at: '2026-02-03T00:00:00Z' },
      { completed_at: null },
      { completed_at: '2025-12-31T23:59:59Z' }, // outside range
    ];
    const res = countCompletions(shape, tasks);
    expect(res.map((b) => b.count)).toEqual([1, 2, 0, 0, 0]);
    expect(res[1].change).toBe(100);
    expect(res[2].change).toBe(-100);
    expect(res[3].change).toBeNull(); // previous was zero → undefined growth
    expect(bestBucket(res)?.label).toBe('Feb');
  });

  it('has no best result when nothing was completed', () => {
    const res = countCompletions(completionBuckets('monthly', now, 'UTC'), []);
    expect(bestBucket(res)).toBeNull();
  });
});

describe('average time per tracked day', () => {
  it('divides total finished time by distinct person-days', () => {
    const entries = [
      { user_id: 'a', started_at: '2026-05-01T09:00:00Z', ended_at: '2026-05-01T11:00:00Z' },
      { user_id: 'a', started_at: '2026-05-01T13:00:00Z', ended_at: '2026-05-01T14:00:00Z' },
      { user_id: 'b', started_at: '2026-05-01T09:00:00Z', ended_at: '2026-05-01T10:00:00Z' },
      { user_id: 'a', started_at: '2026-05-02T09:00:00Z', ended_at: null }, // running: ignored
    ];
    const r = averageTimePerTrackedDay(entries, 'UTC');
    expect(r.trackedDays).toBe(2);
    expect(r.totalMs).toBe(4 * 3600_000);
    expect(r.averageMs).toBe(2 * 3600_000);
  });

  it('returns zeros for no data', () => {
    expect(averageTimePerTrackedDay([], 'UTC')).toEqual({
      averageMs: 0,
      totalMs: 0,
      trackedDays: 0,
    });
  });
});

describe('projects', () => {
  it('counts active projects by status, excluding archived', () => {
    const r = projectStatusCounts([
      { status: 'in_progress', archived_at: null },
      { status: 'in_progress', archived_at: null },
      { status: 'completed', archived_at: null },
      { status: 'under_review', archived_at: '2026-01-01' },
    ]);
    expect(r.counts).toEqual({ in_progress: 2, under_review: 0, on_hold: 0, completed: 1 });
    expect(r.total).toBe(3);
  });

  it('progress = completed / non-cancelled tasks, null when empty', () => {
    expect(projectProgress([]).percent).toBeNull();
    const p = projectProgress([
      { status: 'completed', archived_at: null },
      { status: 'todo', archived_at: null },
      { status: 'cancelled', archived_at: null },
    ]);
    expect(p).toEqual({ percent: 50, done: 1, total: 2 });
  });
});

describe('task spans', () => {
  it('uses start/due, estimate, or a one-hour default', () => {
    expect(taskSpan({ start_at: null, due_at: null, estimated_minutes: null })).toBeNull();
    const s = taskSpan({ start_at: '2026-05-01T09:00:00Z', due_at: null, estimated_minutes: 30 })!;
    expect(s.end.toISOString()).toBe('2026-05-01T09:30:00.000Z');
    const d = taskSpan({
      start_at: null,
      due_at: '2026-05-01T12:00:00Z',
      estimated_minutes: null,
    })!;
    expect(d.start.toISOString()).toBe('2026-05-01T11:00:00.000Z');
  });
});

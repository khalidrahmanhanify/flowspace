import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayKey,
  dayRange,
  formatDuration,
  fromLocalInput,
  startOfWeek,
  toLocalInput,
  zonedToUtc,
} from '../dates';

describe('timezone helpers', () => {
  it('converts wall time in a zone to UTC (incl. DST)', () => {
    expect(zonedToUtc(2026, 1, 15, 9, 0, 'America/New_York').toISOString()).toBe(
      '2026-01-15T14:00:00.000Z',
    );
    expect(zonedToUtc(2026, 7, 15, 9, 0, 'America/New_York').toISOString()).toBe(
      '2026-07-15T13:00:00.000Z',
    );
    expect(zonedToUtc(2026, 7, 15, 9, 0, 'Asia/Kabul').toISOString()).toBe(
      '2026-07-15T04:30:00.000Z',
    );
  });

  it('round-trips datetime-local values', () => {
    const iso = fromLocalInput('2026-03-10T16:30', 'Europe/London')!;
    expect(iso).toBe('2026-03-10T16:30:00.000Z');
    expect(toLocalInput(iso, 'Europe/London')).toBe('2026-03-10T16:30');
    expect(fromLocalInput('', 'UTC')).toBeNull();
  });

  it('computes local day keys and ranges', () => {
    const d = new Date('2026-05-01T22:00:00Z');
    expect(dayKey(d, 'UTC')).toBe('2026-05-01');
    expect(dayKey(d, 'Asia/Tokyo')).toBe('2026-05-02');
    const r = dayRange('2026-05-02', 'Asia/Tokyo');
    expect(r.start.toISOString()).toBe('2026-05-01T15:00:00.000Z');
    expect(r.end.toISOString()).toBe('2026-05-02T15:00:00.000Z');
  });

  it('does calendar arithmetic', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(startOfWeek('2026-05-24')).toBe('2026-05-18'); // Sunday -> previous Monday
    expect(startOfWeek('2026-05-18')).toBe('2026-05-18');
  });

  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(43 * 60000)).toBe('43m');
    expect(formatDuration((7 * 60 + 43) * 60000)).toBe('7h 43m');
    expect(formatDuration(2 * 3600_000)).toBe('2h');
  });
});

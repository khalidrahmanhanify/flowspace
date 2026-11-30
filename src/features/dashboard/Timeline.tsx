import { useState } from 'react';
import { Popover as P } from 'radix-ui';
import { cn } from '@/lib/utils';
import { addDays, dayRange, fmt, parseDayKey, startOfWeek, type DayKey } from '@/lib/dates';
import { overlaps, taskSpan, weekDays } from '@/lib/analytics';
import type { Task } from '@/lib/supabase/types';
import { TASK_STATUS_LABEL } from '@/features/tasks/api';
import { STATUS_STYLE } from '@/features/tasks/TaskBits';

export type TimelineTick = { key: string; label: string; pos: number; current?: boolean };
export type TimelineItem = { task: Task; start: number; end: number };

export type TimelineView = 'day' | 'week';

/** Builds tick marks and bar positions for a day (hourly) or week (daily) timeline. */
export function buildTimeline({
  tasks,
  view,
  day,
  today,
  now,
  timezone,
}: {
  tasks: Task[];
  view: TimelineView;
  day: DayKey;
  today: DayKey;
  now: number;
  timezone: string;
}) {
  const HOUR = 3600_000;
  const range =
    view === 'day'
      ? dayRange(day, timezone)
      : {
          start: dayRange(startOfWeek(day), timezone).start,
          end: dayRange(addDays(startOfWeek(day), 7), timezone).start,
        };
  const startMs = range.start.getTime();
  const spans: { task: Task; span: { start: Date; end: Date } }[] = [];
  for (const t of tasks) {
    const span = taskSpan(t);
    if (span && overlaps(span, range)) spans.push({ task: t, span });
  }
  spans.sort((a, b) => a.span.start.getTime() - b.span.start.getTime());
  const scheduled = spans.map((s) => s.task);

  if (view === 'day') {
    const totalH = (range.end.getTime() - startMs) / HOUR;
    const hourOf = (d: Date) => Math.min(totalH, Math.max(0, (d.getTime() - startMs) / HOUR));
    let h0 = 9;
    let h1 = 17;
    for (const s of spans) {
      h0 = Math.min(h0, Math.floor(hourOf(s.span.start)));
      h1 = Math.max(h1, Math.ceil(hourOf(s.span.end)));
    }
    h1 = Math.max(h1, h0 + 1);
    const width = h1 - h0;
    const isToday = day === today;
    const nowH = (now - startMs) / HOUR;
    const ticks: TimelineTick[] = Array.from({ length: width + 1 }, (_, i) => {
      const h = h0 + i;
      return {
        key: String(h),
        label: h >= 24 ? '24:00' : fmt.time(new Date(startMs + h * HOUR), timezone),
        pos: i / width,
        current: isToday && Math.floor(nowH) === h,
      };
    });
    const items: TimelineItem[] = spans.map(({ task, span }) => ({
      task,
      start: (hourOf(span.start) - h0) / width,
      end: (hourOf(span.end) - h0) / width,
    }));
    const nowPos = isToday && nowH >= h0 && nowH <= h1 ? (nowH - h0) / width : null;
    return { ticks, items, nowPos, minWidth: Math.max(440, width * 50), scheduled };
  }

  const total = range.end.getTime() - startMs;
  const pos = (d: Date) => Math.min(1, Math.max(0, (d.getTime() - startMs) / total));
  const ticks: TimelineTick[] = weekDays(day).map((d, i) => ({
    key: d,
    label: `${fmt.weekdayShort(d)} ${parseDayKey(d).day}`,
    pos: (i + 0.5) / 7,
    current: d === today,
  }));
  const items: TimelineItem[] = spans.map(({ task, span }) => ({
    task,
    start: pos(span.start),
    end: pos(span.end),
  }));
  const inWeek = now >= startMs && now < range.end.getTime();
  return { ticks, items, nowPos: inWeek ? pos(new Date(now)) : null, minWidth: 640, scheduled };
}

const LABEL_H = 56;
const ROW_H = 78;
const BAR_H = 52;

/**
 * Horizontal schedule: ticks across the top, one row per task, bars positioned by their
 * saved start/end (as 0..1 fractions of the visible range). Scrolls inside its own box.
 */
export function Timeline({
  ticks,
  items,
  nowPos,
  minWidth,
  timezone,
  canDelete,
  onOpen,
  onDelete,
  footer,
  emptyHint,
}: {
  ticks: TimelineTick[];
  items: TimelineItem[];
  nowPos: number | null;
  minWidth: number;
  timezone: string;
  canDelete: (t: Task) => boolean;
  onOpen: (t: Task) => void;
  onDelete: (t: Task) => void;
  footer?: React.ReactNode;
  emptyHint?: React.ReactNode;
}) {
  const rows = Math.max(4, items.length);
  const height = LABEL_H + rows * ROW_H + 8;
  const pct = (p: number) => `calc(2rem + (100% - 4rem) * ${p})`;

  return (
    <div className="flex h-full flex-col rounded-[28px] border border-line bg-surface">
      <div
        className="scrollbar-thin flex-1 overflow-x-auto overscroll-x-contain"
        tabIndex={0}
        role="region"
        aria-label="Task timeline"
      >
        <div className="relative h-full" style={{ minWidth, minHeight: height }}>
          {/* ticks + grid lines */}
          {ticks.map((t) => (
            <div
              key={t.key}
              className="absolute top-0 bottom-0"
              style={{ left: pct(t.pos) }}
              aria-hidden
            >
              <span
                className={cn(
                  'absolute top-4 -translate-x-1/2 rounded-full px-2.5 py-1 text-sm whitespace-nowrap tabular',
                  t.current ? 'bg-ink text-white' : 'text-text',
                )}
              >
                {t.label}
              </span>
              <span className="absolute top-[56px] bottom-3 border-l border-dashed border-line" />
            </div>
          ))}

          {nowPos !== null && (
            <div
              className="pointer-events-none absolute bottom-3 z-10"
              style={{ left: pct(nowPos), top: LABEL_H - 6 }}
              aria-hidden
            >
              <span className="absolute -top-0.5 -left-[4px] h-2 w-2 rounded-full bg-ink" />
              <span className="absolute top-0 bottom-0 border-l-[1.5px] border-dashed border-ink" />
            </div>
          )}

          {items.length === 0 && emptyHint && (
            <div className="absolute inset-x-8 top-[110px] flex justify-center">{emptyHint}</div>
          )}

          <ul>
            {items.map((it, i) => (
              <li
                key={it.task.id}
                className="absolute"
                style={{
                  top: LABEL_H + 16 + i * ROW_H,
                  left: pct(it.start),
                  width: `calc((100% - 4rem) * ${Math.max(0, it.end - it.start)})`,
                  minWidth: 150,
                }}
              >
                <TimelineBar
                  task={it.task}
                  timezone={timezone}
                  canDelete={canDelete(it.task)}
                  onOpen={onOpen}
                  onDelete={onDelete}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
      {footer && <div className="px-5 pb-5">{footer}</div>}
    </div>
  );
}

function TimelineBar({
  task,
  timezone,
  canDelete,
  onOpen,
  onDelete,
}: {
  task: Task;
  timezone: string;
  canDelete: boolean;
  onOpen: (t: Task) => void;
  onDelete: (t: Task) => void;
}) {
  const [open, setOpen] = useState(false);
  const style = STATUS_STYLE[task.status];
  const chip =
    task.status === 'cancelled'
      ? { text: 'Canceled', cls: 'bg-coral text-white' }
      : task.status === 'completed'
        ? { text: '100%', cls: 'bg-white text-ink' }
        : task.status === 'todo' && task.progress === 0
          ? { text: 'To do', cls: 'bg-white text-ink' }
          : {
              text: `${task.progress}%`,
              cls: task.status === 'todo' ? 'bg-white text-ink' : 'bg-ink text-white',
            };
  const when = `${fmt.time(task.start_at ?? task.due_at, timezone)}${task.due_at && task.start_at ? `–${fmt.time(task.due_at, timezone)}` : ''}`;

  return (
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger asChild>
        <button
          className={cn(
            'flex w-full items-center gap-2.5 overflow-hidden rounded-[16px] p-[6px] pr-3 text-left text-[15px] transition-[filter] hover:brightness-[0.97]',
            style.bar,
            task.status === 'completed' && 'ring-1 ring-ink',
          )}
          style={{ height: BAR_H }}
          aria-label={`${task.title}. ${TASK_STATUS_LABEL[task.status]}${task.status !== 'cancelled' ? `, ${task.status === 'completed' ? 100 : task.progress}% done` : ''}. ${when}`}
        >
          <span
            className={cn(
              'grid h-full shrink-0 place-items-center rounded-[11px] px-2.5 text-[13px] tabular',
              chip.cls,
            )}
          >
            {chip.text}
          </span>
          <span className="truncate">{task.title}</span>
        </button>
      </P.Trigger>
      <P.Portal>
        <P.Content
          side="bottom"
          align="start"
          sideOffset={10}
          className="z-40 rounded-[14px] bg-ink p-1.5 shadow-pop focus:outline-none"
        >
          <P.Arrow className="fill-ink" width={14} height={8} />
          <div className="flex gap-1.5">
            <button
              className="rounded-[10px] bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-white/90"
              onClick={() => {
                setOpen(false);
                onOpen(task);
              }}
            >
              See details
            </button>
            {canDelete && (
              <button
                className="rounded-[10px] bg-coral-soft px-3 py-1.5 text-xs font-medium text-coral hover:bg-[#fdd3db]"
                onClick={() => {
                  setOpen(false);
                  onDelete(task);
                }}
              >
                Delete task
              </button>
            )}
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

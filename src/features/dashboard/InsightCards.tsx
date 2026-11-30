import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronDown, Clock, Clock3, Plus, Video, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { fmt, formatClock, formatDuration } from '@/lib/dates';
import {
  averageTimePerTrackedDay,
  bestBucket,
  completionBuckets,
  countCompletions,
  type Bucket,
  type CompletionRange,
} from '@/lib/analytics';
import { downloadFile, toCsv } from '@/lib/export/csv';
import { Button, IconButton } from '@/components/ui/button';
import { AvatarStack, Card, Skeleton } from '@/components/ui/misc';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useCompletedTasks, TASK_STATUS_LABEL, TASK_PRIORITY_LABEL } from '@/features/tasks/api';
import { useProjects } from '@/features/projects/api';
import { useActiveTimer, useTimeEntries } from '@/features/time/api';
import { nextEvent, useEvents } from '@/features/events/api';

const RANGE_LABEL: Record<CompletionRange, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

export function TaskCompletedCard() {
  const { timezone } = useAuth();
  const { workspace, memberById } = useWorkspace();
  const [range, setRange] = useState<CompletionRange>('monthly');
  const shape = useMemo(() => completionBuckets(range, new Date(), timezone), [range, timezone]);
  const since = shape[0].start;
  const completed = useCompletedTasks(workspace.id, since);
  const projects = useProjects(workspace.id);
  const buckets = useMemo(
    () => countCompletions(shape, completed.data ?? []),
    [shape, completed.data],
  );
  const best = bestBucket(buckets);
  const max = Math.max(1, ...buckets.map((b) => b.count));

  const exportCsv = () => {
    const rows = (completed.data ?? []).filter(
      (t) => t.completed_at && new Date(t.completed_at) < shape[shape.length - 1].end,
    );
    const projectName = new Map((projects.data ?? []).map((p) => [p.id, p.name]));
    const csv = toCsv(rows, [
      { header: 'Task', value: (t) => t.title },
      {
        header: 'Project',
        value: (t) => (t.project_id ? (projectName.get(t.project_id) ?? '') : ''),
      },
      {
        header: 'Assignee',
        value: (t) =>
          t.assignee_id ? (memberById.get(t.assignee_id)?.profile?.display_name ?? '') : '',
      },
      { header: 'Priority', value: (t) => TASK_PRIORITY_LABEL[t.priority] },
      { header: 'Status', value: (t) => TASK_STATUS_LABEL[t.status] },
      {
        header: `Completed at (${timezone})`,
        value: (t) => fmt.dateTime(t.completed_at, timezone),
      },
      { header: `Created at (${timezone})`, value: (t) => fmt.dateTime(t.created_at, timezone) },
    ]);
    const from = shape[0].key;
    const to = shape[shape.length - 1].key;
    downloadFile(`flowspace-${workspace.slug}-completed-tasks-${from}-to-${to}.csv`, csv);
    toast.success(`Exported ${rows.length} completed task${rows.length === 1 ? '' : 's'}`);
  };

  return (
    <Card className="p-5" aria-labelledby="completed-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="completed-title" className="text-[19px] font-normal tracking-tight">
          Task Completed
        </h2>
        <label className="relative">
          <span className="sr-only">Reporting period</span>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as CompletionRange)}
            className="h-10 appearance-none rounded-full bg-muted-2 pr-9 pl-4 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            {(Object.keys(RANGE_LABEL) as CompletionRange[]).map((r) => (
              <option key={r} value={r}>
                {RANGE_LABEL[r]}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2"
            aria-hidden
          />
        </label>
      </div>
      <p
        className="mt-3 flex items-center gap-2 text-[15px] text-subtle"
        title="Highest number of tasks completed in a single period of the selected range"
      >
        <span className="rounded-full bg-ink px-3 py-0.5 text-sm text-white tabular">
          {best?.count ?? 0}
        </span>
        {best ? `Best result · ${best.label}` : 'Best result'}
      </p>

      <div className="mt-1 h-[150px]">
        {completed.isLoading ? (
          <Skeleton className="h-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={buckets}
              margin={{ top: 22, right: 0, left: 0, bottom: 0 }}
              barCategoryGap="20%"
            >
              <defs>
                <pattern
                  id="fs-hatch"
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="8" height="8" fill="#F3F4F3" />
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#DCDFDD" strokeWidth="3" />
                </pattern>
              </defs>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#8D9391', fontSize: 14 }}
                dy={6}
                interval={0}
              />
              <YAxis hide domain={[0, max * 1.12]} />
              <Tooltip cursor={false} content={<ChartTip />} />
              <Bar
                dataKey="count"
                minPointSize={14}
                isAnimationActive={false}
                shape={<HatchBar bestKey={best?.key} />}
              >
                <LabelList dataKey="change" content={<ChangePill />} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      <table className="sr-only">
        <caption>Tasks completed per period ({RANGE_LABEL[range].toLowerCase()})</caption>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.label}</th>
              <td>{b.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!completed.isLoading && (completed.data?.length ?? 0) === 0 && (
        <p className="mt-2 text-center text-sm text-subtle">
          No tasks completed in this period yet.
        </p>
      )}

      <Button
        size="lg"
        className="mt-4 h-12 w-full text-[15px]"
        onClick={exportCsv}
        disabled={completed.isLoading}
        aria-describedby="completed-export-desc"
        title="CSV of tasks completed in the selected period"
      >
        Download report
      </Button>
      <p id="completed-export-desc" className="sr-only">
        Downloads a CSV of the tasks completed in the selected period.
      </p>
    </Card>
  );
}

type ShapeProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: Bucket;
  bestKey?: string;
};

function HatchBar({ x = 0, y = 0, width = 0, height = 0, payload, bestKey }: ShapeProps) {
  const best = payload?.key === bestKey;
  const r = Math.min(14, width / 2);
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={r}
      ry={r}
      fill={best ? '#0B1512' : 'url(#fs-hatch)'}
    />
  );
}

type LabelProps = {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  value?: unknown;
};

function ChangePill({ x = 0, y = 0, width = 0, height = 0, value }: LabelProps) {
  if (value === null || value === undefined) return null;
  const v = Number(value);
  const text = `${v > 0 ? '+' : ''}${v}%`;
  const w = Math.max(40, text.length * 8 + 14);
  const cx = Number(x) + Number(width) / 2;
  const inside = Number(height) > 52;
  const top = inside ? Number(y) + 14 : Number(y) - 26;
  return (
    <g>
      <rect
        x={cx - w / 2}
        y={top}
        width={w}
        height={22}
        rx={11}
        fill={v < 0 ? '#F63D5B' : '#D9F83F'}
      />
      <text
        x={cx}
        y={top + 15}
        textAnchor="middle"
        fontSize={12}
        fontWeight={500}
        fill={v < 0 ? '#fff' : '#0B1512'}
      >
        {text}
      </text>
    </g>
  );
}

function ChartTip({ active, payload }: { active?: boolean; payload?: { payload: Bucket }[] }) {
  if (!active || !payload?.length) return null;
  const b = payload[0].payload;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-pop">
      <p className="font-medium">{b.label}</p>
      <p>
        {b.count} completed
        {b.change !== null ? ` · ${b.change > 0 ? '+' : ''}${b.change}% vs previous` : ''}
      </p>
    </div>
  );
}

export function AverageTimeCard({ onOpen }: { onOpen: () => void }) {
  const { timezone, user } = useAuth();
  const { workspace } = useWorkspace();
  const since = useMemo(() => new Date(Date.now() - 30 * 86400_000), []);
  const entries = useTimeEntries(workspace.id, since);
  const active = useActiveTimer(workspace.id, user?.id);
  const stats = useMemo(
    () => averageTimePerTrackedDay(entries.data ?? [], timezone),
    [entries.data, timezone],
  );
  const [now, setNow] = useState(Date.now());
  const running = active.data && active.data.workspace_id === workspace.id ? active.data : null;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  return (
    <section
      aria-labelledby="avg-time-label"
      className="flex min-h-[100px] items-center justify-between gap-4 rounded-[var(--radius-card)] bg-lavender px-6 py-4 text-ink"
    >
      <div className="min-w-0">
        {entries.isLoading ? (
          <Skeleton className="h-12 w-40 bg-white/30" />
        ) : stats.trackedDays === 0 ? (
          <p className="text-[26px] leading-tight font-normal">No time yet</p>
        ) : (
          <p className="text-[36px] leading-none font-normal tracking-tight tabular">
            {formatDuration(stats.averageMs)}
          </p>
        )}
        <h2 id="avg-time-label" className="mt-1.5 text-[15px]">
          Average time spent
        </h2>
        <p className="mt-0.5 text-xs text-ink/65">
          {running ? (
            <>
              Timer running ·{' '}
              <span className="tabular">
                {formatClock(now - new Date(running.started_at).getTime())}
              </span>
            </>
          ) : stats.trackedDays === 0 ? (
            'Track time on a task to see this'
          ) : (
            'Per tracked day · last 30 days'
          )}
        </p>
      </div>
      <IconButton
        label={stats.trackedDays === 0 ? 'Start tracking time' : 'Open time tracking'}
        variant="primary"
        className="h-14 w-14 shrink-0"
        onClick={onOpen}
      >
        <Clock3 className="h-6 w-6 text-white" strokeWidth={1.7} aria-hidden />
      </IconButton>
    </section>
  );
}

export function UpcomingEventCard({ onCreate }: { onCreate: () => void }) {
  const { timezone } = useAuth();
  const { workspace, memberById, can, base } = useWorkspace();
  const events = useEvents(workspace.id);
  const projects = useProjects(workspace.id);
  const ev = nextEvent(events.data);
  const project = ev?.project_id ? projects.data?.find((p) => p.id === ev.project_id) : null;
  const creator = ev?.created_by ? memberById.get(ev.created_by)?.profile : null;
  const live = ev && new Date(ev.start_at) <= new Date();

  return (
    <section
      aria-labelledby="event-title"
      className="dark-surface flex min-h-[214px] flex-col rounded-[var(--radius-card)] bg-ink p-5 text-white"
    >
      <h2 id="event-title" className="text-[30px] leading-[1.08] font-normal tracking-tight">
        Upcoming
        <br />
        Event
      </h2>
      {events.isLoading ? (
        <Skeleton className="mt-6 h-20 bg-white/10" />
      ) : ev ? (
        <>
          <p className="mt-3 truncate text-[15px] text-white/80">{ev.title}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span
              className={cn(
                'max-w-[60%] truncate rounded-full px-4 py-1.5 text-[15px]',
                project ? 'bg-lime text-ink' : 'bg-white/10 text-white',
              )}
            >
              {project?.name ?? 'General'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[15px]">
              <Clock className="h-5 w-5" aria-hidden />
              <span className="tabular">
                {fmt.time(ev.start_at, timezone)} - {fmt.time(ev.end_at, timezone)}
              </span>
            </span>
          </div>
          <p className="mt-2 text-sm text-white/55">
            {live ? 'Happening now · ' : ''}
            {fmt.date(ev.start_at, timezone)}
          </p>
          <div className="mt-auto flex items-center gap-3 pt-5">
            {creator && <AvatarStack profiles={[creator]} size={36} ringClass="ring-ink" />}
            {ev.meeting_url ? (
              <a
                href={ev.meeting_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[15px] hover:underline"
              >
                <Video className="h-4 w-4" aria-hidden /> Join meeting
              </a>
            ) : (
              <Link to={`${base}/events`} className="text-[15px] hover:underline">
                View schedule
              </Link>
            )}
            {can.write && (
              <IconButton
                label="Schedule a new event"
                variant="light"
                className="ml-auto h-[52px] w-[52px]"
                onClick={onCreate}
              >
                <Plus className="h-6 w-6" aria-hidden />
              </IconButton>
            )}
          </div>
        </>
      ) : (
        <div className="mt-auto flex items-end justify-between gap-4 pt-6">
          <div>
            <p className="flex items-center gap-2 text-white/85">
              <CalendarDays className="h-4 w-4" aria-hidden /> Nothing scheduled
            </p>
            <p className="mt-1 text-sm text-white/50">
              {can.write
                ? 'Add a meeting or milestone for the team.'
                : 'Events your team schedules will show here.'}
            </p>
          </div>
          {can.write && (
            <IconButton
              label="Schedule an event"
              variant="light"
              className="h-[52px] w-[52px]"
              onClick={onCreate}
            >
              <Plus className="h-6 w-6" aria-hidden />
            </IconButton>
          )}
        </div>
      )}
    </section>
  );
}

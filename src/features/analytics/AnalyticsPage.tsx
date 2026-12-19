import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { Select } from '@/components/ui/form';
import { toast } from 'sonner';
import { pluralize } from '@/lib/utils';
import { fmt, formatDuration } from '@/lib/dates';
import {
  averageTimePerTrackedDay,
  completionBuckets,
  countCompletions,
  entryDurationMs,
  projectStatusCounts,
  type CompletionRange,
} from '@/lib/analytics';
import { downloadFile, toCsv } from '@/lib/export/csv';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useCompletedTasks, useTasks } from '@/features/tasks/api';
import { useTimeEntries } from '@/features/time/api';
import { PROJECT_STATUS_LABEL, useProjects } from '@/features/projects/api';

export default function AnalyticsPage() {
  const { timezone } = useAuth();
  const { workspace, members, memberById } = useWorkspace();
  const [range, setRange] = useState<CompletionRange>('monthly');
  const shape = useMemo(() => completionBuckets(range, new Date(), timezone), [range, timezone]);
  const completed = useCompletedTasks(workspace.id, shape[0].start);
  const buckets = useMemo(
    () => countCompletions(shape, completed.data ?? []),
    [shape, completed.data],
  );
  const since30 = useMemo(() => new Date(Date.now() - 30 * 86400_000), []);
  const time = useTimeEntries(workspace.id, since30);
  const tasks = useTasks(workspace.id);
  const projects = useProjects(workspace.id);
  const timeStats = averageTimePerTrackedDay(time.data ?? [], timezone);
  const status = projectStatusCounts(projects.data ?? []);

  const perMember = useMemo(() => {
    const totals = new Map<string, number>();
    for (const e of time.data ?? [])
      if (e.ended_at) totals.set(e.user_id, (totals.get(e.user_id) ?? 0) + entryDurationMs(e));
    return members
      .map((m) => ({
        name: m.profile?.display_name ?? 'Member',
        hours: +((totals.get(m.user_id) ?? 0) / 3600_000).toFixed(1),
      }))
      .filter((r) => r.hours > 0)
      .sort((a, b) => b.hours - a.hours);
  }, [time.data, members]);

  const openTasks = (tasks.data ?? []).filter(
    (t) => t.status !== 'completed' && t.status !== 'cancelled',
  );
  const overdue = openTasks.filter((t) => t.due_at && new Date(t.due_at) < new Date()).length;

  const exportTime = () => {
    const titles = new Map((tasks.data ?? []).map((t) => [t.id, t.title]));
    const rows = (time.data ?? []).filter((e) => e.ended_at);
    const csv = toCsv(rows, [
      {
        header: 'Person',
        value: (e) => memberById.get(e.user_id)?.profile?.display_name ?? 'Former member',
      },
      { header: 'Task', value: (e) => titles.get(e.task_id) ?? '' },
      { header: `Started (${timezone})`, value: (e) => fmt.dateTime(e.started_at, timezone) },
      { header: `Ended (${timezone})`, value: (e) => fmt.dateTime(e.ended_at, timezone) },
      { header: 'Minutes', value: (e) => Math.round(entryDurationMs(e) / 60000) },
      { header: 'Note', value: (e) => e.note ?? '' },
    ]);
    downloadFile(`flowspace-${workspace.slug}-time-entries-last-30-days.csv`, csv);
    toast.success(`Exported ${pluralize(rows.length, 'time entry', 'time entries')}`);
  };

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Every number here is computed from this workspace’s records. Definitions are listed under each chart."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Open tasks"
          value={String(openTasks.length)}
          hint="Not completed or cancelled"
        />
        <Stat label="Overdue" value={String(overdue)} hint="Open tasks past their due time" />
        <Stat
          label="Avg. time per tracked day"
          value={timeStats.trackedDays ? formatDuration(timeStats.averageMs) : '—'}
          hint="Last 30 days, per person-day"
        />
        <Stat label="Active projects" value={String(status.total)} hint="Excludes archived" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-medium">Tasks completed</h2>
            <Select
              variant="pill"
              aria-label="Period"
              value={range}
              onChange={(e) => setRange(e.target.value as CompletionRange)}
            >
              <option value="weekly">Last 8 weeks</option>
              <option value="monthly">Last 6 months</option>
              <option value="yearly">This year</option>
            </Select>
          </div>
          <div className="mt-4 h-64">
            {completed.isLoading ? (
              <Skeleton className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={buckets}>
                  <CartesianGrid vertical={false} stroke="#E4E6E5" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#8D9391', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={28}
                    tick={{ fill: '#8D9391', fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F2F1' }}
                    contentStyle={{ borderRadius: 12, border: 'none' }}
                  />
                  <Bar dataKey="count" name="Completed" fill="#0B1512" radius={[10, 10, 10, 10]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="mt-2 text-xs text-subtle">
            Counts tasks whose current completion time falls in each period. Reopened tasks drop out
            until completed again.
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-medium">Hours tracked by person</h2>
            <Button
              size="sm"
              variant="secondary"
              onClick={exportTime}
              disabled={!time.data?.length}
            >
              <Download className="h-4 w-4" aria-hidden /> CSV
            </Button>
          </div>
          <div className="mt-4 h-64">
            {time.isLoading ? (
              <Skeleton className="h-full" />
            ) : perMember.length === 0 ? (
              <p className="grid h-full place-items-center text-sm text-subtle">
                No time tracked in the last 30 days.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perMember} layout="vertical" margin={{ left: 10 }}>
                  <XAxis
                    type="number"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#8D9391', fontSize: 12 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#101815', fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F2F1' }}
                    contentStyle={{ borderRadius: 12, border: 'none' }}
                    formatter={(v) => [`${v} h`, 'Tracked']}
                  />
                  <Bar dataKey="hours" fill="#A184F2" radius={[0, 10, 10, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="mt-2 text-xs text-subtle">
            Sum of finished time entries in the last 30 days. CSV includes every entry.
          </p>
        </Card>

        <Card className="p-6 xl:col-span-2">
          <h2 className="text-lg font-medium">Projects by status</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-4">
            {(Object.keys(status.counts) as (keyof typeof status.counts)[]).map((s) => (
              <li key={s} className="rounded-2xl bg-muted-2 p-4">
                <p className="text-3xl tracking-tight tabular">{status.counts[s]}</p>
                <p className="text-sm text-subtle">{PROJECT_STATUS_LABEL[s]}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-subtle">{label}</p>
      <p className="mt-1 text-4xl tracking-tight tabular">{value}</p>
      <p className="mt-1 text-xs text-subtle">{hint}</p>
    </Card>
  );
}

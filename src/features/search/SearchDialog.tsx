import { useDeferredValue, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { CheckSquare, FolderKanban, Search, UserRound } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/form';
import { Avatar, EmptyState } from '@/components/ui/misc';
import { useWorkspace, ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';
import { useProjects } from '@/features/projects/api';
import { useTasks, TASK_STATUS_LABEL } from '@/features/tasks/api';

/**
 * Searches only the current workspace. Data comes from the same RLS-protected queries the
 * rest of the UI uses, so nothing outside the user's membership can ever be matched.
 */
export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { workspace, members, base } = useWorkspace();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim().toLowerCase());
  const projects = useProjects(open ? workspace.id : undefined);
  const tasks = useTasks(open ? workspace.id : undefined);

  const results = useMemo(() => {
    if (!query) return null;
    const match = (s: string | null | undefined) => (s ?? '').toLowerCase().includes(query);
    return {
      projects: (projects.data ?? [])
        .filter((p) => match(p.name) || match(p.description))
        .slice(0, 6),
      tasks: (tasks.data ?? []).filter((t) => match(t.title) || match(t.description)).slice(0, 8),
      members: members.filter((m) => match(m.profile?.display_name)).slice(0, 6),
    };
  }, [query, projects.data, tasks.data, members]);

  const go = (path: string) => {
    onOpenChange(false);
    setQ('');
    navigate(path);
  };
  const total = results
    ? results.projects.length + results.tasks.length + results.members.length
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={`Search ${workspace.name}`} size="lg">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-subtle"
          aria-hidden
        />
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search projects, tasks and people…"
          className="pl-11"
          aria-label="Search query"
        />
      </div>
      <div className="mt-4 min-h-40" aria-live="polite">
        {!results ? (
          <p className="py-8 text-center text-sm text-subtle">Type to search this workspace.</p>
        ) : total === 0 ? (
          <EmptyState
            icon={<Search />}
            title="No matches"
            description={`Nothing in ${workspace.name} matches “${q}”.`}
          />
        ) : (
          <div className="space-y-5">
            {results.projects.length > 0 && (
              <Group title="Projects">
                {results.projects.map((p) => (
                  <Row
                    key={p.id}
                    icon={<FolderKanban />}
                    title={p.name}
                    meta={p.archived_at ? 'Archived' : undefined}
                    onClick={() => go(`${base}/projects/${p.id}`)}
                  />
                ))}
              </Group>
            )}
            {results.tasks.length > 0 && (
              <Group title="Tasks">
                {results.tasks.map((t) => (
                  <Row
                    key={t.id}
                    icon={<CheckSquare />}
                    title={t.title}
                    meta={TASK_STATUS_LABEL[t.status]}
                    onClick={() => go(`${base}/tasks?task=${t.id}`)}
                  />
                ))}
              </Group>
            )}
            {results.members.length > 0 && (
              <Group title="People">
                {results.members.map((m) => (
                  <Row
                    key={m.id}
                    icon={<Avatar profile={m.profile} size={24} />}
                    title={m.profile?.display_name ?? 'Member'}
                    meta={ROLE_LABEL[m.role]}
                    onClick={() => go(`${base}/team`)}
                  />
                ))}
              </Group>
            )}
          </div>
        )}
      </div>
      <p className="mt-4 hidden text-xs text-subtle sm:block">
        <UserRound className="mr-1 inline h-3 w-3" aria-hidden />
        Tip: press Ctrl/⌘ + K anywhere to search.
      </p>
    </Dialog>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 px-2 text-xs font-medium tracking-wide text-subtle uppercase">
        {title}
      </h3>
      <ul>{children}</ul>
    </section>
  );
}

function Row({
  icon,
  title,
  meta,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  meta?: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-muted-2"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-muted [&>svg]:h-4 [&>svg]:w-4">
          {icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {meta && <span className="text-xs text-subtle">{meta}</span>}
      </button>
    </li>
  );
}

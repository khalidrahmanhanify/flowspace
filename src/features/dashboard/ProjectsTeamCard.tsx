import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { Mail, MoreHorizontal, Plus, Users, FolderPlus, FolderKanban } from 'lucide-react';
import { pluralize } from '@/lib/utils';
import { fmt } from '@/lib/dates';
import { Button, IconButton } from '@/components/ui/button';
import { Avatar, Card, EmptyState, Skeleton } from '@/components/ui/misc';
import { Menu, MenuItem, Popover } from '@/components/ui/menu';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace, ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';
import { useMemberEmails, type Member } from '@/features/workspaces/api';
import { useProjects } from '@/features/projects/api';
import { useTasks } from '@/features/tasks/api';
import { ProjectIcon } from '@/features/projects/ProjectIcon';

const WEEK = 7 * 86400_000;

export function ProjectsTeamCard({ onCreateProject }: { onCreateProject: () => void }) {
  const { workspace, members, membersLoading, memberById, can, base } = useWorkspace();
  const navigate = useNavigate();
  const projects = useProjects(workspace.id);
  const tasks = useTasks(workspace.id);

  const active = useMemo(
    () => (projects.data ?? []).filter((p) => !p.archived_at),
    [projects.data],
  );
  const featured = active[0];
  const others = active.slice(1, 4);

  const stats = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, { dueSoon: number; assignees: string[] }>();
    for (const t of tasks.data ?? []) {
      if (!t.project_id) continue;
      const s = map.get(t.project_id) ?? { dueSoon: 0, assignees: [] };
      const open = t.status !== 'completed' && t.status !== 'cancelled';
      if (open && t.due_at) {
        const due = new Date(t.due_at).getTime();
        if (due >= now - 86400_000 && due <= now + WEEK) s.dueSoon += 1;
      }
      if (t.assignee_id && !s.assignees.includes(t.assignee_id)) s.assignees.push(t.assignee_id);
      map.set(t.project_id, s);
    }
    return map;
  }, [tasks.data]);

  return (
    <Card className="flex flex-col p-5 xl:p-6" aria-labelledby="projects-card-title">
      <div className="flex items-center justify-between">
        <h2
          id="projects-card-title"
          className="text-[28px] leading-none font-normal tracking-tight"
        >
          Project
        </h2>
        <Menu
          trigger={
            <IconButton
              label="Project actions"
              variant="secondary"
              className="h-12 w-12 bg-muted-2"
            >
              <MoreHorizontal className="h-6 w-6" aria-hidden />
            </IconButton>
          }
        >
          {can.write && (
            <MenuItem icon={<FolderPlus />} onSelect={onCreateProject}>
              New project
            </MenuItem>
          )}
          <MenuItem icon={<FolderKanban />} onSelect={() => navigate(`${base}/projects`)}>
            All projects
          </MenuItem>
        </Menu>
      </div>

      {projects.isLoading ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : featured ? (
        <Link
          to={`${base}/projects/${featured.id}`}
          className="mt-4 flex items-center gap-4 rounded-3xl px-2 py-1.5 hover:bg-muted-2"
        >
          <ProjectIcon
            icon={featured.icon}
            color={featured.color === 'lime' ? 'lavender' : featured.color}
            size={52}
            className="rounded-[16px]"
          />
          <span className="min-w-0">
            <span className="block truncate text-lg">{featured.name}</span>
            <span className="block text-sm text-subtle">
              {stats.get(featured.id)?.dueSoon
                ? `${pluralize(stats.get(featured.id)!.dueSoon, 'task')} due soon`
                : featured.due_at
                  ? `Due ${fmt.longDay(featured.due_at)}`
                  : 'No tasks due this week'}
            </span>
          </span>
        </Link>
      ) : (
        <EmptyState
          className="mt-4 py-6"
          icon={<FolderKanban />}
          title="No projects yet"
          description="Projects group related tasks and events."
        />
      )}

      {can.write && (
        <button
          onClick={onCreateProject}
          className="mt-3 flex h-[66px] w-full items-center gap-3 rounded-[22px] bg-ink px-2.5 text-left text-white transition-colors hover:bg-ink-2"
        >
          <span
            className="grid h-[50px] w-[50px] place-items-center rounded-[16px] border-2 border-dashed border-white/50"
            aria-hidden
          >
            <Plus className="h-6 w-6" />
          </span>
          <span className="flex-1 text-[17px]">Create Projects</span>
          <MoreHorizontal className="mr-2 h-6 w-6 opacity-80" aria-hidden />
        </button>
      )}

      <div className="mt-5 flex items-center justify-between">
        <h3 className="text-lg font-normal">Recent projects</h3>
        <Link to={`${base}/projects`} className="text-sm text-subtle hover:text-text">
          See all
        </Link>
      </div>
      <ul className="mt-3 space-y-1">
        {projects.isLoading ? (
          [0, 1, 2].map((i) => (
            <li key={i}>
              <Skeleton className="my-1 h-14" />
            </li>
          ))
        ) : others.length === 0 ? (
          <li className="py-3 text-sm text-subtle">
            {active.length
              ? 'Your other projects will appear here.'
              : 'Create a project to get started.'}
          </li>
        ) : (
          others.map((p) => {
            const ppl = (stats.get(p.id)?.assignees ?? [])
              .map((id) => memberById.get(id)?.profile)
              .filter(Boolean)
              .slice(0, 2);
            return (
              <li key={p.id} className="flex items-center gap-3 py-1.5">
                <ProjectIcon icon={p.icon} color={p.color} size={40} className="rounded-[13px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px]">{p.name}</p>
                  {ppl.length > 0 ? (
                    <p className="flex items-center gap-1.5 text-sm text-subtle">
                      <span className="flex">
                        {ppl.map((pr, i) => (
                          <Avatar
                            key={pr!.id}
                            profile={pr}
                            size={18}
                            className={i ? '-ml-1' : ''}
                          />
                        ))}
                      </span>
                      <span className="truncate">
                        {ppl.map((pr) => pr!.display_name.split(' ')[0]).join(' and ')}
                      </span>
                    </p>
                  ) : (
                    <p className="text-sm text-subtle">No assignees yet</p>
                  )}
                </div>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-10 rounded-full px-5 text-sm"
                >
                  <Link to={`${base}/projects/${p.id}`} aria-label={`Open ${p.name}`}>
                    Open
                  </Link>
                </Button>
              </li>
            );
          })
        )}
      </ul>

      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-[28px] leading-none font-normal tracking-tight">Team</h2>
        <Link
          to={`${base}/team`}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-muted-2 px-4 text-[15px] text-lavender hover:bg-muted"
          aria-label={`${members.length} members — open team`}
        >
          <Users className="h-5 w-5" aria-hidden /> {members.length}
        </Link>
      </div>
      <ul className="mt-3 space-y-3">
        {membersLoading
          ? [0, 1, 2].map((i) => (
              <li key={i}>
                <Skeleton className="h-14" />
              </li>
            ))
          : members.slice(0, 3).map((m) => (
              <li key={m.id} className="flex items-center gap-4">
                <Avatar profile={m.profile} size={46} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px]">{m.profile?.display_name || 'Member'}</p>
                  <p className="text-sm text-subtle">{ROLE_LABEL[m.role]}</p>
                </div>
                <MemberContact member={m} />
              </li>
            ))}
      </ul>
      {members.length > 3 && (
        <Link to={`${base}/team`} className="mt-4 text-sm text-subtle hover:text-text">
          See all {members.length} members
        </Link>
      )}
    </Card>
  );
}

function MemberContact({ member }: { member: Member }) {
  const { timezone } = useAuth();
  const { workspace, can } = useWorkspace();
  const emails = useMemberEmails(workspace.id, can.admin);
  const email = emails.data?.get(member.user_id);
  return (
    <Popover
      align="end"
      className="w-72 p-4"
      trigger={
        <IconButton
          label={`Contact ${member.profile?.display_name ?? 'member'}`}
          variant="outline"
          className="h-11 w-11 border-line"
        >
          <Mail className="h-5 w-5" aria-hidden />
        </IconButton>
      }
    >
      <div className="flex items-center gap-3">
        <Avatar profile={member.profile} size={44} />
        <div className="min-w-0">
          <p className="truncate font-medium">{member.profile?.display_name}</p>
          <p className="text-sm text-subtle">
            {ROLE_LABEL[member.role]} · joined {fmt.date(member.joined_at, timezone)}
          </p>
        </div>
      </div>
      <div className="mt-4">
        {email ? (
          <Button asChild size="sm" className="w-full">
            <a href={`mailto:${email}`}>
              <Mail className="h-4 w-4" aria-hidden /> {email}
            </a>
          </Button>
        ) : (
          <p className="text-sm text-subtle">
            {can.admin
              ? 'Loading contact…'
              : 'Email addresses are visible to workspace admins only. Mention them in a task comment instead.'}
          </p>
        )}
      </div>
    </Popover>
  );
}

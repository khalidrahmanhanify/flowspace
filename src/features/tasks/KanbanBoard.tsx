import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarClock, MoreHorizontal, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage } from '@/lib/utils';
import { fmt } from '@/lib/dates';
import type { Project, Task, TaskStatus } from '@/lib/supabase/types';
import { Avatar } from '@/components/ui/misc';
import { IconButton } from '@/components/ui/button';
import { Menu, MenuItem, MenuLabel } from '@/components/ui/menu';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { BOARD_COLUMNS, TASK_STATUS_LABEL, useUpdateTask } from './api';
import { PriorityTag, STATUS_STYLE } from './TaskBits';

/** Position between neighbours so a single row update persists the order. */
export function positionBetween(prev: number | undefined, next: number | undefined): number {
  if (prev !== undefined && next !== undefined) return (prev + next) / 2;
  if (prev !== undefined) return prev + 1;
  if (next !== undefined) return next - 1;
  return 1;
}

export function KanbanBoard({
  tasks,
  projects,
  onOpen,
  onAdd,
}: {
  tasks: Task[];
  projects: Project[];
  onOpen: (id: string) => void;
  onAdd: (status: TaskStatus) => void;
}) {
  const { workspace, can } = useWorkspace();
  const update = useUpdateTask(workspace.id);
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const columns = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>(BOARD_COLUMNS.map((s) => [s, []]));
    for (const t of tasks) map.get(t.status)?.push(t);
    for (const list of map.values())
      list.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
    return map;
  }, [tasks]);
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const move = (task: Task, status: TaskStatus, index?: number) => {
    const target = (columns.get(status) ?? []).filter((t) => t.id !== task.id);
    const i = index === undefined ? target.length : Math.max(0, Math.min(index, target.length));
    const position = positionBetween(target[i - 1]?.position, target[i]?.position);
    if (task.status === status && Math.abs(task.position - position) < 1e-9) return;
    update.mutate(
      { id: task.id, patch: { status, position } },
      {
        onError: (e) =>
          toast.error(errorMessage(e, 'Could not move the task — your change was undone.')),
      },
    );
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const task = byId.get(String(e.active.id));
    if (!task || !e.over) return;
    const overId = String(e.over.id);
    if (overId.startsWith('col:')) return move(task, overId.slice(4) as TaskStatus);
    const overTask = byId.get(overId);
    if (!overTask) return;
    const list = (columns.get(overTask.status) ?? []).filter((t) => t.id !== task.id);
    const overIndex = list.findIndex((t) => t.id === overTask.id);
    const sameCol = overTask.status === task.status;
    const original = (columns.get(task.status) ?? []).findIndex((t) => t.id === task.id);
    const originalOver = (columns.get(task.status) ?? []).findIndex((t) => t.id === overTask.id);
    // Dropping onto a card below the original slot in the same column means "after it".
    move(task, overTask.status, sameCol && originalOver > original ? overIndex + 1 : overIndex);
  };

  const title = (id: string | number) => byId.get(String(id))?.title ?? 'task';
  const where = (id: string | number | undefined) => {
    if (!id) return 'nowhere';
    const s = String(id);
    if (s.startsWith('col:')) return `the ${TASK_STATUS_LABEL[s.slice(4) as TaskStatus]} column`;
    const t = byId.get(s);
    return t ? `${t.title} in ${TASK_STATUS_LABEL[t.status]}` : 'a column';
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${title(active.id)}.`,
    onDragOver: ({ active, over }) => `${title(active.id)} is over ${where(over?.id)}.`,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${title(active.id)} on ${where(over.id)}.` : `Dropped ${title(active.id)}.`,
    onDragCancel: ({ active }) => `Cancelled moving ${title(active.id)}.`,
  };

  const active = activeId ? byId.get(activeId) : null;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'To move a task, press space or enter, use the arrow keys to move it, then press space or enter again to drop it. Press escape to cancel.',
        },
      }}
    >
      <div className="scrollbar-thin -mx-1 flex gap-4 overflow-x-auto px-1 pb-3">
        {BOARD_COLUMNS.map((status) => (
          <Column
            key={status}
            status={status}
            tasks={columns.get(status) ?? []}
            canAdd={can.write}
            onAdd={() => onAdd(status)}
          >
            {(columns.get(status) ?? []).map((t) => (
              <SortableCard
                key={t.id}
                task={t}
                project={t.project_id ? projectById.get(t.project_id) : undefined}
                disabled={!can.write}
                onOpen={onOpen}
                onMove={move}
              />
            ))}
          </Column>
        ))}
      </div>
      <DragOverlay>
        {active ? (
          <CardBody
            task={active}
            project={active.project_id ? projectById.get(active.project_id) : undefined}
            dragging
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  tasks,
  canAdd,
  onAdd,
  children,
}: {
  status: TaskStatus;
  tasks: Task[];
  canAdd: boolean;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });
  return (
    <section
      aria-labelledby={`col-${status}`}
      className={cn(
        'flex w-[290px] shrink-0 flex-col rounded-[26px] bg-surface p-3 transition-colors',
        isOver && 'bg-lime-soft',
      )}
    >
      <div className="flex items-center justify-between px-2 pt-1 pb-3">
        <h2 id={`col-${status}`} className="flex items-center gap-2 font-medium">
          <span className={cn('h-2.5 w-2.5 rounded-full', STATUS_STYLE[status].dot)} aria-hidden />
          {TASK_STATUS_LABEL[status]}
          <span className="text-sm font-normal text-subtle tabular">{tasks.length}</span>
        </h2>
        {canAdd && (
          <IconButton
            label={`Add task to ${TASK_STATUS_LABEL[status]}`}
            variant="ghost"
            size="icon-sm"
            onClick={onAdd}
          >
            <Plus className="h-4 w-4" aria-hidden />
          </IconButton>
        )}
      </div>
      <SortableContext
        id={status}
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul ref={setNodeRef} className="flex min-h-24 flex-1 flex-col gap-2.5">
          {children}
          {tasks.length === 0 && (
            <li className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-sm text-subtle">
              Drop tasks here
            </li>
          )}
        </ul>
      </SortableContext>
    </section>
  );
}

function SortableCard({
  task,
  project,
  disabled,
  onOpen,
  onMove,
}: {
  task: Task;
  project?: Project;
  disabled: boolean;
  onOpen: (id: string) => void;
  onMove: (t: Task, s: TaskStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative', isDragging && 'opacity-40')}
    >
      <div
        {...attributes}
        {...listeners}
        aria-roledescription={disabled ? undefined : 'draggable task'}
        aria-label={`${task.title}, ${TASK_STATUS_LABEL[task.status]}`}
        onClick={() => onOpen(task.id)}
        onKeyDown={(e) => {
          listeners?.onKeyDown?.(e);
          if (e.key === 'o' || (disabled && e.key === 'Enter')) onOpen(task.id);
        }}
        className="rounded-[20px] focus-visible:outline-2 focus-visible:outline-ink"
      >
        <CardBody task={task} project={project} />
      </div>
      {!disabled && (
        <div className="absolute top-2.5 right-2.5">
          <Menu
            trigger={
              <IconButton
                label={`Move ${task.title}`}
                variant="ghost"
                size="icon-sm"
                className="h-8 w-8"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              </IconButton>
            }
          >
            <MenuLabel>Move to</MenuLabel>
            {BOARD_COLUMNS.filter((s) => s !== task.status).map((s) => (
              <MenuItem key={s} onSelect={() => onMove(task, s)}>
                {TASK_STATUS_LABEL[s]}
              </MenuItem>
            ))}
            <MenuItem onSelect={() => onOpen(task.id)}>Open details</MenuItem>
          </Menu>
        </div>
      )}
    </li>
  );
}

function CardBody({
  task,
  project,
  dragging,
}: {
  task: Task;
  project?: Project;
  dragging?: boolean;
}) {
  const { timezone } = useAuth();
  const { memberById } = useWorkspace();
  const assignee = task.assignee_id ? memberById.get(task.assignee_id)?.profile : null;
  const overdue =
    task.due_at &&
    task.status !== 'completed' &&
    task.status !== 'cancelled' &&
    new Date(task.due_at) < new Date();
  return (
    <div
      className={cn(
        'cursor-grab rounded-[20px] border border-line bg-surface p-4 pr-10 text-left active:cursor-grabbing',
        dragging && 'rotate-2 shadow-pop',
      )}
    >
      {project && <p className="mb-1 truncate text-xs text-subtle">{project.name}</p>}
      <p
        className={cn(
          'font-medium break-words',
          task.status === 'cancelled' && 'text-subtle line-through',
        )}
      >
        {task.title}
      </p>
      <div className="mt-3 flex items-center gap-3">
        <PriorityTag priority={task.priority} />
        {task.due_at && (
          <span
            className={cn(
              'inline-flex items-center gap-1 text-xs',
              overdue ? 'text-coral' : 'text-subtle',
            )}
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden />{' '}
            {fmt.shortDate(task.due_at, timezone)}
            {overdue && <span className="sr-only"> (overdue)</span>}
          </span>
        )}
        <span className="ml-auto">{assignee ? <Avatar profile={assignee} size={26} /> : null}</span>
      </div>
      {task.status !== 'completed' && task.status !== 'cancelled' && task.progress > 0 && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full bg-lime-2" style={{ width: `${task.progress}%` }} />
        </div>
      )}
    </div>
  );
}

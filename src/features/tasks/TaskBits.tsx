import { AlertTriangle, ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TaskPriority, TaskStatus } from '@/lib/supabase/types';
import { TASK_PRIORITY_LABEL, TASK_STATUS_LABEL } from './api';

/** Consistent status semantics: colour + text label (never colour alone). */
export const STATUS_STYLE: Record<TaskStatus, { chip: string; bar: string; dot: string }> = {
  todo: { chip: 'bg-muted text-text', bar: 'bg-muted text-text', dot: 'bg-subtle' },
  in_progress: { chip: 'bg-lime text-ink', bar: 'bg-lime text-ink', dot: 'bg-lime-2' },
  review: { chip: 'bg-lavender text-white', bar: 'bg-lavender text-ink', dot: 'bg-lavender' },
  completed: { chip: 'bg-ink text-white', bar: 'bg-ink text-white hatch-light', dot: 'bg-ink' },
  cancelled: { chip: 'bg-coral text-white', bar: 'bg-muted-2 text-text hatch', dot: 'bg-coral' },
};

export function StatusChip({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
        STATUS_STYLE[status].chip,
        className,
      )}
    >
      {TASK_STATUS_LABEL[status]}
    </span>
  );
}

const PRIORITY_ICON = {
  low: ArrowDown,
  medium: Minus,
  high: ArrowUp,
  urgent: AlertTriangle,
} as const;

export function PriorityTag({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  const Icon = PRIORITY_ICON[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium',
        priority === 'urgent' ? 'text-coral' : priority === 'high' ? 'text-text' : 'text-subtle',
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {TASK_PRIORITY_LABEL[priority]}
    </span>
  );
}

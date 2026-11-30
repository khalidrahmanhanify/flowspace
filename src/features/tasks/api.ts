import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import type { Database, Task, TaskComment, TaskPriority, TaskStatus } from '@/lib/supabase/types';

type TaskInsert = Database['public']['Tables']['tasks']['Insert'];
export type TaskUpdate = Database['public']['Tables']['tasks']['Update'];

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  review: 'In review',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
export const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};
export const BOARD_COLUMNS: TaskStatus[] = [
  'todo',
  'in_progress',
  'review',
  'completed',
  'cancelled',
];

/** All active (non-archived) tasks in a workspace. Small-team scale: capped at 2000. */
export function useTasks(
  workspaceId: string | undefined,
  opts: { includeArchived?: boolean } = {},
) {
  return useQuery({
    queryKey: ['tasks', workspaceId, 'all', !!opts.includeArchived],
    enabled: !!workspaceId,
    queryFn: async (): Promise<Task[]> => {
      let q = supabase.from('tasks').select('*').eq('workspace_id', workspaceId!);
      if (!opts.includeArchived) q = q.is('archived_at', null);
      const { data, error } = await q.order('position').order('created_at').limit(2000);
      if (error) throw error;
      return data;
    },
  });
}

/** Tasks assigned to the signed-in user (for My Task / timeline). */
export function useMyTasks(workspaceId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['tasks', workspaceId, 'mine', userId],
    enabled: !!workspaceId && !!userId,
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('assignee_id', userId!)
        .is('archived_at', null)
        .order('start_at', { ascending: true, nullsFirst: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

/** Tasks currently completed with completed_at >= since (analytics source). */
export function useCompletedTasks(workspaceId: string | undefined, since: Date) {
  const sinceIso = since.toISOString();
  return useQuery({
    queryKey: ['tasks', workspaceId, 'completed', sinceIso],
    enabled: !!workspaceId,
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .gte('completed_at', sinceIso)
        .order('completed_at')
        .limit(5000);
      if (error) throw error;
      return data;
    },
  });
}

export function useTask(workspaceId: string | undefined, taskId: string | null) {
  return useQuery({
    queryKey: ['tasks', workspaceId, 'one', taskId],
    enabled: !!workspaceId && !!taskId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateTask(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<TaskInsert, 'workspace_id'>) => {
      const { data, error } = await supabase
        .from('tasks')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['tasks', workspaceId] }),
  });
}

/**
 * Optimistic task update: patches every cached task list immediately, rolls back if the
 * server rejects the change (e.g. RLS for viewers), then refetches authoritative data.
 */
export function useUpdateTask(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TaskUpdate }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update(patch)
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('FORBIDDEN');
      return data;
    },
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ['tasks', workspaceId] });
      const snapshots: [QueryKey, unknown][] = qc.getQueriesData({
        queryKey: ['tasks', workspaceId],
      });
      qc.setQueriesData({ queryKey: ['tasks', workspaceId] }, (old: unknown) => {
        if (Array.isArray(old)) return old.map((t: Task) => (t.id === id ? { ...t, ...patch } : t));
        if (old && typeof old === 'object' && (old as Task).id === id)
          return { ...(old as Task), ...patch };
        return old;
      });
      return { snapshots };
    },
    onError: (_e, _v, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['tasks', workspaceId] }),
  });
}

export function useDeleteTask(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase.from('tasks').delete({ count: 'exact' }).eq('id', id);
      if (error) throw error;
      if (!count) throw new Error('FORBIDDEN');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['tasks', workspaceId] }),
  });
}

export function useComments(workspaceId: string, taskId: string | null) {
  return useQuery({
    queryKey: ['comments', workspaceId, taskId],
    enabled: !!taskId,
    queryFn: async (): Promise<TaskComment[]> => {
      const { data, error } = await supabase
        .from('task_comments')
        .select('*')
        .eq('task_id', taskId!)
        .order('created_at')
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
}

export function useAddComment(workspaceId: string, taskId: string, authorId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      const { error } = await supabase
        .from('task_comments')
        .insert({ workspace_id: workspaceId, task_id: taskId, author_id: authorId, body });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['comments', workspaceId, taskId] }),
  });
}

export function useDeleteComment(workspaceId: string, taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from('task_comments')
        .delete({ count: 'exact' })
        .eq('id', id);
      if (error) throw error;
      if (!count) throw new Error('FORBIDDEN');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['comments', workspaceId, taskId] }),
  });
}

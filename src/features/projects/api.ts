import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import type { Database, Project } from '@/lib/supabase/types';

type ProjectInsert = Database['public']['Tables']['projects']['Insert'];
type ProjectUpdate = Database['public']['Tables']['projects']['Update'];

export function useProjects(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ['projects', workspaceId],
    enabled: !!workspaceId,
    queryFn: async (): Promise<Project[]> => {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .order('updated_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateProject(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<ProjectInsert, 'workspace_id'>) => {
      const { data, error } = await supabase
        .from('projects')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', workspaceId] }),
  });
}

export function useUpdateProject(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: ProjectUpdate }) => {
      const { data, error } = await supabase
        .from('projects')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', workspaceId] }),
  });
}

export function useDeleteProject(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from('projects')
        .delete({ count: 'exact' })
        .eq('id', id);
      if (error) throw error;
      if (!count) throw new Error('FORBIDDEN');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects', workspaceId] });
      qc.invalidateQueries({ queryKey: ['tasks', workspaceId] });
    },
  });
}

export const PROJECT_STATUS_LABEL: Record<Project['status'], string> = {
  in_progress: 'In progress',
  under_review: 'Under review',
  on_hold: 'On hold',
  completed: 'Completed',
};

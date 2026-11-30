import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import type { Profile, Workspace, WorkspaceMember, WorkspaceRole } from '@/lib/supabase/types';
import { useAuth } from '@/features/auth/AuthProvider';

export type MyWorkspace = Workspace & { role: WorkspaceRole };
export type Member = WorkspaceMember & { profile: Profile | null };

export function useMyWorkspaces() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['workspaces', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<MyWorkspace[]> => {
      const [ms, ws] = await Promise.all([
        supabase.from('workspace_members').select('workspace_id, role').eq('user_id', user!.id),
        supabase.from('workspaces').select('*').order('name'),
      ]);
      if (ms.error) throw ms.error;
      if (ws.error) throw ws.error;
      const roles = new Map(ms.data.map((m) => [m.workspace_id, m.role]));
      return ws.data.filter((w) => roles.has(w.id)).map((w) => ({ ...w, role: roles.get(w.id)! }));
    },
  });
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      slug: string;
      description?: string;
      timezone: string;
    }) => {
      const { data, error } = await supabase.rpc('create_workspace', {
        p_name: input.name,
        p_slug: input.slug,
        p_description: input.description || null,
        p_timezone: input.timezone,
      });
      if (error) throw error;
      return data as Workspace;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspaces'] }),
  });
}

export function useMembers(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ['members', workspaceId],
    enabled: !!workspaceId,
    queryFn: async (): Promise<Member[]> => {
      const { data: members, error } = await supabase
        .from('workspace_members')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .order('joined_at');
      if (error) throw error;
      const ids = members.map((m) => m.user_id);
      const { data: profiles, error: pErr } = ids.length
        ? await supabase.from('profiles').select('*').in('id', ids)
        : { data: [] as Profile[], error: null };
      if (pErr) throw pErr;
      const byId = new Map(profiles.map((p) => [p.id, p]));
      const order: Record<WorkspaceRole, number> = { owner: 0, admin: 1, member: 2, viewer: 3 };
      return members
        .map((m) => ({ ...m, profile: byId.get(m.user_id) ?? null }))
        .sort(
          (a, b) =>
            order[a.role] - order[b.role] ||
            (a.profile?.display_name ?? '').localeCompare(b.profile?.display_name ?? ''),
        );
    },
  });
}

export function useMemberEmails(workspaceId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['member-emails', workspaceId],
    enabled: !!workspaceId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('workspace_member_emails', {
        p_workspace: workspaceId!,
      });
      if (error) throw error;
      return new Map(data.map((r) => [r.user_id, r.email]));
    },
  });
}

export function useUpdateWorkspace(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: {
      name?: string;
      slug?: string;
      description?: string | null;
      timezone?: string;
    }) => {
      const { data, error } = await supabase
        .from('workspaces')
        .update(patch)
        .eq('id', workspaceId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspaces'] }),
  });
}

export function useDeleteWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (workspaceId: string) => {
      const { error, count } = await supabase
        .from('workspaces')
        .delete({ count: 'exact' })
        .eq('id', workspaceId);
      if (error) throw error;
      if (!count) throw new Error('FORBIDDEN');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspaces'] }),
  });
}

export const LAST_WORKSPACE_KEY = 'flowspace:last-workspace';
export const FAVORITES_KEY = 'flowspace:favorite-workspaces';

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode) — non-essential */
  }
}

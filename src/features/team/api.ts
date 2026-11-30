import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import type { WorkspaceInvitation, WorkspaceRole } from '@/lib/supabase/types';
import { siteOrigin } from '@/lib/env';

export type InvitableRole = Exclude<WorkspaceRole, 'owner'>;

export function inviteLink(token: string) {
  return `${siteOrigin()}/invite/${token}`;
}

export function invitationStatus(
  i: WorkspaceInvitation,
): 'pending' | 'accepted' | 'revoked' | 'expired' {
  if (i.revoked_at) return 'revoked';
  if (i.accepted_at) return 'accepted';
  if (new Date(i.expires_at) <= new Date()) return 'expired';
  return 'pending';
}

export function useInvitations(workspaceId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['invitations', workspaceId],
    enabled: !!workspaceId && enabled,
    queryFn: async (): Promise<WorkspaceInvitation[]> => {
      const { data, error } = await supabase
        .from('workspace_invitations')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateInvitation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email?: string; role: InvitableRole; expiresHours: number }) => {
      const { data, error } = await supabase.rpc('create_invitation', {
        p_workspace: workspaceId,
        p_email: input.email || null,
        p_role: input.role,
        p_expires_hours: input.expiresHours,
      });
      if (error) throw error;
      const row = data[0];
      // The raw token exists only in this response; it is never stored server-side.
      return { ...row, link: inviteLink(row.token) };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invitations', workspaceId] }),
  });
}

export function useRevokeInvitation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('revoke_invitation', { p_invitation: id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invitations', workspaceId] }),
  });
}

export function useChangeRole(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: InvitableRole }) => {
      const { error } = await supabase.rpc('update_member_role', {
        p_workspace: workspaceId,
        p_user: userId,
        p_role: role,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members', workspaceId] }),
  });
}

export function useRemoveMember(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc('remove_member', {
        p_workspace: workspaceId,
        p_user: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', workspaceId] });
      qc.invalidateQueries({ queryKey: ['workspaces'] });
    },
  });
}

export function useTransferOwnership(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (newOwnerId: string) => {
      const { error } = await supabase.rpc('transfer_ownership', {
        p_workspace: workspaceId,
        p_new_owner: newOwnerId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', workspaceId] });
      qc.invalidateQueries({ queryKey: ['workspaces'] });
    },
  });
}

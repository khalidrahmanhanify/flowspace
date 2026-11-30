import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { WorkspaceRole } from '@/lib/supabase/types';
import { useMembers, type Member, type MyWorkspace } from './api';

type WorkspaceCtx = {
  workspace: MyWorkspace;
  role: WorkspaceRole;
  members: Member[];
  membersLoading: boolean;
  memberById: Map<string, Member>;
  /** UI permission hints. The database enforces the same rules independently. */
  can: { write: boolean; admin: boolean; owner: boolean };
  base: string;
};

const Ctx = createContext<WorkspaceCtx | null>(null);

export function WorkspaceProvider({
  workspace,
  children,
}: {
  workspace: MyWorkspace;
  children: ReactNode;
}) {
  const membersQuery = useMembers(workspace.id);
  const value = useMemo<WorkspaceCtx>(() => {
    const members = membersQuery.data ?? [];
    const role = workspace.role;
    return {
      workspace,
      role,
      members,
      membersLoading: membersQuery.isLoading,
      memberById: new Map(members.map((m) => [m.user_id, m])),
      can: {
        write: role !== 'viewer',
        admin: role === 'owner' || role === 'admin',
        owner: role === 'owner',
      },
      base: `/app/${workspace.slug}`,
    };
  }, [workspace, membersQuery.data, membersQuery.isLoading]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWorkspace(): WorkspaceCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useWorkspace must be used inside <WorkspaceProvider>');
  return ctx;
}

export const ROLE_LABEL: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  viewer: 'Viewer',
};

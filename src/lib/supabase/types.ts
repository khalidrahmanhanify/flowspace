// Database types for the FlowSpace schema (supabase/migrations).
// Hand-maintained to match the migrations; regenerate with
//   npx supabase gen types --help   (see docs/database.md)
// and keep the exported aliases at the bottom stable.

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ProjectStatus = 'in_progress' | 'under_review' | 'on_hold' | 'completed';
export type ProjectColor = 'lime' | 'lavender' | 'ink' | 'coral' | 'sky' | 'amber' | 'mint';
export type NotificationType =
  | 'task_assigned'
  | 'task_status'
  | 'comment_added'
  | 'member_joined'
  | 'role_changed'
  | 'event_created'
  | 'ownership_transferred';

export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  timezone: string;
  onboarded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  owner_id: string;
  timezone: string;
  created_at: string;
  updated_at: string;
};

export type WorkspaceMember = {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  joined_at: string;
};

export type WorkspaceInvitation = {
  id: string;
  workspace_id: string;
  email: string | null;
  role: Exclude<WorkspaceRole, 'owner'>;
  token_hash: string;
  invited_by: string | null;
  expires_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  revoked_at: string | null;
  created_at: string;
};

export type Project = {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  color: ProjectColor;
  icon: string;
  status: ProjectStatus;
  start_at: string | null;
  due_at: string | null;
  created_by: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Task = {
  id: string;
  workspace_id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  created_by: string | null;
  start_at: string | null;
  due_at: string | null;
  estimated_minutes: number | null;
  progress: number;
  position: number;
  completed_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TaskComment = {
  id: string;
  workspace_id: string;
  task_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
  updated_at: string;
};

export type WorkspaceEvent = {
  id: string;
  workspace_id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  timezone: string;
  meeting_url: string | null;
  created_by: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TimeEntry = {
  id: string;
  workspace_id: string;
  task_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type AppNotification = {
  id: string;
  workspace_id: string;
  recipient_id: string;
  actor_id: string | null;
  type: NotificationType;
  entity_type: 'task' | 'project' | 'event' | 'member' | 'workspace';
  entity_id: string | null;
  message: string;
  read_at: string | null;
  created_at: string;
};

export type ActivityLog = {
  id: string;
  workspace_id: string;
  actor_id: string | null;
  action: string;
  entity_type: 'task' | 'project' | 'event' | 'member' | 'workspace' | 'invitation';
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

type TableDef<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type Opt<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type Database = {
  public: {
    Tables: {
      profiles: TableDef<
        Profile,
        Opt<
          Profile,
          'display_name' | 'avatar_url' | 'timezone' | 'onboarded_at' | 'created_at' | 'updated_at'
        >,
        Partial<Pick<Profile, 'display_name' | 'avatar_url' | 'timezone' | 'onboarded_at'>>
      >;
      workspaces: TableDef<
        Workspace,
        Opt<Workspace, 'id' | 'description' | 'timezone' | 'created_at' | 'updated_at'>,
        Partial<Pick<Workspace, 'name' | 'slug' | 'description' | 'timezone'>>
      >;
      workspace_members: TableDef<WorkspaceMember, never, never>;
      workspace_invitations: TableDef<WorkspaceInvitation, never, never>;
      projects: TableDef<
        Project,
        Opt<
          Project,
          | 'id'
          | 'description'
          | 'color'
          | 'icon'
          | 'status'
          | 'start_at'
          | 'due_at'
          | 'archived_at'
          | 'created_at'
          | 'updated_at'
        >,
        Partial<
          Pick<
            Project,
            | 'name'
            | 'description'
            | 'color'
            | 'icon'
            | 'status'
            | 'start_at'
            | 'due_at'
            | 'archived_at'
          >
        >
      >;
      tasks: TableDef<
        Task,
        Opt<
          Task,
          | 'id'
          | 'project_id'
          | 'description'
          | 'status'
          | 'priority'
          | 'assignee_id'
          | 'start_at'
          | 'due_at'
          | 'estimated_minutes'
          | 'progress'
          | 'position'
          | 'completed_at'
          | 'archived_at'
          | 'created_at'
          | 'updated_at'
        >,
        Partial<
          Pick<
            Task,
            | 'project_id'
            | 'title'
            | 'description'
            | 'status'
            | 'priority'
            | 'assignee_id'
            | 'start_at'
            | 'due_at'
            | 'estimated_minutes'
            | 'progress'
            | 'position'
            | 'archived_at'
          >
        >
      >;
      task_comments: TableDef<
        TaskComment,
        Opt<TaskComment, 'id' | 'created_at' | 'updated_at'>,
        Partial<Pick<TaskComment, 'body'>>
      >;
      events: TableDef<
        WorkspaceEvent,
        Opt<
          WorkspaceEvent,
          | 'id'
          | 'project_id'
          | 'description'
          | 'timezone'
          | 'meeting_url'
          | 'cancelled_at'
          | 'created_at'
          | 'updated_at'
        >,
        Partial<
          Pick<
            WorkspaceEvent,
            | 'project_id'
            | 'title'
            | 'description'
            | 'start_at'
            | 'end_at'
            | 'timezone'
            | 'meeting_url'
            | 'cancelled_at'
          >
        >
      >;
      time_entries: TableDef<
        TimeEntry,
        Opt<TimeEntry, 'id' | 'ended_at' | 'note' | 'created_at' | 'updated_at'>,
        Partial<Pick<TimeEntry, 'started_at' | 'ended_at' | 'note'>>
      >;
      notifications: TableDef<AppNotification, never, Partial<Pick<AppNotification, 'read_at'>>>;
      activity_logs: TableDef<ActivityLog, never, never>;
    };
    Views: Record<string, never>;
    Functions: {
      create_workspace: {
        Args: {
          p_name: string;
          p_slug: string;
          p_description?: string | null;
          p_timezone?: string;
        };
        Returns: Workspace;
      };
      transfer_ownership: {
        Args: { p_workspace: string; p_new_owner: string };
        Returns: undefined;
      };
      update_member_role: {
        Args: { p_workspace: string; p_user: string; p_role: Exclude<WorkspaceRole, 'owner'> };
        Returns: undefined;
      };
      remove_member: { Args: { p_workspace: string; p_user: string }; Returns: undefined };
      workspace_member_emails: {
        Args: { p_workspace: string };
        Returns: { user_id: string; email: string }[];
      };
      create_invitation: {
        Args: {
          p_workspace: string;
          p_email?: string | null;
          p_role?: Exclude<WorkspaceRole, 'owner'>;
          p_expires_hours?: number;
        };
        Returns: { invitation_id: string; token: string; expires_at: string }[];
      };
      get_invitation: {
        Args: { p_token: string };
        Returns: {
          status: 'invalid' | 'pending' | 'accepted' | 'revoked' | 'expired';
          workspace_name: string | null;
          workspace_slug: string | null;
          role: Exclude<WorkspaceRole, 'owner'> | null;
          inviter_name: string | null;
          expires_at: string | null;
          email_hint: string | null;
          email_matches: boolean;
          already_member: boolean;
        }[];
      };
      accept_invitation: { Args: { p_token: string }; Returns: string };
      revoke_invitation: { Args: { p_invitation: string }; Returns: undefined };
      owned_workspaces: {
        Args: Record<string, never>;
        Returns: { id: string; name: string; slug: string; member_count: number }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

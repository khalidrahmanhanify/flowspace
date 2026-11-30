# FlowSpace — Complete Project Brief and Product Context

**Document purpose:** This is the canonical handoff document for any new AI chat, developer, designer, or implementation agent working on FlowSpace. It explains the product, intended audience, design reference, functionality, architecture, security model, delivery expectations, and current decisions.

**Document status:** Planning/specification stage. The screenshot has been selected as the visual target, but no implementation should be assumed to exist unless a developer finds it in the repository.

**Last reviewed:** 25 November 2026

---

## 1. Executive summary

FlowSpace is a polished, browser-based project and team collaboration application. It combines a project overview, task management, a visual task timeline, team management, events, task analytics, notifications, and workspace settings in one dashboard.

The intended visual direction is a high-fidelity implementation of the supplied SquadHub dashboard reference image. The product must use its own **FlowSpace** brand, logo, wording, and visual assets. The reference is for layout, composition, styling, spacing, component treatment, and interaction patterns—not for reusing the SquadHub name or logo.

FlowSpace is not intended to be a static university-project mockup or a single-team application hard-coded for three people. It is intended to be published online and used by other people. Design it as a **multi-user, multi-workspace SaaS-style application from the beginning**:

- Anyone can reach the public landing page.
- People can register, verify their email, sign in, recover their password, and manage their profile.
- A user can create or join more than one workspace.
- Each workspace has its own projects, tasks, members, events, comments, time records, notifications, and settings.
- Workspace data is private to its members.
- Owners and admins can invite other people.
- Multiple users can work in the same workspace and see authorized updates in near real time.

The initial commercial model is **free to use**. Do not add payment processing, subscriptions, or a billing system to the initial release. Free hosting is a launch strategy, not a promise that all services will remain free or provide production-grade uptime indefinitely.

## 2. Product goals

### Primary goal

Create a professional, visually distinctive team workspace where people can understand the state of their projects and work, assign tasks, coordinate schedules, and see team progress without switching between several tools.

### Product qualities

1. **High visual fidelity:** The main dashboard must closely follow the supplied screenshot's three-column composition and visual language.
2. **Real functionality:** Every visible primary control must perform a meaningful action. Do not build a static prototype with inert buttons.
3. **Multi-tenancy:** Workspace data must be separated securely at the database level.
4. **Collaboration:** Several authorized users must be able to work in the same workspace.
5. **Responsive design:** Desktop is the principal design target, but tablet and mobile must remain usable.
6. **Maintainability:** Use typed, modular code, database migrations, tests, and clear setup documentation.
7. **Free-tier awareness:** The application should be economical to host initially, but must disclose provider limitations and make later upgrades straightforward.

### Non-goals for the first release

- A full Slack/Discord replacement or general-purpose direct-message chat system.
- Real Slack, Figma, Google Calendar, or other third-party integrations unless the integration is actually implemented with secure authorization and working data exchange.
- Subscription billing or paid plans.
- Native mobile applications.
- Enterprise SSO, audit/compliance certifications, or claims of HIPAA/GDPR certification.
- Complex organization-level hierarchy beyond workspaces and their members.

## 3. Users and tenancy model

### Intended users

- Individuals who want to organize their own projects.
- Small teams and student groups.
- Clubs, agencies, and small organizations.
- More than one independent team using the same hosted application.

### Multi-workspace model

- A registered person has one account/profile.
- A user can belong to multiple workspaces.
- Each workspace has separate membership, roles, projects, tasks, events, and data.
- A person may create multiple workspaces.
- On sign-in, the user selects a workspace or is taken to the only workspace they belong to.
- A workspace switcher should be available in the application header or workspace menu.
- Workspace IDs must be attached to tenant-owned records, and authorization must be enforced by Supabase Row Level Security (RLS), not just by React route guards.
- There is no cross-workspace project discovery in the first release. A member of Workspace A must not be able to read Workspace B data merely by guessing an ID or calling the API directly.

### Workspace roles

Use these four roles initially:

| Role | Permissions |
|---|---|
| Owner | Full workspace control, member/role management, workspace settings, transfer ownership, and workspace deletion. |
| Admin | Manage projects, tasks, events, invitations, and members; cannot transfer ownership or delete the workspace unless ownership is transferred. |
| Member | Work with projects and tasks, create comments, manage assigned work, and participate in events. Cannot administer workspace membership or security settings. |
| Viewer | Read-only access to workspace content. Cannot create, edit, or delete workspace records. |

Enforce these roles on the backend through RLS and trusted server-side functions. Hiding a button in React is not an authorization control.

## 4. Authentication, onboarding, and invitations

### Public routes

- `/` — public marketing/landing page.
- `/login` — email and password sign-in.
- `/signup` — public account registration.
- `/forgot-password` — request a password reset.
- `/reset-password` — set a new password after a valid recovery flow.
- `/auth/callback` — handle the configured authentication callback where needed.
- `/invite/:token` — invitation acceptance flow.
- `/privacy` and `/terms` — product privacy and terms pages.

### Expected onboarding flow

1. Visitor opens the public landing page.
2. Visitor creates an account using email and password.
3. Email verification is required before access to protected workspace data.
4. User completes a basic profile (display name and optional avatar).
5. User creates a workspace or accepts an invitation to an existing workspace.
6. The workspace creator becomes the owner.
7. The owner can invite other people, assign an allowed role, and share an invitation link.
8. The invited user registers or signs in, accepts the one-time invitation, and becomes a member of that workspace.

### Invitations

- Invitation links must be unpredictable, single-use, and expire.
- Store a hash of the invitation token rather than storing the raw token as the database value.
- An invitation must be tied to one workspace, one email address where applicable, one permitted role, an inviter, an expiry, and an acceptance state.
- A user must not be able to elevate their own role by editing a request or changing client-side data.
- Generate and validate invitations through a trusted Supabase Edge Function or another secure server-side mechanism. Never place the Supabase service-role/secret key in the browser.
- Support copying an invitation link. Email delivery can be enabled once custom SMTP is configured.
- Prevent admins from assigning the Owner role through ordinary invitations.

### Public email-delivery requirement

Supabase's built-in email sender is for testing: current documentation says it only sends to addresses associated with the Supabase organization/project team and is limited to two emails per hour. Public registration, verification, password recovery, and email invitations require a properly configured custom SMTP provider or a supported email-delivery hook. Document this as a release prerequisite. Do not turn off email verification merely to bypass SMTP limitations.

## 5. Design reference and visual direction

### Reference image

The user supplied a 1440 × 1024 dashboard screenshot showing a product branded “SquadHub.” This is the authoritative visual reference for FlowSpace's main dashboard.

Before implementation, copy the image into the project repository at:

`design-reference/flowspace-dashboard-reference.png`

The image may be supplied separately to the coding agent. If the file is not present, use the written description below and continue implementation; do not stop unnecessarily.

### What the reference looks like

- Pale grey page background.
- A large white application shell with generously rounded outer corners and wide desktop margins.
- A single horizontal header/navigation row.
- Bright lime-green rounded brand pill at the far left.
- Rounded pill navigation tabs: Dashboard (selected/dark), Projects, Tasks, Team, Settings.
- Search, notification, inbox/message, and circular profile-avatar controls at the far right.
- Large workspace/team title below the navigation.
- A short muted description under the title.
- Member avatar stack, member count, dark Invite button, overflow menu, and Integrate area near the upper-right of the workspace header.
- Main dashboard composed of three vertical columns: a narrower left column, a medium center column, and a wide right column.
- Left column: Projects card, create-project action, a list of suggested/recent project items, and a Team member list.
- Center column: Task Completed chart card, a prominent average-time-spent metric card in lavender, and a dark Upcoming Event card.
- Right column: My Task card, day/date controls, task timeline with hour labels and colored task bars, Add New button, and small project-status summary cards at the bottom.
- White cards, pill controls, soft grey surfaces, rounded edges, restrained shadows, fine separators, and lots of whitespace.
- Near-black/dark-green typography and surfaces, bright lime accents, lavender secondary accents, and occasional coral/red status.
- Circular avatars and small icon buttons.

### Brand and approximate design tokens

These are starting points to refine by visually comparing against the reference, not immutable exact sampled color values:

| Token | Approximate value | Use |
|---|---|---|
| App background | `#F1F2F1` | Outer page canvas |
| Card/shell | `#FFFFFF` | Main surface and dashboard cards |
| Primary dark | `#0B1512` | Selected navigation, dark cards, primary buttons |
| Accent lime | `#D9F83F` | Brand pill, progress bars, primary highlights |
| Accent lavender | `#A184F2` | Time/secondary metric card and alternate task color |
| Muted surface | `#E9EAEA` | Inactive navigation tabs and soft controls |
| Secondary text | `#8D9391` | Descriptions, helper text, metadata |
| Danger/coral | `#F63D5B` | Cancelled/error/urgent state |
| Main text | `#101815` | Headings and body text |

Additional direction:

- Use a clean modern sans-serif typeface such as Inter or a visually equivalent locally loaded font.
- Use a consistent spacing scale and component radii; do not set arbitrary values on every element.
- Use Lucide-style line icons with consistent stroke weight.
- Design a unique FlowSpace symbol and wordmark. Do not reuse the SquadHub logo or copy its brand identity.
- Keep the screenshot's desktop proportions and visual hierarchy. Do not replace it with a generic admin template, a left-sidebar dashboard, a dense enterprise table layout, or a radically different design.
- Use realistic but original UI copy. The workspace name, users, counts, and task names must come from actual signed-in workspace data.
- Use demo seed data only in local development/demo mode. Do not show fake production analytics as if they were real.

### Content adaptation rules

- Replace the “SquadHub” brand with **FlowSpace**.
- Replace the example “ADSN team” title with the currently selected workspace name.
- The Project panel must show projects belonging to the currently selected workspace. “Recommended projects” can become workspace project templates or recent projects; do not expose projects belonging to other tenants.
- Team count and avatars must reflect actual workspace members.
- “Task Completed” must be calculated from tasks and their completion timestamps.
- “Average time spent” must be calculated from saved time entries; show a useful empty state if no time has been tracked.
- “Upcoming Event” must use an actual saved event.
- “My Task” must show the signed-in user's tasks for the chosen day/week.
- Project status summaries must be calculated from actual project status values.
- Integrate controls must not imply that Slack, Figma, or another service is connected unless a real integration is implemented and authorized. It is acceptable to show a clearly labelled integrations directory with “Coming soon” status in the first release.
- The inbox/mail icon may open the notification/activity inbox. A full general-purpose direct-message product is not part of the initial scope.

## 6. Main application navigation and pages

Use the same top navigation concepts as the reference:

1. Dashboard
2. Projects
3. Tasks
4. Team
5. Settings

Keep global search, notifications/inbox, profile menu, and workspace switching available in the header.

Suggested protected routes (the exact route structure may be refined while preserving these functions):

- `/app` — workspace redirect or dashboard.
- `/app/:workspaceSlug/dashboard` — workspace dashboard.
- `/app/:workspaceSlug/projects` — project directory.
- `/app/:workspaceSlug/projects/:projectId` — project overview and its tasks.
- `/app/:workspaceSlug/tasks` — task board/list/calendar/timeline views.
- `/app/:workspaceSlug/team` — members, roles, invitations.
- `/app/:workspaceSlug/analytics` — detailed reports if separated from dashboard.
- `/app/:workspaceSlug/events` — events and schedule.
- `/app/:workspaceSlug/integrations` — integration directory/status.
- `/app/:workspaceSlug/settings` — workspace settings.
- `/app/profile` — personal account/profile settings.

All protected pages must verify the signed-in user and selected workspace membership. Route guards improve UX; RLS is the real data boundary.

## 7. Functional requirements by module

### 7.1 Dashboard

Recreate the three-column design from the screenshot.

**Header area**
- Workspace title and description.
- Optional favorite/star action.
- Member avatar stack and total member count.
- Invite button.
- Workspace overflow menu for permitted actions.
- Integrations entry point.

**Left card — Projects and Team**
- List a few current/recent projects in the selected workspace.
- Create Project action opens a validated dialog/form.
- Project row shows project icon/color, title, status or short metadata, and progress if available.
- “See all” navigates to Projects.
- Team subsection shows a few members, display names, roles, avatar/initials, and a contact/profile action.
- “See all” navigates to Team.
- Do not use fake people or static counts in a real workspace.

**Center card — Analytics and Events**
- Completed-tasks chart with a date range selector (for example monthly/quarterly/yearly, as appropriate).
- Chart values come from `completed_at` timestamps; do not invent percentages or results.
- Best-result label must be based on a clearly defined real metric, or be omitted if it would be misleading.
- Export report action downloads a real CSV report for the current workspace/date range. State clearly what the export contains.
- Average time spent card uses actual tracked time records and a clearly defined period. If there are no records, show an empty state and an action to start tracking time.
- Upcoming Event card uses the next real event. Show title, date, time, project association if any, and participants if implemented.
- Add Event action should create a real event.

**Right card — My Task and Timeline**
- Shows tasks assigned to the current user for the selected day or week.
- Date navigation and Day/Week view selector.
- Timeline with readable hour labels and task blocks positioned by start/end time.
- Task blocks show title, status, and actual saved progress percentage if progress is enabled.
- Use consistent color semantics for task status/project color.
- Add New Task opens a validated create form.
- Clicking a task opens a detail panel/dialog with assignment, due date, status, priority, description, comments, and time-tracking controls where authorized.
- Show a current-time indicator only when appropriate and calculated using the user's timezone.
- Bottom status summaries show actual workspace project counts by status.

### 7.2 Projects

- Create, read, update, archive, restore, and delete projects according to role permissions.
- Project attributes: name, description, color/icon, status, start date, due date, creator, created timestamp, updated timestamp.
- Project statuses should include at least `in_progress`, `completed`, `under_review`, `on_hold`, and `archived` (or an equivalent documented model).
- Project detail view shows summary, progress, tasks, members if applicable, deadlines, and recent activity.
- Project progress should be derived from task progress or completed/total task counts, with the calculation disclosed consistently.
- Confirm destructive actions.

### 7.3 Tasks

- Provide a Kanban board and a list view. A calendar/timeline view is also required for the reference-style scheduling experience.
- Initial task statuses: `todo`, `in_progress`, `review`, `completed`, `cancelled`.
- Priorities: `low`, `medium`, `high`, `urgent`.
- Task attributes: title, description, workspace, project, status, priority, assignee, creator, start time, due time, optional estimate, progress (0–100 if used), sort position, created/updated timestamps, completed timestamp.
- Create, edit, delete, assign, reassign, move between statuses, and reorder tasks.
- Kanban drag-and-drop must support mouse/touch where possible and keyboard accessibility.
- Validate that an assignee is an active member of the same workspace.
- Comments are attached to tasks and visible only to authorized workspace members.
- Avoid deleting data silently. Prefer archive/soft-delete where appropriate; document destructive operations.

### 7.4 Team and invitations

- Display members, avatar/initials, names, emails where authorized, roles, and join dates.
- Invite by email and/or secure shareable invitation URL.
- Change roles and remove members only if the acting user has the required role.
- Prevent removing or demoting the last owner.
- Owner can transfer ownership using a deliberate, confirmed flow.
- Pending invitations can be viewed, copied, revoked, and expired.
- Membership changes should produce activity/notification events.

### 7.5 Events

- Create, edit, cancel, and delete workspace events according to permissions.
- Fields: title, description, start/end timestamp, timezone, optional project, creator.
- Show upcoming events on the dashboard and a calendar/list view.
- Validate start before end and store timestamps consistently in UTC with a timezone-aware display.

### 7.6 Time tracking

- Users can start/stop a timer for a task or add a manual time entry if role/permissions permit.
- Time entry fields: task, user, start timestamp, end timestamp/duration, note, workspace.
- Prevent invalid negative durations and prevent duplicate active timers for a user unless explicitly supported.
- Dashboard averages use a documented calculation and selected period.
- Time records are tenant-protected and visible according to workspace policy.

### 7.7 Notifications and activity

- In-app notification inbox for assignment, comment, invitation, status, and event changes.
- Read/unread status and mark-all-read.
- Real-time updates for relevant workspace changes.
- Avoid flooding a user with duplicate notifications for one mutation.
- Activity feed can show recent project/task/member events; do not expose data outside the user's workspaces.

### 7.8 Search and reports

- Search within the current workspace for projects, tasks, and members.
- Search must not reveal inaccessible workspace data.
- Export workspace/project task reports as CSV initially. Escape commas, quotes, and newlines correctly; use sensible filenames.
- Do not label CSV as PDF or claim an export includes fields it does not include.

### 7.9 Settings

**Profile settings:** display name, avatar, timezone, password/account security where supported, and sign-out.

**Workspace settings:** workspace name, description, slug if safely editable, default timezone, member management shortcut, ownership, and deletion for owner only.

**Account/data controls:** clear way to request/download personal data export and delete the account. Account deletion must use a secure server-side process and explain the consequences for workspaces owned by the user. Do not delete an owner account in a way that strands a workspace without an ownership-transfer or explicit deletion decision.

### 7.10 Integrations

- Keep a visible entry point consistent with the reference.
- Initial release may show a small integrations directory with honest “Coming soon” or “Not connected” statuses.
- Never display a successful connected state without a real OAuth/API connection and persisted authorization.
- Never request a user's third-party password directly.

## 8. Data model proposal

Use PostgreSQL through Supabase. Names and exact column types can be refined by the implementation agent, but preserve the relationships and tenant boundaries.

### Core tables

1. **`profiles`**
   - `id` (UUID, references `auth.users.id`)
   - `display_name`
   - `avatar_url` (nullable)
   - `timezone` (IANA timezone string)
   - `created_at`, `updated_at`

2. **`workspaces`**
   - `id` UUID primary key
   - `name`
   - `slug` unique
   - `description` nullable
   - `owner_id` references authenticated user
   - `timezone`
   - `created_at`, `updated_at`, optional `deleted_at`

3. **`workspace_members`**
   - `id` UUID primary key
   - `workspace_id`
   - `user_id`
   - `role` constrained to `owner`, `admin`, `member`, `viewer`
   - `joined_at`
   - Unique constraint on `(workspace_id, user_id)`

4. **`workspace_invitations`**
   - `id` UUID primary key
   - `workspace_id`
   - invited email (normalized)
   - permitted role (never `owner` through normal invite flow)
   - token hash, inviter, expiry, accepted timestamp, revoked timestamp, created timestamp
   - raw invitation token must never be stored or logged

5. **`projects`**
   - `id`, `workspace_id`, `name`, `description`, `color`, `status`, `start_at`, `due_at`, `created_by`, `created_at`, `updated_at`, `archived_at`
   - Enforce workspace-scoped relationships and indexes.

6. **`tasks`**
   - `id`, `workspace_id`, optional `project_id`, `title`, `description`, `status`, `priority`, optional `assignee_id`, `created_by`, `start_at`, `due_at`, optional `estimated_minutes`, `progress`, `position`, `completed_at`, `created_at`, `updated_at`, optional `archived_at`
   - Validate `progress` between 0 and 100 if used.
   - A task's project and assignee must belong to the same workspace.

7. **`task_comments`**
   - `id`, `workspace_id`, `task_id`, `author_id`, `body`, `created_at`, optional `updated_at`.

8. **`events`**
   - `id`, `workspace_id`, optional `project_id`, `title`, `description`, `start_at`, `end_at`, `timezone`, `created_by`, `created_at`, `updated_at`, optional `cancelled_at`.

9. **`time_entries`**
   - `id`, `workspace_id`, `task_id`, `user_id`, `started_at`, `ended_at`, optional `note`, `created_at`, `updated_at`.

10. **`notifications`**
    - `id`, `workspace_id`, `recipient_id`, optional `actor_id`, `type`, `entity_type`, `entity_id`, `message` or structured payload, `read_at`, `created_at`.

11. **`activity_logs`** (optional first-release table if activity feed is implemented)
    - `id`, `workspace_id`, `actor_id`, `action`, `entity_type`, `entity_id`, safe structured metadata, `created_at`.

### Database design requirements

- Use UUIDs and timestamps consistently.
- Add indexes for common filters: workspace ID, project ID, assignee ID, status, due/start timestamps, recipient ID, and invitation expiry.
- Use foreign keys and, where appropriate, composite tenant-aware foreign keys such as `(project_id, workspace_id)` to prevent cross-workspace references.
- Add CHECK constraints for status, role, date ordering, progress range, and other invariants.
- Use migrations committed to version control. Do not rely on undocumented manual production-console changes.
- Use generated TypeScript database types where practical.
- Enable RLS on every exposed application table.
- Verify all grants and RLS policies. RLS controls row access; grants/Data API exposure control whether a table is reachable at all.
- Avoid recursive RLS policy design. If a narrowly scoped helper function is necessary, follow current Supabase guidance: keep privileged functions in a non-exposed schema, use a fixed safe search path, qualify object names, check `auth.uid()`, grant execute only to necessary roles, and inspect the result with security advisors. Never add a casually broad `SECURITY DEFINER` function to `public`.

## 9. Security and privacy requirements

This is a public multi-tenant application. Treat security as a core feature, not a later enhancement.

- Use Supabase Auth; do not build password storage yourself.
- Use the current Supabase publishable/anon client key in the browser only as documented. Never expose `service_role`, secret, SMTP, or other private keys in `VITE_` variables or client bundles.
- Keep server/Edge Function secrets in Supabase's server-side secret store.
- Enable RLS on every exposed table.
- Scope all tenant-owned rows by workspace membership and allowed role.
- A signed-in user must not be able to read, edit, delete, reassign, or invite into another workspace without explicit membership/permission.
- RLS policies must enforce `USING` and `WITH CHECK` correctly for updates.
- Do not use user-editable user metadata as a source of authorization.
- Do not assume `TO authenticated` alone authorizes access to a workspace row.
- Invitation creation, acceptance, role changes, ownership transfer, and account deletion require secure validation.
- Validate and sanitize all user input; use database constraints as a second line of defense.
- Do not expose private profile data unnecessarily.
- Use secure file upload rules if avatars/attachments are included; object paths must be tenant/user-scoped and protected by Storage policies.
- Add appropriate security headers on static hosting after checking that the Supabase Auth/API endpoints still work.
- Include privacy and terms pages, but mark legal wording as a draft requiring real review before public launch. Do not make unsupported compliance claims.
- Provide account/data deletion and data export paths appropriate to the feature scope.
- Do not log passwords, access tokens, raw invitation tokens, SMTP credentials, or sensitive user content unnecessarily.
- Add useful server/client error handling without exposing internal SQL details to end users.
- Rate-limit or protect abuse-prone public operations (signup, invitation generation, password recovery) using platform controls and an appropriate CAPTCHA/anti-abuse option if needed.

## 10. Real-time collaboration

Use Supabase Realtime where it adds meaningful value:

- Task create/update/status changes.
- Project changes.
- Team membership/invitation changes where relevant.
- Notifications.
- Event changes.

Requirements:

- Subscribe only to the currently selected workspace and relevant records.
- Clean up subscriptions when components unmount or workspace/user changes.
- Do not subscribe to every table globally.
- Use authorization for Realtime subscriptions; do not treat an obscure channel name as security.
- On reconnect, refresh/refetch authoritative data so missed events do not leave the interface stale.
- Reconcile optimistic UI carefully; show failures and roll back optimistic changes when a mutation is rejected.
- Avoid unnecessary presence/broadcast traffic for the first release.

## 11. Recommended technical stack

This is a recommendation, not permission to use stale package versions. Check current official documentation before choosing versions and install commands.

### Frontend

- React with Vite.
- TypeScript (preferred for this multi-module, public application).
- Tailwind CSS with custom CSS variables/design tokens.
- Accessible headless components or shadcn/ui where useful; customize the styling so the result matches the reference rather than looking like an untouched component-library template.
- React Router for navigation and protected route handling.
- Supabase JavaScript client for Auth, database access, Storage if required, and Realtime.
- TanStack Query (or a similarly sound approach) for server-state fetching, caching, invalidation, and mutation lifecycle.
- Recharts for dashboard analytics.
- A drag-and-drop library with keyboard accessibility for the Kanban board.
- date-fns or equivalent for date calculations and formatting.
- React Hook Form + Zod (or equivalent) for forms and validation.
- lucide-react for icons.
- Inter or equivalent modern sans-serif typeface.

### Backend/services

- Supabase PostgreSQL.
- Supabase Auth.
- Supabase RLS.
- Supabase Realtime.
- Supabase Edge Functions for privileged operations such as secure invitation generation/acceptance and account deletion when required.
- Supabase Storage only if avatar uploads/attachments are implemented; secure buckets with policies.

### Hosting and source control

- Cloudflare Pages for the static Vite frontend.
- GitHub for repository, branches, pull requests, and source history.
- `*.pages.dev` domain initially; custom domain is optional and normally has a separate domain-registration cost.

### Tooling and testing

- npm (unless the repository already uses another package manager; preserve the existing lockfile/package manager).
- ESLint and Prettier or equivalent formatting/lint checks.
- Vitest and React Testing Library for unit/component tests.
- Playwright for critical browser flows.
- Supabase migrations and SQL/RLS tests for backend correctness.

Use current stable, mutually compatible versions. Pin dependencies in the lockfile. Do not use unmaintained packages merely because they are familiar.

## 12. Application architecture and code organization

Use a feature-oriented structure rather than a giant collection of components. A possible layout:

```text
src/
  app/
    router/
    providers/
    layout/
  components/
    ui/
    shared/
  features/
    auth/
    workspaces/
    dashboard/
    projects/
    tasks/
    team/
    events/
    time-tracking/
    notifications/
    analytics/
    integrations/
    settings/
  lib/
    supabase/
    query/
    validation/
    dates/
    export/
  hooks/
  styles/
  types/
  assets/

supabase/
  migrations/
  functions/
    create-invitation/
    accept-invitation/
    delete-account/ (if required)
  tests/ (SQL/RLS tests)
  seed.sql (local development only, if useful)

design-reference/
  flowspace-dashboard-reference.png

docs/
  architecture.md
  database.md
  security-and-rls.md
  deployment.md
  environment-variables.md
  smtp-setup.md
  testing.md
```

Do not force this exact tree if a clear existing project structure already exists. Preserve good conventions in an existing repository.

## 13. Responsive behavior

### Desktop (primary target)

- Reproduce the screenshot's broad centered white shell and three-column dashboard.
- At approximately 1440 × 1024, keep the three columns visible together when the available width supports it.
- Keep card alignment, whitespace, vertical rhythm, and the large task timeline as the key visual focus.

### Tablet

- Use two columns where feasible.
- The timeline can span the full width or move below the smaller cards.
- Keep navigation usable and prevent horizontal page overflow.

### Mobile

- Replace the wide pill navigation with a compact menu or suitable mobile navigation.
- Stack dashboard cards into a clear single-column order.
- Make task timeline horizontally scrollable within its own card if necessary, not across the entire page.
- Preserve accessible touch targets and readable text.
- Dialogs/forms should fit the viewport and support keyboard navigation.

## 14. Accessibility, UX, and quality requirements

- Semantic HTML and correct heading hierarchy.
- Visible keyboard focus states.
- Full keyboard support for navigation, dialogs, forms, menus, board interactions, and date controls.
- Form labels, useful validation messages, and errors announced to assistive technology.
- Sufficient contrast; do not rely on color alone to convey task status.
- Tooltips/accessible names for icon-only buttons.
- Loading, skeleton, empty, error, offline/reconnecting, and success states.
- Confirmation for destructive actions.
- Toasts or inline feedback for completed actions.
- Avoid layout shifts and unnecessary animations; respect reduced-motion preferences.
- No fake links, inert buttons, placeholder charts presented as real analytics, or lorem ipsum in the finished core screens.

## 15. Analytics definitions

Write and document exact definitions so the dashboard cannot mislead users.

- **Tasks completed:** count tasks whose `completed_at` falls inside the selected reporting period. Decide whether reopened tasks are removed from completed totals and document it.
- **Average time spent:** total valid time-entry duration divided by the documented denominator (for example, active tracked days or tasks with time entries). Do not label a different calculation as “average time spent.”
- **Project status counts:** count projects by the defined project status field, not by visual guesswork.
- **Project completion percentage:** either completed tasks / total non-cancelled tasks or average task progress; choose one, document it, and use it consistently.
- **Task progress:** use the persisted `progress` value if users can update it; otherwise derive progress from status and do not display a fake precise percentage.
- All date ranges must use the workspace/user timezone rules consistently.

## 16. Deployment and cost expectations

### Suggested initial deployment

- React/Vite static build hosted on Cloudflare Pages.
- Supabase for database, auth, Realtime, and optional Storage/Edge Functions.
- GitHub as source of truth and deployment source.
- Start with provider free tiers for development, classroom demonstration, and a limited pilot. Reassess before positioning it as a dependable public production service.

### Current provider caveats to disclose

As checked on 25 November 2026:

- Supabase Free advertises $0/month, 50,000 monthly active users, 500 MB database, 5 GB egress, 5 GB cached egress, and 1 GB file storage. It also allows only two active free projects across the applicable organization ownership scope. Usage/feature limits can change; verify the live pricing page before launch.
- Supabase Free projects can be paused after one week of low activity. A free project has no automatic backups on the Free plan. A production service people depend on should consider a paid plan with backups and stronger operational guarantees.
- Supabase Realtime Free currently lists 200 concurrent connections and 100 messages per second; practical workload and quotas should be monitored.
- Supabase built-in Auth email delivery is restricted to project/team-authorized recipient addresses and currently two messages per hour. Configure custom SMTP before public email verification, password recovery, and invitation delivery.
- Cloudflare Pages Free currently lists 500 builds/month, one concurrent build, 20,000 files per site, and 25 MiB maximum per individual static asset (check the live docs at deployment time).
- A custom domain is not necessarily free; the `pages.dev` hostname can be used initially.
- No service provider should be assumed to offer a permanent unlimited free tier or an uptime SLA on its free plan.

### Launch stages

1. Local development and tests.
2. Supabase project setup and migrations.
3. Configure Auth URL allowlist, redirect URLs, email templates, custom SMTP, and secrets.
4. Deploy static frontend to Cloudflare Pages with public Vite environment variables.
5. Test registration, verification, reset, invitations, workspace isolation, and production routes on the real deployed domain.
6. Invite a small pilot group.
7. Monitor data growth, egress, Realtime connections/messages, email delivery, errors, and backup needs.
8. Upgrade provider plan when reliability, backup, storage, traffic, or email needs justify it.

### Environment variables

Use `.env.example` with placeholders, never real secrets:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

If a legacy anon key is required by the current SDK/project configuration, follow current official Supabase guidance and explain why. Any service-role/secret key, SMTP password, email provider key, or other privileged credential belongs only in server-side/Edge Function secrets and must never use a `VITE_` prefix.

## 17. Privacy, legal, and public launch preparation

Before opening the application to the public:

- Publish a privacy notice that accurately describes what data is collected, why, how long it is kept, and which processors (for example hosting/database/email providers) process it.
- Publish terms of use and contact/support information.
- Have legal wording reviewed for the jurisdiction(s) where the service will operate; the implementation agent cannot certify legal compliance.
- Provide a deletion/export path and a support contact.
- Avoid collecting unnecessary personal data.
- Do not make claims such as SOC 2 certified, GDPR compliant, end-to-end encrypted, or guaranteed uptime unless independently true and substantiated.
- Add abuse reporting/contact information and reasonable controls for spam invitations and account abuse.

## 18. MVP priority and later phases

### MVP required for the first credible public release

1. Public landing page and original FlowSpace branding.
2. Registration, email verification, login, logout, password recovery.
3. Profile setup and workspace creation/switching.
4. Secure multi-workspace membership and four roles.
5. Secure invitation link workflow with expiry and acceptance.
6. Dashboard matching the reference design.
7. Project CRUD and project details.
8. Task CRUD, assignment, statuses, Kanban board, list view, and timeline/day view.
9. Team directory and member/role management.
10. Events and upcoming-event dashboard card.
11. Time entries and honest time-spent metric.
12. Task completion analytics and CSV report export.
13. In-app notifications with selected real-time updates.
14. Search scoped to the current workspace.
15. Profile and workspace settings.
16. Privacy/terms draft pages, data controls, useful loading/empty/error states.
17. RLS and cross-tenant security tests.
18. Responsive layout and accessibility baseline.
19. Deployment and setup documentation.

### Phase 2 candidates

- Full calendar with drag-to-reschedule.
- File attachments and secure Storage.
- More advanced task dependencies and recurring tasks.
- Real Slack/Figma/Google Calendar integrations.
- Email notification preferences and digest.
- Workspace templates and reusable project templates.
- Advanced analytics and PDF export.
- Custom themes/dark mode.
- Optional billing if the product ever becomes paid.

Do not attempt phase 2 integrations by placing decorative icons that imply functionality.

## 19. Definition of done / acceptance criteria

A feature is not complete merely because a page renders. The first release should meet these checks:

### Visual
- Main dashboard closely matches the supplied screenshot's large shell, top navigation, three-column layout, card hierarchy, colors, radii, whitespace, and timeline.
- FlowSpace branding is original and consistent.
- Desktop view is polished at 1440 × 1024 and remains usable at smaller widths.

### Functional
- A new user can register, verify, sign in, create a workspace, and reach the dashboard.
- An owner can invite a second user and that user can accept and join the correct workspace.
- A member can create a project and task, assign a task to a workspace member, change its status, add a comment, and see the dashboard update.
- Different users in the same workspace see authorized updates.
- A user who belongs to multiple workspaces can switch between them.
- A user cannot access a workspace they do not belong to, even by direct API call or guessed ID.
- Viewer permissions are read-only.
- An admin cannot transfer ownership/delete the workspace unless expressly allowed by the owner workflow.
- Analytics match actual database records and show empty states when there is no data.
- CSV export produces a valid file with the promised contents.
- Realtime subscriptions are workspace-scoped and cleaned up correctly.

### Security
- RLS is enabled on every exposed application table.
- Tests explicitly attempt cross-tenant reads, inserts, updates, and deletes and verify they are denied.
- Users cannot assign themselves a higher role or create an owner membership through client calls.
- No privileged key is present in built frontend assets or repository history.
- Invitation tokens are single-use, expiring, and not stored/logged in raw form.

### Engineering
- Type checking, lint, tests, and production build pass.
- Key flows have unit/integration/E2E coverage.
- Database schema is migration-driven and reproducible.
- README and deployment docs explain local setup, Supabase configuration, SMTP setup, environment variables, testing, deployment, limitations, and backup considerations.
- No critical core path is represented by a nonfunctional placeholder.

## 20. Important implementation instructions for the next AI/developer

- Treat this document as the current product specification.
- Treat the supplied SquadHub screenshot as the visual reference and FlowSpace as the product brand.
- Do not reduce the product to a single workspace or a three-user hard-coded demo.
- Do not silently remove core functions to simplify the build; if the first iteration must be phased, preserve the entire design and implement the MVP priorities in a deliberate order.
- Do not invent provider limits. Recheck current official Supabase and Cloudflare documentation during implementation and immediately before deployment.
- For Supabase, inspect the current changelog and documentation before using CLI commands, Auth APIs, Edge Functions, Realtime, Storage, or RLS patterns. Supabase CLI v3 introduced breaking workflow changes in November 2026; discover commands using `--help` rather than assuming old commands.
- Never put secrets in frontend code.
- Never disable RLS to make an error disappear.
- Do not claim success without running the relevant tests and reporting what actually passed.
- Keep the visual target and product security equally important.

## 21. Official references checked for this brief

These links are context for the current planning assumptions. Always recheck them before implementation/deployment because plans and APIs may change.

- Supabase pricing: https://supabase.com/pricing
- Supabase Free project pausing: https://supabase.com/docs/guides/platform/free-project-pausing
- Supabase custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase Auth rate limits: https://supabase.com/docs/guides/auth/rate-limits
- Supabase Realtime limits: https://supabase.com/docs/guides/realtime/limits
- Supabase changelog: https://supabase.com/changelog.md
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- Cloudflare Workers/Pages pricing context: https://developers.cloudflare.com/workers/platform/pricing/

---

**End of project brief.**

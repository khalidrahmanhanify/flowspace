# FlowSpace — Master Build Prompt for Claude Code

Copy the complete prompt below into Claude Code from the root of the intended project repository. Also provide the screenshot file at `design-reference/flowspace-dashboard-reference.png` (or attach the image directly to the Claude Code session). This prompt is intentionally self-contained; the separate `FlowSpace_Project_Brief.md` contains the expanded product context and can also be added to the repository as `docs/product-brief.md`.

---

## MASTER PROMPT — BEGIN

You are the lead product engineer, senior React/TypeScript architect, Supabase/PostgreSQL engineer, security engineer, and UI implementation specialist responsible for building **FlowSpace**, a complete, production-minded, multi-user project and team collaboration web application.

Your task is to inspect the current repository, plan the implementation, and then **actually build the application**. Do not stop after writing a plan, generating a static mockup, or scaffolding a starter project. Implement the application in cohesive phases, run the checks, fix errors, and document anything that genuinely requires credentials or a human decision.

# A. Product objective

Build **FlowSpace**, an online project/team workspace for individuals and multiple independent teams. It must be suitable for public registration and use by people outside the original team. It must not be hard-coded for one workspace or three specific users.

The application combines:

- A polished dashboard.
- Multiple workspaces per user.
- Workspace membership and role permissions.
- Projects and project details.
- Tasks with Kanban and list views.
- A day/week task timeline.
- Team directory and secure invitations.
- Events.
- Time tracking.
- Task completion analytics.
- In-app notifications/activity.
- Workspace-scoped search.
- CSV report export.
- Profile/workspace settings.
- Real-time updates for relevant shared changes.

The initial product is free to use. Do not implement billing or paid subscriptions in the first release.

# B. Mandatory design reference

The user supplied a 1440 × 1024 dashboard screenshot branded “SquadHub.” It is the authoritative UI reference. Look for it at:

`design-reference/flowspace-dashboard-reference.png`

If the file is absent, look for likely image files in the repository. If it is still absent, continue using the detailed visual description below rather than blocking implementation. Do not invent a radically different design.

**Recreate the screenshot's layout and visual language closely, but use original FlowSpace branding.** Do not reuse the SquadHub name, logo, or trademarked brand asset. Create a unique FlowSpace icon/wordmark.

## Required dashboard composition

1. Pale grey page background.
2. Large centered white application shell, rounded outer corners, generous margins.
3. Top horizontal header:
   - FlowSpace lime-green brand pill and original logo at far left.
   - Rounded navigation pills: Dashboard (selected/dark), Projects, Tasks, Team, Settings.
   - Search, notifications, inbox/activity, and circular profile control at far right.
4. Workspace header below navigation:
   - Large workspace name.
   - Short muted description.
   - Member avatar stack and count.
   - Dark Invite button and overflow menu.
   - Integrations entry point on the right.
5. Main dashboard in three columns:
   - **Left:** Projects card, create-project action, recent projects/project templates, Team member list.
   - **Center:** Task Completed chart card, lavender average-time-spent card, dark Upcoming Event card.
   - **Right:** My Task card, date and Day/Week selector, hourly task timeline with colored bars, Add New action, bottom project-status summary cards.
6. White cards, rounded corners, pill-shaped controls, quiet separators, restrained shadows, lots of whitespace, circular avatars, consistent line icons.
7. Color direction: near-black/dark green, bright lime, lavender, pale grey, white, and limited coral/red status.

Starting CSS token suggestions (refine by comparing visually to the reference):

```css
--app-bg: #F1F2F1;
--surface: #FFFFFF;
--ink: #0B1512;
--lime: #D9F83F;
--lavender: #A184F2;
--muted-surface: #E9EAEA;
--muted-text: #8D9391;
--coral: #F63D5B;
--text: #101815;
```

Use a consistent spacing/radius/type scale. A clean sans-serif such as Inter is suitable. Use consistent line icons such as lucide-react. The dashboard at roughly 1440 × 1024 is the primary visual target.

**Important:** The reference is a visual target, not a source of fake business data. The workspace title, member avatars/count, projects, tasks, time totals, events, chart values, and project status counts must come from the signed-in user's real workspace data. Use seed records only in local development/demo mode. A production workspace with no data must display intentional empty states, not fabricated numbers.

# C. Architecture and technology choices

Use current stable, compatible versions after verifying current official documentation:

- React + Vite.
- TypeScript.
- Tailwind CSS with custom design tokens.
- React Router for routes and protected navigation.
- Supabase JavaScript client for Auth, PostgreSQL/Data API, and Realtime.
- TanStack Query or an equivalent robust server-state/cache approach.
- Recharts for analytics.
- A maintained drag-and-drop library with keyboard accessibility for Kanban.
- date-fns or equivalent date utilities.
- React Hook Form + Zod or equivalent forms and validation.
- lucide-react icons.
- Vitest + React Testing Library.
- Playwright for critical browser flows.
- Supabase migrations and SQL/RLS tests.
- Cloudflare Pages for static frontend hosting.
- GitHub for source control and deployment integration.

Use npm unless the repository already has a different package manager and lockfile. Preserve the repository's existing sound conventions. Pin compatible versions through the lockfile. Do not install random/unmaintained packages or blindly use outdated setup commands.

# D. Current-documentation verification is mandatory

Supabase changes frequently. Before implementing Supabase Auth, RLS, database, Edge Functions, Realtime, Storage, or CLI workflows:

1. Read the current Supabase changelog: `https://supabase.com/changelog.md`.
2. Look for relevant breaking changes and follow the linked migration/documentation guidance.
3. Read the current official docs for each feature being implemented. Prefer official docs/MCP documentation; if needed, fetch the relevant official docs as Markdown.
4. Discover CLI commands through `supabase --help` and subcommand `--help`; do not guess. Supabase CLI v3 introduced workflow changes in November 2026, including local-first behavior and confirmation for hosted changes. Do not assume older v2 command behavior.
5. Verify fixes and schema changes with real tests/queries/advisors where tools and credentials permit.

Also verify current Vite/React/Tailwind/Cloudflare documentation. If network access is unavailable, state that limitation and avoid pretending you checked current docs.

# E. Multi-tenant product model — mandatory

This is a multi-workspace SaaS-style app, not a single-team demo.

- Anyone can visit the public landing page.
- Users can register with email/password, verify email, sign in/out, and recover passwords.
- A user can belong to multiple workspaces and create more than one workspace.
- Each workspace has isolated projects, tasks, events, members, comments, time entries, notifications, and settings.
- Workspace data is private to workspace members.
- Provide a workspace switcher.
- On initial onboarding, a user can create a workspace or accept an invitation.
- The workspace creator becomes the Owner.

Roles:

- `owner`: full control; owner transfer and workspace deletion.
- `admin`: manages projects/tasks/events/members/invitations, but cannot transfer ownership or delete the workspace unless explicitly allowed by a safe owner flow.
- `member`: participates in projects/tasks/events and comments; cannot administer workspace membership/security.
- `viewer`: read-only.

Enforce all role and tenancy rules in the database/backend. Frontend route guards and hidden buttons are not security.

# F. Authentication and invitation behavior

Build:

- Public landing, sign-up, sign-in, forgot-password, reset-password, auth callback, and invitation acceptance routes.
- Email verification must be on for the public registration flow.
- Profile setup with display name, optional avatar, and timezone.
- Workspace creation and switching.
- Secure invitation generation, copying/sharing, acceptance, expiry, and revocation.

Invitation requirements:

- One-time unpredictable token.
- Store only a hash of the token, not the raw token.
- Bind it to workspace, invited email if used, allowed role, inviter, expiry, and acceptance/revocation status.
- Never allow an invitation to grant the Owner role.
- Only Owner/Admin can invite, subject to role policy.
- Use a trusted Supabase Edge Function or secure server-side mechanism for privileged creation/acceptance. Never expose the Supabase service-role/secret key in the browser.
- Provide clear UI error states for expired, revoked, already-used, wrong-account, and invalid invitations.

**Email prerequisite:** Supabase's built-in email service is for development/testing; current docs state it only delivers to project/team-authorized addresses and is currently limited to two emails per hour. Public verification/reset/invitation emails require custom SMTP or a supported email hook. Do not disable verification to work around this. Implement the application flows and document exact SMTP setup steps. If the user has not supplied SMTP credentials, do not invent them; make the code configurable and clearly mark the remaining setup task.

# G. Database model

Create versioned Supabase migrations for at least these tables:

1. `profiles`
2. `workspaces`
3. `workspace_members`
4. `workspace_invitations`
5. `projects`
6. `tasks`
7. `task_comments`
8. `events`
9. `time_entries`
10. `notifications`
11. `activity_logs` if needed for the activity feed

Use UUIDs, timestamps, foreign keys, appropriate indexes, CHECK constraints, and tenant-aware relationships. Add composite workspace-aware foreign keys where appropriate so a task cannot reference a project or assignee from a different workspace.

Suggested important fields:

- `profiles`: auth user ID, display name, avatar URL, timezone, created/updated timestamps.
- `workspaces`: ID, name, unique slug, description, owner ID, timezone, created/updated timestamps.
- `workspace_members`: workspace ID, user ID, role, join timestamp, unique workspace/user pair.
- `workspace_invitations`: workspace ID, normalized email, allowed role, token hash, inviter, expiry, accepted/revoked timestamps.
- `projects`: workspace ID, name, description, color/icon, status, start/due dates, creator, created/updated, optional archived timestamp.
- `tasks`: workspace ID, optional project ID, title/description, status, priority, optional assignee, creator, start/due timestamps, optional estimate, progress 0–100 if used, board position, completed timestamp, created/updated, optional archived timestamp.
- `task_comments`: workspace ID, task ID, author ID, body, created/updated timestamps.
- `events`: workspace ID, optional project ID, title/description, start/end timestamps, timezone, creator, created/updated, optional cancelled timestamp.
- `time_entries`: workspace ID, task ID, user ID, start/end timestamps, optional note.
- `notifications`: workspace ID, recipient, actor, type, entity reference, safe payload/message, read timestamp, created timestamp.
- `activity_logs`: workspace ID, actor, action, entity type/id, safe metadata, timestamp.

Task statuses: `todo`, `in_progress`, `review`, `completed`, `cancelled`.

Task priorities: `low`, `medium`, `high`, `urgent`.

Project statuses: at least `in_progress`, `completed`, `under_review`, `on_hold`, `archived` (or equivalent consistent documented values).

Do not rely on client state as the source of truth. Add constraints for progress bounds, valid status/role values, date ordering, unique membership, and other invariants.

# H. Supabase RLS and security — no shortcuts

This is a public multi-tenant application. Treat tenant isolation as a release blocker.

1. Enable RLS on every exposed application table.
2. Every workspace-owned row must be readable only by a member of that workspace, subject to role permissions.
3. Inserts/updates/deletes must also verify correct workspace membership and role.
4. Validate assignees and project references belong to the same workspace.
5. Protect invitations so ordinary users cannot enumerate or alter other people's invitations.
6. Prevent self-promotion to admin/owner and prevent unauthorized member removal.
7. Prevent last-owner lockout.
8. Protect notifications so a user sees only their own notifications.
9. Protect Storage paths/buckets with suitable policies if file uploads are included.
10. Use `USING` and `WITH CHECK` correctly for updates.
11. Do not assume `TO authenticated` alone is sufficient authorization; combine it with the required workspace/ownership predicates.
12. Never use user-editable auth user metadata for authorization decisions.
13. Never expose `service_role`, secret keys, SMTP credentials, or privileged tokens in Vite/browser variables.
14. Do not disable RLS to make frontend queries work.
15. Do not casually add `SECURITY DEFINER` functions. If required, keep them in a non-exposed schema, fix `search_path`, fully qualify object names, explicitly validate `auth.uid()`, tightly grant execution, and run security advisors.
16. Verify whether tables are exposed through the Data API and whether the `anon`/`authenticated` roles have the correct grants; this is separate from RLS.
17. Run/author tests that attempt cross-workspace SELECT, INSERT, UPDATE, and DELETE, and prove access is denied.

Use the current Supabase security guidance, not memory or copied stale policy recipes.

# I. Core feature implementation

## 1. Dashboard

Implement the reference composition:

**Top header:** FlowSpace logo/brand pill; Dashboard, Projects, Tasks, Team, Settings pills; search; notifications; inbox/activity; profile menu; workspace switcher where appropriate.

**Workspace header:** selected workspace name, short description, member avatar stack/count, Invite action, overflow menu, Integrations entry.

**Left column:**
- Projects card with a few recent/active workspace projects.
- Create Project dialog/form.
- “See all” route.
- Project templates or recent project shortcuts instead of cross-tenant recommendations.
- Team subsection with real member avatars/names/roles and “See all.”

**Center column:**
- Task Completed chart with a date-range selector.
- Actual best-result or other useful metric only if defined from database data.
- Download report action that produces a real CSV file.
- Lavender Average Time Spent metric based on actual time entries; show an empty state when there are none.
- Dark Upcoming Event card based on the next real workspace event, with date/time and a working create-event action.

**Right column:**
- My Task card displaying tasks assigned to the signed-in user.
- Today/date navigation and Day/Week view.
- Hourly timeline with task bars positioned by saved start/end timestamps.
- Task title/status/progress where meaningful.
- Add New task action.
- Project status summary cards using real project counts.

Use actual workspace timezone semantics. On initial use, show friendly empty states with create actions, not hard-coded statistics.

## 2. Projects

- Project directory and project detail page.
- Create/edit/archive/restore/delete with proper role checks.
- Name, description, color, status, start/due dates, created metadata.
- Show project tasks and completion/progress calculation.
- Confirm destructive actions.

## 3. Tasks

- Kanban board and list view; timeline/day/week scheduling is required.
- Create/edit/delete/archive tasks.
- Change status and priority.
- Assign/reassign only to workspace members.
- Set dates, estimates, progress, and project association.
- Task detail panel/dialog with description, activity/comments, and time tracking.
- Kanban drag/drop supports keyboard as well as pointer/touch interaction.
- Every update persists to Supabase and is reflected in authorized real-time subscribers.

## 4. Team

- Member directory, avatar/initials, display name, role, join date.
- Invite, copy link, revoke invite, change role, remove member, transfer ownership where authorized.
- Prevent removal/demotion of the last owner.
- Respect the current workspace role on both frontend and backend.

## 5. Events

- CRUD for workspace events.
- Title, description, start/end, timezone, optional project.
- Validate start before end.
- Upcoming events appear on the dashboard.

## 6. Time tracking

- Start/stop a timer for a task and/or add manual time entries.
- Prevent negative durations and invalid overlapping active timers unless intentionally supported.
- Show actual time totals and document average-time calculation.

## 7. Notifications/activity

- In-app notification inbox.
- Read/unread, mark all read.
- Meaningful assignment/comment/invitation/status/event notifications.
- Real-time updates for relevant records.
- Inbox icon may route to the activity/notification panel; do not build a full DM chat product in this release.

## 8. Search and exports

- Search projects, tasks, and members within current workspace only.
- CSV export for relevant project/task/time reports.
- Escape CSV quotes, commas, and line breaks correctly.
- Make filenames and report periods clear.

## 9. Settings and data controls

- Profile settings (name, avatar, timezone).
- Workspace settings (name, description, timezone, slug where safely editable).
- Owner-only workspace deletion/ownership transfer.
- Account deletion and personal data export where feasible, implemented securely.
- Ensure deleting the account cannot silently strand a workspace without an ownership decision.

## 10. Integrations

Preserve the “Integrate” entry point visually. Only show integrations as connected when a real authorization and connection is implemented. For the first release, a clearly labelled “Coming soon” directory is acceptable. Never fake Slack/Figma connection state.

# J. Analytics definitions — be truthful

- Task Completed = tasks with `completed_at` inside the selected reporting window (document how reopened tasks count).
- Average Time Spent = use a clear, documented calculation from real time entries; do not display a hard-coded sample metric.
- Project status counts = count records grouped by project status.
- Project progress = choose one formula (e.g. completed non-cancelled tasks / all non-cancelled tasks) and use it consistently.
- Task progress percentage must be persisted or honestly derived; do not invent precision.
- Use consistent timezone-aware date boundaries.

# K. Real-time behavior

Use Supabase Realtime for useful shared updates such as task, project, membership, event, and notification changes.

- Scope subscriptions to the current workspace and relevant data.
- Clean subscriptions up on unmount, user change, and workspace switch.
- Re-fetch authoritative data after reconnect so missed events are recovered.
- Handle errors/reconnect states.
- Optimistic UI must roll back or reconcile when a mutation fails.
- Do not create global overbroad subscriptions or unnecessary presence/broadcast traffic.

# L. Public landing and required route experience

Build a public marketing page with original FlowSpace branding, a concise explanation of the product, feature highlights, and clear Sign In / Get Started actions. Do not invent customer testimonials, fake user counts, or unsupported security claims.

Include:

- `/`
- `/login`
- `/signup`
- `/forgot-password`
- `/reset-password`
- `/auth/callback` as required by the chosen flow
- `/invite/:token`
- `/privacy`
- `/terms`

Protected application routes can follow this structure (adapt if necessary):

- `/app` — workspace resolver/redirect.
- `/app/:workspaceSlug/dashboard`
- `/app/:workspaceSlug/projects`
- `/app/:workspaceSlug/projects/:projectId`
- `/app/:workspaceSlug/tasks`
- `/app/:workspaceSlug/team`
- `/app/:workspaceSlug/events`
- `/app/:workspaceSlug/analytics`
- `/app/:workspaceSlug/integrations`
- `/app/:workspaceSlug/settings`
- `/app/profile`

# M. Responsive/accessibility/UX requirements

Desktop is the primary target: reproduce the three-column dashboard at around 1440 × 1024. Tablet can use two columns. Mobile should use compact navigation and stacked cards; keep timeline horizontal scrolling inside its own card rather than causing full-page overflow.

Provide:

- Semantic HTML and correct heading hierarchy.
- Keyboard-visible focus.
- Accessible names for icon buttons.
- Proper form labels and validation feedback.
- Keyboard-capable menus, dialogs, selects, date controls, and Kanban movement.
- Sufficient contrast and status labels that do not rely on color alone.
- Reduced-motion support.
- Loading, skeleton, empty, error, offline/reconnecting, and success states.
- Confirmation for destructive actions.
- No inert buttons, broken links, lorem ipsum, or fake connected-state badges.

# N. Hosting and free-tier constraints

Suggested initial deployment:

- Cloudflare Pages for the static Vite frontend.
- Supabase for database, Auth, RLS, Realtime, and optional Edge Functions/Storage.
- GitHub for repository and automatic deployment.

Current limits must be rechecked before implementation and launch. As of the planning date, Supabase Free advertises 50,000 MAU, 500 MB database, 5 GB egress, 1 GB file storage, and it can pause after one week of low activity. Free has no automatic backups. Supabase Realtime Free currently lists 200 concurrent connections and 100 messages/second. Cloudflare Pages Free currently lists 500 builds per month, 20,000 files/site, and 25 MiB per static asset. These quotas can change and are not an uptime guarantee.

The Supabase built-in email provider is unsuitable for public sign-up verification because it only delivers to team-authorized addresses and currently has a two-email/hour limit. Custom SMTP is a public-launch prerequisite.

Do not promise that FlowSpace will remain free at any scale. Design it to start on free tiers and be upgradeable. Explain the difference between a free demo/pilot and a dependable public production service.

Frontend environment file `.env.example` should contain placeholders only:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Follow current Supabase key guidance. Never put service-role/secret keys in the Vite client environment. Never commit `.env.local`, credentials, tokens, or real secrets.

# O. Implementation process — execute, do not just describe

## Phase 0 — Repository and environment inspection

1. Inspect current working directory, files, package manager, scripts, existing components, and available tools.
2. Inspect the screenshot/reference asset if available.
3. Identify existing work that must be preserved. Do not overwrite existing source/configuration blindly.
4. Check Node/npm and Supabase CLI versions if installed. Use `--help` to discover commands.
5. Write a short implementation plan in `docs/implementation-plan.md`, then continue immediately with implementation.

## Phase 1 — Foundation and design system

- Set up or refine React/Vite/TypeScript.
- Establish routes, providers, typed Supabase client, auth/session state, query/cache setup, error boundaries, design tokens, typography, icons, buttons, inputs, dialogs, menus, cards, avatar, and toast patterns.
- Build the responsive application shell and high-fidelity dashboard layout using the reference.
- Use realistic local-only preview data if needed for visual work, clearly separated from production data access.

## Phase 2 — Supabase schema and security

- Create versioned migrations for the data model.
- Add constraints, relationships, indexes, and RLS policies.
- Add trusted Edge Functions for privileged flows as required.
- Generate/maintain database TypeScript types if supported by the chosen workflow.
- Add SQL/RLS tests, including negative cross-tenant tests.
- Document local Supabase and hosted project setup.

## Phase 3 — Auth, onboarding, tenancy

- Implement registration, verification, login/logout, reset, profile setup.
- Implement workspace creation and switching.
- Implement roles and membership.
- Implement secure invite create/copy/accept/expire/revoke workflow.
- Ensure RLS is the authoritative access control.

## Phase 4 — Projects and tasks

- Implement project CRUD/details.
- Implement task CRUD, assignments, statuses, priorities, comments, Kanban, list view, and timeline.
- Implement validation and realtime updates.

## Phase 5 — Dashboard and collaboration modules

- Connect every dashboard card to real data.
- Implement analytics, events, time tracking, notifications, search, reports, team settings, profile settings, and the integration directory.
- Add empty/loading/error states and responsive behaviors.

## Phase 6 — Quality, security review, documentation

- Run formatting, lint, typecheck, tests, and production build.
- Run E2E flows where the environment permits.
- Test role access and cross-workspace isolation.
- Review the browser bundle for leaked secret strings/keys.
- Run Supabase advisors/security review where available.
- Fix all errors found; do not stop at the first build failure.
- Write complete README and docs for environment, Supabase setup, SMTP, local development, database migrations, tests, Cloudflare deployment, backups, provider limitations, and launch checklist.

# P. Engineering standards

- TypeScript strictness should be enabled where feasible; avoid `any` unless justified and localized.
- Keep components small and feature-oriented.
- Separate UI components from data-access logic and domain calculations.
- Use reusable validation schemas and typed API/data boundaries.
- Do not place all application logic in one component or one giant context.
- Make error handling explicit; do not swallow failed requests.
- Use accessible components and semantic HTML.
- Avoid over-fetching and global Realtime subscriptions.
- Use migrations as the database source of truth.
- Commit a package lockfile.
- No secrets in code, git history, logs, or client bundles.
- No fake backend, fake persistence, static dashboard metrics, or nonfunctional “success” buttons in the real application.
- If external credentials are unavailable, build the integration/configuration path, `.env.example`, and clear setup instructions. Do not invent credentials or claim the hosted integration works.
- If an external operation could overwrite or delete user data, inspect and ask before doing it.
- Do not deploy to a real account or make irreversible hosted changes without the necessary credentials and explicit authorization. You may prepare all deployment config and commands.

# Q. Required repository deliverables

At minimum, produce:

- A complete React/Vite/TypeScript application.
- High-fidelity FlowSpace dashboard and all MVP pages.
- Supabase migrations for schema and RLS.
- Required Edge Functions for secure privileged flows.
- `.env.example` (placeholders only).
- `README.md`.
- `docs/product-brief.md` (copy the detailed project brief here if it is available in the repository).
- `docs/architecture.md`.
- `docs/database.md`.
- `docs/security-and-rls.md`.
- `docs/environment-variables.md`.
- `docs/smtp-setup.md`.
- `docs/deployment.md`.
- `docs/testing.md`.
- `docs/launch-checklist.md`.
- Useful tests and local development seed data kept separate from production.
- Cloudflare Pages deployment configuration as required by current official docs.

# R. Definition of done

Do not call the task complete until the following have been addressed:

## Product and visual

- FlowSpace branding is original.
- Desktop dashboard closely follows the supplied reference at 1440 × 1024.
- Three-column dashboard structure is present and polished.
- Responsive tablet/mobile layouts work without page-level horizontal overflow.
- Key navigation and dashboard controls work.

## Real end-to-end functionality

- User can register, verify, sign in, sign out, and reset password (SMTP/provider setup may remain a clearly documented external prerequisite).
- User can create a workspace and switch workspaces.
- Owner can create an invitation and a second account can join the right workspace.
- User can create/edit/archive a project.
- User can create/assign/update a task and move it on the board.
- User can add comments and time entries.
- Dashboard chart, event, task timeline, time-spent metrics, and counts use actual data.
- A second authorized member sees shared updates.
- Search and CSV export work.
- Viewer is read-only.

## Security

- RLS enabled for every exposed app table.
- Cross-workspace read/write/delete attempts are tested and denied.
- No client-side service-role/secret key.
- Invitation tokens are hashed, single-use, expiring, and protected.
- Unauthorized role changes and ownership actions are blocked server-side.

## Engineering

Run the actual equivalent repository commands for:

- formatting or format check,
- lint,
- TypeScript typecheck,
- unit/component tests,
- integration/RLS tests where available,
- E2E tests where environment permits,
- production build.

Fix failures. At the end, report exactly:

1. What was implemented.
2. Important architecture/database/security decisions.
3. Commands executed and which passed/failed.
4. Which real integrations require credentials or dashboard configuration.
5. Exact local start commands.
6. Exact deployment steps.
7. Known limitations and remaining work.

Never claim a test passed unless it was run and passed. Never claim deployment succeeded unless the deployed URL was actually verified.

# S. How to work when credentials or time are limited

Do not stop because no Supabase credentials are present. Build the code, migrations, tests, and setup documentation. If the repository can run Supabase locally, use the documented local workflow; if not, make the app fail gracefully with a clear environment/configuration screen rather than crashing. Keep local preview/demo data isolated from production and clearly label it.

Prioritize a secure, complete MVP over superficial implementation of every phase-two idea. Do not remove the multi-tenant architecture, RLS, authentication, project/task workflows, or the screenshot's dashboard composition to save time. If work must be divided across context windows, maintain `docs/implementation-status.md` with completed files, commands, issues, and the precise next task. Continue implementation as far as the current session allows.

Do not ask the user a long list of questions. Make reasonable defaults from this specification. Ask only when a missing credential or an irreversible choice truly blocks the next operation.

**Now inspect the repository and begin building FlowSpace.**

## MASTER PROMPT — END

// Slide content, camera shots and speaker notes.
//
// shot.type:
//   'free'   — explicit camera position/target (world units; the desk top is y = 0)
//   'screen' — frame the monitor screen, leaving room for the text card on `side`
//              (region = [x0, y0, x1, y1] in screen UV, 0..1, origin bottom-left)
//   'phone'  — frame the phone screen
// screen / phone: which capture each device shows. extras: 3D set pieces to fade in.

export const PRESENTER = 'Khalid Rahman Hanify';
export const TEAM = ['Mohammad Sameer Azamy', 'Lemar Ahmad Noori'];
export const DEFAULT_LIVE_URL = 'https://flowspace.netlify.app';

export const slides = [
  {
    id: 'title',
    section: 'Introduction',
    layout: 'title',
    side: 'left',
    shot: { type: 'free', pos: [2.2, 2.0, 5.6], target: [-1.55, 0.95, -0.2], orbit: true },
    screen: 'landing',
    phone: 'mobile',
    bloom: 0.45,
    notes:
      'Good morning everyone. I am Khalid Rahman Hanify, and together with Mohammad Sameer Azamy and Lemar Ahmad Noori we built FlowSpace — a project and team collaboration web app. Everything you see on this desk is rendered live in 3D in the browser, and the screens show the real application.',
  },
  {
    id: 'team',
    section: 'Introduction',
    layout: 'bottom',
    kicker: 'The team',
    title: 'Three people, one product.',
    lead: 'Designed, built and tested together for the Web Technologies course at Kardan University.',
    shot: { type: 'free', pos: [0, 1.85, 5.0], target: [0, 1.5, 0.4] },
    screen: 'landing',
    extras: ['team'],
    bloom: 0.3,
    notes:
      'Introduce the team: Mohammad Sameer Azamy, Lemar Ahmad Noori and myself. I will present today on behalf of all three of us.',
  },
  {
    id: 'problem',
    section: 'Why FlowSpace',
    kicker: 'The problem',
    title: 'Small teams juggle too many tools.',
    lead: 'Tasks live in one app, the schedule in another, updates in chat and reports in spreadsheets.',
    bullets: [
      'Nobody has one clear picture of who is doing what, and when',
      'Copying data between tools wastes time and goes out of date',
      'Several teams sharing a tool must never see each other’s data',
    ],
    side: 'left',
    shot: { type: 'free', pos: [-0.75, 1.75, 4.9], target: [-0.85, 1.5, 0.1] },
    screen: 'landing',
    extras: ['tools'],
    bloom: 0.35,
    notes:
      'Start with the pain: student groups and small teams spread their work across many tools. Point at the floating tiles — tasks, calendar, chat, spreadsheets, email, docs. The key questions are: who is doing what, by when, and is our data private from other teams?',
  },
  {
    id: 'solution',
    section: 'Why FlowSpace',
    kicker: 'Our solution',
    title: 'One calm workspace for the whole team.',
    lead: 'FlowSpace brings projects, tasks, an hourly timeline, events, time tracking and analytics into a single place.',
    bullets: [
      'Free to use, runs in any modern browser',
      'One account, many private workspaces',
      'Live updates when teammates change something',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.86 },
    screen: 'landing',
    extras: ['tools'],
    converge: true,
    bloom: 0.2,
    notes:
      'Watch the tiles fly into the monitor: FlowSpace replaces that patchwork. This is our public landing page. Anyone can sign up for free, create workspaces and invite their team.',
  },
  {
    id: 'dashboard',
    section: 'Product tour',
    kicker: 'Dashboard',
    title: 'Everything important, on one screen.',
    lead: 'A three-column dashboard built from the workspace’s real data.',
    bullets: [
      'Left — projects and the team',
      'Centre — tasks completed, average time spent, next event',
      'Right — my tasks on an hourly timeline',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.9 },
    screen: 'dashboard',
    bloom: 0,
    notes:
      'This is the heart of the app. Every number comes from the database: the completion chart counts tasks by their completion time, the average time comes from real time entries, and the bottom cards count projects by status. If a workspace is empty, it shows helpful empty states instead of fake numbers.',
  },
  {
    id: 'timeline',
    section: 'Product tour',
    kicker: 'My Task timeline',
    title: 'Plan the day hour by hour.',
    lead: 'Tasks are placed by their saved start and due times, in your own timezone.',
    bullets: [
      'Dashed line marks the current time',
      'Colour and a text label show status — never colour alone',
      'Click a bar for details, or switch to the week view',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.92, region: [0.53, 0.0, 0.96, 0.66] },
    screen: 'timeline-popover',
    bloom: 0,
    notes:
      'Zooming into the right column: each bar is one of my tasks. Lime is in progress, lavender is in review, dark is completed, hatched grey is cancelled. Clicking a bar opens this small menu with See details and Delete task.',
  },
  {
    id: 'task-detail',
    section: 'Product tour',
    kicker: 'Task details',
    title: 'Comments, progress and time — in one place.',
    lead: 'Open any task to discuss it, update progress and track the time spent.',
    bullets: [
      'Start and stop a timer, or log time afterwards',
      'Comments notify the assignee and the creator',
      'Status and progress changes save instantly',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.9 },
    screen: 'task-detail',
    bloom: 0,
    notes:
      'Inside a task: status, progress slider, dates, comments and time tracking. The database allows only one running timer per person and rejects negative or impossible durations.',
  },
  {
    id: 'board',
    section: 'Product tour',
    kicker: 'Tasks',
    title: 'Board, list and timeline views.',
    lead: 'Drag cards between columns — with the mouse, touch or the keyboard.',
    bullets: [
      'Changes appear instantly and roll back if the server refuses',
      'Filter by project, person or priority',
      'Export the filtered tasks as a CSV file',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.9 },
    screen: 'board',
    bloom: 0,
    notes:
      'The Kanban board is keyboard-accessible: focus a card, press Space, use the arrows, press Space again. Updates are optimistic — the card moves immediately — and if the database rejects the change, for example for a read-only viewer, it moves back and shows an error.',
  },
  {
    id: 'projects',
    section: 'Product tour',
    kicker: 'Projects',
    title: 'Projects with honest progress.',
    lead: 'Progress = completed tasks ÷ all tasks that are not cancelled.',
    bullets: [
      'Status: in progress, under review, on hold, completed',
      'Archive and restore instead of deleting',
      'Each project has its own tasks, events and activity',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.9 },
    screen: 'project-detail',
    bloom: 0,
    notes:
      'Projects group tasks and events. We chose one clear progress formula and show it on screen so users know exactly how the percentage is calculated.',
  },
  {
    id: 'team-roles',
    section: 'Collaboration',
    kicker: 'Workspaces & roles',
    title: 'Invite your team — safely.',
    lead: 'Four roles: Owner, Admin, Member and Viewer.',
    bullets: [
      'Invitation links are single-use and expire',
      'Only a hash of each link is stored',
      'Nobody can give themselves a higher role',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.9 },
    screen: 'invite',
    bloom: 0,
    notes:
      'An admin creates an invitation link, optionally tied to one email address. The link is shown once — the database only keeps a SHA-256 hash, so even someone reading the database cannot use it. Owners can transfer ownership; the last owner can never be removed by accident.',
  },
  {
    id: 'insights',
    section: 'Collaboration',
    kicker: 'Analytics',
    title: 'Honest numbers, real records.',
    lead: 'Every chart is calculated from saved data — never sample figures.',
    bullets: [
      'Tasks completed per week, month or year',
      'Average time per tracked day and hours per person',
      'CSV exports that open correctly in Excel',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.9 },
    screen: 'analytics',
    bloom: 0,
    notes:
      'We documented the exact definition of every metric. For example, if a completed task is reopened, it leaves the completed count until it is finished again. Exports also protect against spreadsheet formula injection.',
  },
  {
    id: 'realtime',
    section: 'Collaboration',
    kicker: 'Live collaboration',
    title: 'See changes as they happen.',
    lead: 'When a teammate moves a task or comments, your screen updates — no refresh needed.',
    bullets: [
      'Notifications for assignments, comments and status changes',
      'An activity inbox for the whole workspace',
      'Search everything with Ctrl + K',
    ],
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.9 },
    screen: 'notifications',
    bloom: 0,
    notes:
      'Realtime subscriptions are limited to the workspace you have open, and the database checks permissions for every event. If the connection drops, the app shows a reconnecting banner and reloads the data when it comes back.',
  },
  {
    id: 'mobile',
    section: 'Collaboration',
    kicker: 'Responsive',
    title: 'Works on every screen.',
    lead: 'Three columns on desktop, two on tablets, one on phones.',
    bullets: [
      'The timeline scrolls inside its own card on small screens',
      'Touch-friendly controls and a compact menu',
      'Tested automatically on desktop and mobile sizes',
    ],
    side: 'left',
    shot: { type: 'phone', side: 'left', fill: 0.5 },
    screen: 'dashboard',
    phone: 'mobile',
    bloom: 0,
    notes:
      'The same app on a phone. Our browser tests run every flow twice: once at 1440 by 1024 desktop size and once on a mobile phone size.',
  },
  {
    id: 'architecture',
    section: 'How it works',
    layout: 'bottom',
    kicker: 'Architecture',
    title: 'A React app on top of Supabase.',
    lead: 'The browser talks directly to Supabase; the database itself decides what each user may see.',
    shot: { type: 'free', pos: [0.1, 2.05, 7.6], target: [0.1, 1.5, 0.45] },
    screen: 'dashboard',
    extras: ['architecture'],
    bloom: 0.8,
    notes:
      'Netlify serves the React app. The app signs users in with Supabase Auth, reads and writes data through the Data API, and receives live changes through Realtime. All of it ends in PostgreSQL, where Row Level Security checks every row. One Edge Function handles account deletion, because it needs a secret key that must never be in the browser.',
  },
  {
    id: 'security',
    section: 'How it works',
    kicker: 'Security',
    title: 'Privacy enforced by the database.',
    lead: 'Hiding a button is not security — every rule is checked in PostgreSQL.',
    bullets: [
      'Row Level Security on every table',
      'Role changes only through checked database functions',
      'Workspaces can never reference each other’s data',
      'Secret keys never reach the browser',
    ],
    side: 'left',
    shot: { type: 'free', pos: [0.55, 1.5, 3.3], target: [0.95, 1.25, 0.2] },
    screen: 'team',
    extras: ['lock'],
    bloom: 0.5,
    notes:
      'This is the part we are most proud of. Even if someone bypasses the interface and calls the API directly with another workspace’s ID, PostgreSQL returns nothing. Composite foreign keys even stop a task from pointing to a project or person in a different workspace.',
  },
  {
    id: 'stack',
    section: 'How it works',
    layout: 'bottom',
    kicker: 'Tech stack',
    title: 'Modern, typed and tested.',
    lead: 'React 19, TypeScript, Vite and Tailwind CSS on the front end; Supabase and PostgreSQL behind it.',
    shot: { type: 'free', pos: [0, 2.7, 7.4], target: [0, 0.85, -0.4] },
    screen: 'dashboard',
    extras: ['stack'],
    bloom: 0.45,
    notes:
      'A quick tour of the tools: TanStack Query for server data, React Router for pages, Recharts for charts, dnd-kit for drag and drop, Zod for validation, Vitest and Playwright for tests, and Netlify for hosting.',
  },
  {
    id: 'quality',
    section: 'How it works',
    kicker: 'Quality',
    title: 'Tested, not just built.',
    lead: 'Automated tests run on every change.',
    stats: [
      {
        value: 106,
        label: 'database security checks',
        sub: 'incl. attempts to read, change and delete another workspace’s data',
      },
      { value: 33, label: 'unit & component tests', sub: 'analytics, time zones, CSV, validation' },
      { value: 16, label: 'browser tests', sub: 'desktop and mobile' },
    ],
    side: 'right',
    shot: { type: 'free', pos: [-3.0, 1.35, 2.7], target: [-0.35, 0.9, -0.35] },
    screen: 'analytics',
    bloom: 0.35,
    notes:
      'Our security test suite signs in as different users and tries to break the rules: reading another team’s tasks, promoting yourself to admin, reusing an invitation. All 106 checks pass. We also check formatting, linting, types and the production build.',
  },
  {
    id: 'demo',
    section: 'Demo',
    kicker: 'Live demo',
    title: 'Let’s see it in action.',
    lead: 'Press D for the guided screen tour, or open the live site.',
    demoCta: true,
    side: 'left',
    shot: { type: 'screen', side: 'left', fill: 0.88 },
    screen: 'dashboard',
    bloom: 0,
    notes:
      'Demo time. Option 1: press D to walk through every screen on this monitor (works offline). Option 2: click "Open live site" to show the real deployed app. Suggested live flow: dashboard → open a task → move it on the board → team → invite.',
  },
  {
    id: 'next',
    section: 'Wrap-up',
    kicker: 'What we learned',
    title: 'Lessons and next steps.',
    bullets: [
      'Security belongs in the database, not only in the UI',
      'Dates need care — stored in UTC, shown in each user’s time zone',
      'Honest metrics build trust',
    ],
    next: [
      'Invitation emails',
      'File & avatar uploads',
      'Calendar sync',
      'Faster search for big teams',
    ],
    side: 'left',
    shot: { type: 'free', pos: [2.9, 1.25, 2.6], target: [0.55, 0.8, -0.3] },
    screen: 'events',
    bloom: 0.35,
    notes:
      'Share what we learned and what we would build next. Keep this short — about one minute.',
  },
  {
    id: 'thanks',
    section: 'Wrap-up',
    layout: 'thanks',
    side: 'left',
    shot: { type: 'free', pos: [1.4, 2.2, 5.8], target: [-1.75, 0.9, -0.25], orbit: true },
    screen: 'dashboard',
    phone: 'mobile',
    bloom: 0.45,
    notes:
      'Thank the audience and the instructor, then invite questions. Press D at any time to jump into the screen tour while answering.',
  },
];

/** Guided screen tour (press D). Order follows a natural demo flow. */
export const tour = [
  { key: 'landing', title: 'Landing page', text: 'Public home page with sign-up and sign-in.' },
  {
    key: 'dashboard',
    title: 'Dashboard',
    text: 'Projects, team, analytics, next event and the hourly timeline.',
  },
  {
    key: 'timeline-popover',
    title: 'Timeline actions',
    text: 'Click a bar to see details or delete the task.',
  },
  {
    key: 'task-detail',
    title: 'Task details',
    text: 'Status, progress, comments and time tracking.',
  },
  {
    key: 'board',
    title: 'Kanban board',
    text: 'Drag and drop between columns — mouse, touch or keyboard.',
  },
  { key: 'list', title: 'List view', text: 'Sortable table with inline status changes.' },
  {
    key: 'task-timeline',
    title: 'Timeline view',
    text: 'The whole team’s schedule by day or week.',
  },
  {
    key: 'projects',
    title: 'Projects',
    text: 'Status filters, progress bars, archive and restore.',
  },
  {
    key: 'project-detail',
    title: 'Project details',
    text: 'Tasks grouped by status, events and recent activity.',
  },
  { key: 'team', title: 'Team', text: 'Members, roles and pending invitations.' },
  { key: 'invite', title: 'Invitations', text: 'Single-use link, shown once, stored as a hash.' },
  { key: 'events', title: 'Events', text: 'Meetings and milestones with join links.' },
  {
    key: 'analytics',
    title: 'Analytics',
    text: 'Completion trends, hours per person, CSV exports.',
  },
  {
    key: 'notifications',
    title: 'Notifications',
    text: 'Assignments, comments and status changes.',
  },
  {
    key: 'search',
    title: 'Search',
    text: 'Ctrl + K searches projects, tasks and people in this workspace.',
  },
];

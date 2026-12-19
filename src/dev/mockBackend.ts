// DESIGN PREVIEW ONLY — never included in production builds.
//
// `npm run dev:preview` starts Vite in the `design-preview` mode. main.tsx then installs this
// in-browser fake of the Supabase REST/Auth endpoints so the UI can be reviewed and
// screenshotted without a backend. All data below is fictional sample data held in memory;
// nothing is persisted and nothing leaves the browser.

type Row = Record<string, unknown> & { id: string };

const BASE = (import.meta.env.VITE_SUPABASE_URL as string).replace(/\/$/, '');
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const now = new Date();
const iso = (d: Date) => d.toISOString();
const daysAgo = (n: number, h = 12) => {
  const d = new Date(now);
  d.setDate(d.getDate() - n);
  d.setHours(h, 0, 0, 0);
  return d;
};
const todayAt = (h: number, m = 0) => {
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d;
};
let seq = 0;
const uid = (p: string) => `${p}-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

const ME = '00000000-0000-4000-8000-00000000a001';
const WS = '00000000-0000-4000-8000-00000000b001';

const people = [
  [ME, 'Sana Rahimi', 'owner'],
  [uid('p'), 'Omar Haidari', 'admin'],
  [uid('p'), 'Lena Vogel', 'member'],
  [uid('p'), 'Kai Moreno', 'member'],
  [uid('p'), 'Mina Sato', 'member'],
  [uid('p'), 'Theo Laurent', 'viewer'],
  [uid('p'), 'Ava Patel', 'member'],
] as const;

const db: Record<string, Row[]> = {
  profiles: people.map(([id, name]) => ({
    id,
    display_name: name,
    avatar_url: null,
    timezone: tz,
    onboarded_at: iso(daysAgo(90)),
    created_at: iso(daysAgo(90)),
    updated_at: iso(daysAgo(2)),
  })),
  workspaces: [
    {
      id: WS,
      name: 'Studio North',
      slug: 'studio-north',
      description:
        'Plan any kind of project. Assign owners, set timelines and see where every project stands.',
      owner_id: ME,
      timezone: tz,
      created_at: iso(daysAgo(120)),
      updated_at: iso(daysAgo(3)),
    },
  ],
  workspace_members: people.map(([id, , role], i) => ({
    id: uid('m'),
    workspace_id: WS,
    user_id: id,
    role,
    joined_at: iso(daysAgo(120 - i * 9)),
  })),
  workspace_invitations: [
    {
      id: uid('i'),
      workspace_id: WS,
      email: 'new.teammate@example.com',
      role: 'member',
      token_hash: 'x',
      invited_by: ME,
      expires_at: iso(daysAgo(-5)),
      accepted_at: null,
      accepted_by: null,
      revoked_at: null,
      created_at: iso(daysAgo(1)),
    },
  ],
  projects: [],
  tasks: [],
  task_comments: [],
  events: [],
  time_entries: [],
  notifications: [],
  activity_logs: [],
};

const proj = (
  name: string,
  icon: string,
  color: string,
  status: string,
  daysOld: number,
  due?: number,
) => {
  const p = {
    id: uid('pr'),
    workspace_id: WS,
    name,
    description: `${name} — sample project for the design preview.`,
    color,
    icon,
    status,
    start_at: iso(daysAgo(daysOld)).slice(0, 10),
    due_at: due !== undefined ? iso(daysAgo(-due)).slice(0, 10) : null,
    created_by: ME,
    archived_at: null,
    created_at: iso(daysAgo(daysOld)),
    updated_at: iso(daysAgo(Math.max(0, daysOld - 40))),
  };
  db.projects.push(p);
  return p.id;
};
const pHero = proj('Brand Refresh', 'palette', 'lavender', 'in_progress', 40, 12);
const pGreen = proj('Greenleaf', 'leaf', 'lime', 'in_progress', 50, 20);
const pProduct = proj('Product design', 'layout', 'lavender', 'under_review', 60);
const pUx = proj('UI/UX audit', 'code', 'ink', 'completed', 80);
proj('Launch campaign', 'megaphone', 'coral', 'on_hold', 90);

const m = (i: number) => people[i][0];
const task = (t: Partial<Row> & { title: string }) => {
  const row = {
    id: uid('t'),
    workspace_id: WS,
    project_id: null,
    description: 'Sample task in the design preview.',
    status: 'todo',
    priority: 'medium',
    assignee_id: ME,
    created_by: m(1),
    start_at: null,
    due_at: null,
    estimated_minutes: null,
    progress: 0,
    position: seq,
    completed_at: null,
    archived_at: null,
    created_at: iso(daysAgo(10)),
    updated_at: iso(daysAgo(1)),
    ...t,
  };
  db.tasks.push(row);
  return row;
};

// Today's timeline for the signed-in user.
task({
  title: 'Wireframe UI',
  project_id: pHero,
  status: 'completed',
  progress: 100,
  start_at: iso(todayAt(10)),
  due_at: iso(todayAt(13)),
  completed_at: iso(todayAt(13)),
});
task({
  title: 'UI design',
  project_id: pGreen,
  status: 'in_progress',
  progress: 45,
  start_at: iso(todayAt(13)),
  due_at: iso(todayAt(17)),
  priority: 'high',
});
task({
  title: 'Motion design',
  project_id: pProduct,
  status: 'cancelled',
  progress: 10,
  start_at: iso(todayAt(9)),
  due_at: iso(todayAt(12, 30)),
});
task({
  title: 'App design',
  project_id: pProduct,
  status: 'review',
  progress: 80,
  start_at: iso(todayAt(14)),
  due_at: iso(todayAt(17)),
});
task({
  title: 'Write release notes',
  project_id: pGreen,
  due_at: iso(daysAgo(-2, 15)),
  priority: 'low',
});
task({
  title: 'Icon set exploration',
  project_id: pHero,
  status: 'in_progress',
  progress: 30,
  assignee_id: m(2),
  due_at: iso(daysAgo(-3)),
});
task({
  title: 'Usability test plan',
  project_id: pProduct,
  status: 'todo',
  assignee_id: m(3),
  due_at: iso(daysAgo(-4)),
});
task({
  title: 'Copy review',
  project_id: pGreen,
  status: 'review',
  progress: 70,
  assignee_id: m(4),
  due_at: iso(daysAgo(-1)),
});

// Completion history (drives the Task Completed chart).
const history = [6, 4, 9, 5, 7, 8, 3, 6, 10, 4, 7, 5, 8, 6, 9, 11, 5, 7];
history.forEach((n, i) => {
  for (let k = 0; k < n; k++) {
    const d = daysAgo(i * 9 + k, 11);
    task({
      title: `Archive cleanup ${i}-${k}`,
      project_id: pUx,
      status: 'completed',
      progress: 100,
      assignee_id: m(k % 6),
      completed_at: iso(d),
      created_at: iso(daysAgo(i * 9 + k + 5)),
    });
  }
});

db.events.push({
  id: uid('e'),
  workspace_id: WS,
  project_id: pGreen,
  title: 'Greenleaf client check-in',
  description: 'Weekly sync with the client.',
  start_at: iso(todayAt(16)),
  end_at: iso(todayAt(16, 30)),
  timezone: tz,
  meeting_url: 'https://meet.example.com/greenleaf',
  created_by: m(1),
  cancelled_at: null,
  created_at: iso(daysAgo(3)),
  updated_at: iso(daysAgo(3)),
});

// ~7h43m average per tracked person-day.
for (let d = 1; d <= 12; d++) {
  for (const who of [ME, m(1), m(2)]) {
    const start = daysAgo(d, 9);
    const mins = 420 + ((d * 7 + who.length) % 50);
    db.time_entries.push({
      id: uid('te'),
      workspace_id: WS,
      task_id: db.tasks[1].id,
      user_id: who,
      started_at: iso(start),
      ended_at: iso(new Date(start.getTime() + mins * 60000)),
      note: null,
      created_at: iso(start),
      updated_at: iso(start),
    });
  }
}

db.notifications.push({
  id: uid('n'),
  workspace_id: WS,
  recipient_id: ME,
  actor_id: m(1),
  type: 'task_assigned',
  entity_type: 'task',
  entity_id: db.tasks[1].id,
  message: 'assigned you "UI design"',
  read_at: null,
  created_at: iso(daysAgo(0, 8)),
});
db.activity_logs.push({
  id: uid('a'),
  workspace_id: WS,
  actor_id: m(2),
  action: 'task.status_changed',
  entity_type: 'task',
  entity_id: db.tasks[0].id,
  metadata: { title: 'Wireframe UI', from: 'review', to: 'completed' },
  created_at: iso(daysAgo(0, 13)),
});

// ---------------------------------------------------------------------------
// Minimal PostgREST emulation
// ---------------------------------------------------------------------------
function matches(row: Row, params: URLSearchParams) {
  for (const [key, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(key)) continue;
    const [op, ...rest] = raw.split('.');
    const val = rest.join('.');
    const cell = row[key];
    const s = cell === null || cell === undefined ? null : String(cell);
    switch (op) {
      case 'eq':
        if (s !== val) return false;
        break;
      case 'neq':
        if (s === val) return false;
        break;
      case 'is':
        if (val === 'null' ? cell !== null && cell !== undefined : cell === null) return false;
        break;
      case 'gte':
        if (s === null || s < val) return false;
        break;
      case 'lte':
        if (s === null || s > val) return false;
        break;
      case 'gt':
        if (s === null || s <= val) return false;
        break;
      case 'lt':
        if (s === null || s >= val) return false;
        break;
      case 'in': {
        const list = val
          .replace(/^\(|\)$/g, '')
          .split(',')
          .map((x) => x.replace(/^"|"$/g, ''));
        if (s === null || !list.includes(s)) return false;
        break;
      }
    }
  }
  return true;
}

function respond(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function rpc(name: string, args: Record<string, unknown>) {
  switch (name) {
    case 'workspace_member_emails':
      return respond(
        people.map(([id, n]) => ({
          user_id: id,
          email: `${n.split(' ')[0].toLowerCase()}@example.com`,
        })),
      );
    case 'owned_workspaces':
      return respond([
        { id: WS, name: 'Studio North', slug: 'studio-north', member_count: people.length },
      ]);
    case 'create_invitation':
      return respond([
        { invitation_id: uid('i'), token: 'preview'.padEnd(64, '0'), expires_at: iso(daysAgo(-7)) },
      ]);
    case 'get_invitation':
      return respond([
        {
          status: 'invalid',
          workspace_name: null,
          workspace_slug: null,
          role: null,
          inviter_name: null,
          expires_at: null,
          email_hint: null,
          email_matches: false,
          already_member: false,
        },
      ]);
    default:
      void args;
      return respond(undefined, 204);
  }
}

function applyTaskRules(row: Row) {
  if (row.status === 'completed') {
    row.completed_at = row.completed_at ?? iso(new Date());
    row.progress = 100;
  } else row.completed_at = null;
}

async function handle(url: URL, method: string, headers: Headers, bodyText: string | null) {
  const path = url.pathname;
  if (path.startsWith('/auth/v1/user')) return respond(session.user);
  if (path.startsWith('/auth/v1/logout')) return respond(undefined, 204);
  if (path.startsWith('/auth/v1/'))
    return respond({ error: 'Preview mode: auth is simulated' }, 400);
  // Design preview has no storage: keep the pasted link as-is.
  if (path === '/functions/v1/mirror-image')
    return respond({ url: (JSON.parse(bodyText ?? '{}') as { url?: string }).url ?? null });
  if (path.startsWith('/functions/v1/'))
    return respond({ error: 'Not available in design preview.' }, 400);
  if (path.startsWith('/rest/v1/rpc/'))
    return rpc(path.slice('/rest/v1/rpc/'.length), bodyText ? JSON.parse(bodyText) : {});
  if (!path.startsWith('/rest/v1/')) return respond({ message: 'not found' }, 404);

  const table = path.slice('/rest/v1/'.length);
  const rows = (db[table] ??= []);
  const params = url.searchParams;
  const single = (headers.get('Accept') ?? '').includes('vnd.pgrst.object');
  const prefer = headers.get('Prefer') ?? '';

  if (method === 'GET' || method === 'HEAD') {
    let out = rows.filter((r) => matches(r, params));
    const order = params.get('order');
    if (order) {
      const [col, dir] = order.split(',')[0].split('.');
      out = [...out].sort(
        (a, b) =>
          String(a[col] ?? '').localeCompare(String(b[col] ?? '')) * (dir === 'desc' ? -1 : 1),
      );
    }
    const limit = Number(params.get('limit') ?? 0);
    if (limit) out = out.slice(0, limit);
    if (single)
      return out[0] ? respond(out[0]) : respond({ code: 'PGRST116', message: 'no rows' }, 406);
    return respond(out, 200, { 'Content-Range': `0-${Math.max(0, out.length - 1)}/${out.length}` });
  }

  if (method === 'POST') {
    const input = JSON.parse(bodyText ?? '{}');
    const list = (Array.isArray(input) ? input : [input]).map((r: Row) => {
      const row = {
        created_at: iso(new Date()),
        updated_at: iso(new Date()),
        ...r,
        id: r.id ?? uid('x'),
      } as Row;
      if (table === 'tasks') {
        row.progress ??= 0;
        row.position ??= seq;
        row.completed_at ??= null;
        row.archived_at ??= null;
        applyTaskRules(row);
      }
      if (table === 'projects') row.archived_at ??= null;
      if (table === 'events') row.cancelled_at ??= null;
      rows.push(row);
      return row;
    });
    if (!prefer.includes('return=representation')) return respond(undefined, 201);
    return single ? respond(list[0], 201) : respond(list, 201);
  }

  if (method === 'PATCH') {
    const patch = JSON.parse(bodyText ?? '{}');
    const hit = rows.filter((r) => matches(r, params));
    hit.forEach((r) => {
      const statusChanged = 'status' in patch && patch.status !== r.status;
      Object.assign(r, patch, { updated_at: iso(new Date()) });
      if (table === 'tasks' && statusChanged) {
        r.completed_at = null;
        applyTaskRules(r);
      }
    });
    if (!prefer.includes('return=representation')) return respond(undefined, 204);
    return single
      ? hit[0]
        ? respond(hit[0])
        : respond({ code: 'PGRST116', message: 'no rows' }, 406)
      : respond(hit);
  }

  if (method === 'DELETE') {
    const keep = rows.filter((r) => !matches(r, params));
    const n = rows.length - keep.length;
    db[table] = keep;
    return respond(undefined, 204, { 'Content-Range': `*/${n}` });
  }
  return respond({ message: 'unsupported' }, 405);
}

const expires = Math.floor(Date.now() / 1000) + 3600 * 24 * 365;
const b64 = (o: unknown) =>
  btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const session = {
  access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, role: 'authenticated', exp: expires })}.preview`,
  refresh_token: 'preview-refresh',
  token_type: 'bearer',
  expires_in: 3600 * 24 * 365,
  expires_at: expires,
  user: {
    id: ME,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'sana@example.com',
    email_confirmed_at: iso(daysAgo(90)),
    app_metadata: { provider: 'email' },
    user_metadata: {},
    created_at: iso(daysAgo(90)),
  },
};

export function installMockBackend() {
  const ref = new URL(BASE).hostname.split('.')[0];
  localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(session));
  localStorage.setItem('flowspace:last-workspace', JSON.stringify('studio-north'));

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : null;
    const url = new URL(req ? req.url : String(input));
    if (!url.href.startsWith(BASE)) return realFetch(input, init);
    const method = (init?.method ?? req?.method ?? 'GET').toUpperCase();
    const headers = new Headers(init?.headers ?? req?.headers);
    const body = typeof init?.body === 'string' ? init.body : req ? await req.text() : null;
    await new Promise((r) => setTimeout(r, 60));
    return handle(url, method, headers, body);
  };
}

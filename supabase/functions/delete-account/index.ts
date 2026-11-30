// delete-account: permanently deletes the *calling* user's auth account.
//
// Security model
//  - The caller is identified only from their own access token (Authorization: Bearer <jwt>),
//    verified by Supabase Auth via getUser(). No user id is ever accepted from the body.
//  - Refuses while the user still owns any workspace (DB also enforces this with an
//    ON DELETE RESTRICT foreign key), so no workspace is left without an owner.
//  - The admin client uses the project's secret key, which exists only in the Edge Function
//    runtime environment — never in the browser bundle.
//
// Deploy: npx supabase functions deploy delete-account   (see docs/deployment.md)
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function cors(origin: string | null): Record<string, string> {
  const allow =
    origin && (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin)) ? origin : '';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(origin) },
  });
}

/** New-style secret key (SUPABASE_SECRET_KEYS JSON) with fallback to the legacy service role. */
function secretKey(): string {
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, string>;
      if (keys.default) return keys.default;
      const first = Object.values(keys)[0];
      if (first) return first;
    } catch {
      /* fall through */
    }
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!legacy) throw new Error('No secret key available to the function');
  return legacy;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(origin) });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin);

  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return json({ error: 'Not signed in.' }, 401, origin);

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user)
    return json({ error: 'Your session is invalid. Sign in again.' }, 401, origin);
  const userId = userData.user.id;

  const { data: owned, error: ownedErr } = await admin
    .from('workspaces')
    .select('id, name')
    .eq('owner_id', userId);
  if (ownedErr) return json({ error: 'Could not check workspace ownership.' }, 500, origin);
  if (owned && owned.length > 0) {
    return json(
      {
        error: `Transfer ownership of or delete these workspaces first: ${owned.map((w) => w.name).join(', ')}`,
      },
      409,
      origin,
    );
  }

  // Deleting the auth user cascades to profiles and memberships (see migrations).
  const { error: delErr } = await admin.auth.admin.deleteUser(userId);
  if (delErr)
    return json({ error: 'Account deletion failed. Please try again later.' }, 500, origin);

  return json({ ok: true }, 200, origin);
});

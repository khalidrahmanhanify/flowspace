// mirror-image: copies an image the user pasted as a link into FlowSpace's own storage.
//
// Why: links to images on other sites break all the time (hotlink protection, expiring CDN
// URLs, the image being deleted, the site being blocked). Keeping our own copy in the public
// `avatars` bucket means the picture keeps loading no matter what happens to the source.
//
// Security model
//  - Caller is identified only from their access token; files go under `<their user id>/`.
//  - Only https URLs on public hostnames; IP literals and internal names are refused, and each
//    redirect hop is re-checked (max 3).
//  - Downloads are capped (5 MB, 10 s) and must really be PNG/JPEG/GIF/WebP/AVIF by their magic
//    bytes. SVG is refused because it can carry script.
//
// Deploy: npx supabase functions deploy mirror-image --remote --use-api --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'avatars';
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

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

class UserError extends Error {}

function checkUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new UserError('That doesn’t look like a valid link.');
  }
  if (u.protocol !== 'https:') throw new UserError('Use an https:// image link.');
  if (u.username || u.password)
    throw new UserError('Links with a username or password aren’t allowed.');
  const host = u.hostname.toLowerCase();
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
  if (
    isIp ||
    !host.includes('.') ||
    host === 'localhost' ||
    /\.(local|localhost|internal|lan|home|corp|intranet)$/.test(host) ||
    (u.port && u.port !== '443')
  )
    throw new UserError('That image host isn’t allowed. Use a public https:// image link.');
  return u;
}

function sniff(b: Uint8Array): { mime: string; ext: string } | null {
  const at = (i: number, ...xs: number[]) => xs.every((x, j) => b[i + j] === x);
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return { mime: 'image/png', ext: 'png' };
  if (at(0, 0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', ext: 'jpg' };
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return { mime: 'image/gif', ext: 'gif' };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50))
    return { mime: 'image/webp', ext: 'webp' };
  if (
    at(4, 0x66, 0x74, 0x79, 0x70) &&
    (at(8, 0x61, 0x76, 0x69, 0x66) || at(8, 0x61, 0x76, 0x69, 0x73))
  )
    return { mime: 'image/avif', ext: 'avif' };
  return null;
}

async function download(start: URL): Promise<Uint8Array> {
  let url = start;
  for (let hop = 0; hop <= 3; hop++) {
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 (compatible; FlowSpace image fetcher)',
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('Location');
      await res.body?.cancel();
      if (!loc) throw new UserError('That link redirects somewhere we can’t follow.');
      url = checkUrl(new URL(loc, url).toString());
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new UserError(
        `The image site answered ${res.status}. Check that the link opens the image in a browser.`,
      );
    }
    const type = (res.headers.get('Content-Type') ?? '').toLowerCase();
    if (type.includes('text/html'))
      throw new UserError(
        'That link opens a web page, not an image. Right-click the picture and choose “Copy image address”.',
      );
    const length = Number(res.headers.get('Content-Length') ?? 0);
    if (length > MAX_BYTES) throw new UserError('That image is larger than 5 MB.');
    const reader = res.body!.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new UserError('That image is larger than 5 MB.');
      }
      chunks.push(value);
    }
    const out = new Uint8Array(size);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.byteLength;
    }
    return out;
  }
  throw new UserError('That link redirects too many times.');
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(origin) });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin);

  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return json({ error: 'Not signed in.' }, 401, origin);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(supabaseUrl, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user)
    return json({ error: 'Your session is invalid. Sign in again.' }, 401, origin);

  let body: { url?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Send JSON: { "url": "https://…" }' }, 400, origin);
  }
  if (typeof body.url !== 'string' || body.url.length > 2000)
    return json({ error: 'Paste an https:// image link.' }, 400, origin);

  try {
    const bytes = await download(checkUrl(body.url.trim()));
    const kind = sniff(bytes);
    if (!kind)
      return json({ error: 'That link isn’t a PNG, JPEG, GIF, WebP or AVIF image.' }, 422, origin);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hash = Array.from(digest.slice(0, 12), (x) => x.toString(16).padStart(2, '0')).join('');
    const path = `${userData.user.id}/${hash}.${kind.ext}`;
    const { error: upErr } = await admin.storage.from(BUCKET).upload(path, bytes, {
      contentType: kind.mime,
      cacheControl: '31536000',
      upsert: true,
    });
    if (upErr) return json({ error: 'Could not store the image. Try again.' }, 500, origin);
    const { data } = admin.storage.from(BUCKET).getPublicUrl(path);
    return json({ url: data.publicUrl }, 200, origin);
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, 422, origin);
    if (e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError'))
      return json({ error: 'The image site took too long to answer.' }, 422, origin);
    return json(
      { error: 'Couldn’t download that image. Check the link opens the picture itself.' },
      422,
      origin,
    );
  }
});

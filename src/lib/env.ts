const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
const site = (import.meta.env.VITE_SITE_URL ?? '').trim();

export const env = {
  supabaseUrl: url,
  supabaseKey: key,
  siteUrl: site.replace(/\/$/, ''),
};

export const isSupabaseConfigured = /^https?:\/\//.test(url) && key.length > 20;

/** Public origin used to build links that leave the browser (invites, auth redirects). */
export function siteOrigin(): string {
  return env.siteUrl || window.location.origin;
}

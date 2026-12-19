import { FunctionsHttpError } from '@supabase/supabase-js';
import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase/client';

/** True for files already in this project's Supabase Storage (nothing to back up). */
export function isStoredImage(url: string) {
  return !!env.supabaseUrl && url.startsWith(`${env.supabaseUrl}/storage/v1/object/public/`);
}

/**
 * Copies a pasted image link into FlowSpace's storage (mirror-image Edge Function) and returns
 * the copy's URL, so the picture keeps loading even if the original site blocks hotlinking or
 * removes it. Throws with a readable message when the link isn't a usable image. If the backup
 * service isn't deployed or can't be reached, the original link is kept and `backedUp` is false.
 */
export async function backupImage(url: string): Promise<{ url: string; backedUp: boolean }> {
  const clean = url.trim();
  if (!clean || isStoredImage(clean)) return { url: clean, backedUp: true };
  const { data, error } = await supabase.functions.invoke<{ url?: string }>('mirror-image', {
    body: { url: clean },
  });
  if (!error && data?.url) return { url: data.url, backedUp: true };
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    if (res.status === 404) return { url: clean, backedUp: false };
    let message: string | undefined;
    try {
      message = ((await res.json()) as { error?: string }).error;
    } catch {
      /* not JSON */
    }
    if (res.status === 422 || res.status === 400)
      throw new Error(message ?? 'Couldn’t use that image link.');
  }
  return { url: clean, backedUp: false };
}

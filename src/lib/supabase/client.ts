import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '@/lib/env';
import type { Database } from './types';

export type FlowSpaceClient = SupabaseClient<Database>;

// Browser client: publishable key only. All authorization happens in Postgres RLS.
export const supabase: FlowSpaceClient = createClient<Database>(
  isSupabaseConfigured ? env.supabaseUrl : 'http://localhost.invalid',
  isSupabaseConfigured ? env.supabaseKey : 'not-configured',
  {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: isSupabaseConfigured,
      detectSessionInUrl: true,
    },
    realtime: { params: { eventsPerSecond: 10 } },
  },
);

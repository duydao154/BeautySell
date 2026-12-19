import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { supabaseAnonKey, supabaseUrl } from './env.ts'

/**
 * A Supabase client that acts as the signed-in shop owner.
 *
 * The owner's access token goes into the Authorization header, so Postgres sees
 * `auth.uid()` = that owner and RLS / `is_shop_owner()` scope every query.
 * Only the anon key is used; never the service_role key.
 *
 * Meant for one request (Phase 2 Lambda). Long-running processes should use
 * a signed-in client with auto refresh instead (see ai/mcp-server/src/auth.ts).
 */
export function ownerClient(accessToken: string): SupabaseClient {
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

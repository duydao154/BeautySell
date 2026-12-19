import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { supabaseAnonKey, supabaseUrl } from './env.ts'

/**
 * Signs in as a shop owner with email + password and returns a client that
 * queries as that owner. The client keeps refreshing its access token, so a
 * long-running process (the local MCP server) keeps working past the 1-hour
 * token life. Uses the anon key only.
 */
export async function signInOwner(email: string, password: string): Promise<SupabaseClient> {
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
  })

  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.session) {
    throw new Error(`Owner sign-in failed for ${email}: ${error?.message ?? 'no session returned'}`)
  }

  return client
}

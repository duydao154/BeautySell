// Reads Supabase settings from the environment.
// Reuses the VITE_ variables your repo-root .envrc already exports (direnv loads them in ai/ too).
// Only the anon key is used here: every query runs under the signed-in owner's RLS.

function required(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Is direnv loaded (see .envrc.example)?`)
  }
  return value
}

export const supabaseUrl = required('VITE_SUPABASE_URL')
export const supabaseAnonKey = required('VITE_SUPABASE_ANON_KEY')

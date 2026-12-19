import { supabase } from '@/utils/supabaseClient'

export async function getSession() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange(callback)
}

export async function signInWithPassword(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// True when the signed-in user is a superuser (manages every shop).
export async function fetchIsSuperuser() {
  const { data, error } = await supabase.rpc('is_superuser')
  if (error) throw error
  return data === true
}

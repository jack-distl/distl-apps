import { supabase } from './supabase'

/**
 * fetch() for our own /api functions, carrying the signed-in session so the
 * server knows who is asking (api/_lib/auth.js).
 */
export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {})
  if (supabase) {
    const { data } = await supabase.auth.getSession()
    const token = data?.session?.access_token
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }
  return window.fetch(url, { ...options, headers })
}

import { createClient } from '@supabase/supabase-js'

// Client hub sign-in (/hub): its own Supabase project, kept apart from the
// team's, so a client login can never read the team's tables. Its session
// sits under its own storage key and it only reads sign-in links on /hub.

const url = import.meta.env.VITE_HUB_SUPABASE_URL
const key = import.meta.env.VITE_HUB_SUPABASE_ANON_KEY

export const hubSupabase = url && key
  ? createClient(url, key, {
    auth: {
      storageKey: 'distl-hub-auth',
      detectSessionInUrl: (u, params) => u.pathname.startsWith('/hub') && Boolean(params.access_token || params.error_description || params.code),
    },
  })
  : null

/** fetch() for /api/hub with the hub session. */
export async function hubFetch(url, options = {}) {
  const headers = new Headers(options.headers || {})
  if (hubSupabase) {
    const { data } = await hubSupabase.auth.getSession()
    const token = data?.session?.access_token
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }
  return window.fetch(url, { ...options, headers })
}

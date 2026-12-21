import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// The team's sign-in. A sign-in link landing on /hub belongs to the client
// hub's own project (lib/hubSupabase.js), so it's left for that one to read.
export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      detectSessionInUrl: (url, params) => !url.pathname.startsWith('/hub') && Boolean(params.access_token || params.error_description || params.code),
    },
  })
  : null

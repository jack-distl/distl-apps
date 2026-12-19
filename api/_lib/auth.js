// Who is calling? Every API function checks the Supabase session the app
// sends as `Authorization: Bearer <access token>`, so the functions (and the
// Monday token and service key behind them) are for signed-in team only.

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

export function supabaseAdminHeaders() {
  if (!SUPABASE_URL || !SERVICE_KEY) throw new Error('Supabase service settings are missing on the server')
  return { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' }
}

export { SUPABASE_URL }

/** The signed-in user ({ id, email }), or null after sending a 401. */
export async function requireUser(req, res) {
  const header = req.headers?.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token || !SUPABASE_URL) {
    res.status(401).json({ error: 'Sign in to use this' })
    return null
  }
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY || SERVICE_KEY || '', Authorization: `Bearer ${token}` },
  })
  if (!r.ok) {
    res.status(401).json({ error: 'Your session has expired, sign in again' })
    return null
  }
  const user = await r.json()
  return { id: user.id, email: (user.email || '').toLowerCase() }
}

/** The signed-in admin, or null after sending a 401 or 403. */
export async function requireAdmin(req, res) {
  const user = await requireUser(req, res)
  if (!user) return null
  const r = await fetch(
    `${SUPABASE_URL}/rest/v1/team_members?select=role&email=ilike.${encodeURIComponent(user.email)}`,
    { headers: supabaseAdminHeaders() },
  )
  const rows = r.ok ? await r.json() : []
  if (rows[0]?.role !== 'admin') {
    res.status(403).json({ error: 'Admins only' })
    return null
  }
  return user
}

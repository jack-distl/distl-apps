// POST /api/admin/invite  { email, name? }
// Admins only. Emails the person a Supabase invite; the link lands on
// /auth/callback, which sends them to set a password. Their team_members
// row is made by the app (Team access) or by the sign-up trigger.

import { requireAdmin, supabaseAdminHeaders, SUPABASE_URL } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const admin = await requireAdmin(req, res)
  if (!admin) return

  const email = String(req.body?.email || '').trim().toLowerCase()
  const name = String(req.body?.name || '').trim()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'That email doesn’t look right' })

  const origin = req.headers.origin || `https://${req.headers.host}`
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/invite?redirect_to=${encodeURIComponent(`${origin}/auth/callback`)}`, {
      method: 'POST',
      headers: supabaseAdminHeaders(),
      body: JSON.stringify({ email, data: name ? { name } : {} }),
    })
    const data = await r.json().catch(() => ({}))
    if (r.ok) return res.status(200).json({ ok: true })
    const msg = data.msg || data.message || data.error_description || data.error || `HTTP ${r.status}`
    if (/already been registered|already registered|exists/i.test(msg)) return res.status(200).json({ ok: true, alreadyRegistered: true })
    return res.status(r.status >= 400 && r.status < 500 ? r.status : 502).json({ error: msg })
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
}

// GET /api/snapshot?token=…
// The one public function: a client snapshot link, opened with no login.
// Returns the saved page (client_snapshots.data) for a live token and counts
// the open. Nothing else is reachable: no listing, no other tables, and a
// turned-off or unknown token gets the same 404.

import { SUPABASE_URL, supabaseAdminHeaders } from './_lib/auth.js'

const TOKEN = /^[a-zA-Z0-9]{16,64}$/

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Robots-Tag', 'noindex')
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' })
  const token = String(req.query?.token || '')
  if (!TOKEN.test(token)) return res.status(404).json({ error: 'not_found' })
  try {
    const headers = supabaseAdminHeaders()
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/client_snapshots?select=id,data,open_count&token=eq.${token}&revoked_at=is.null&limit=1`,
      { headers },
    )
    const rows = r.ok ? await r.json() : []
    const row = rows[0]
    if (!row) return res.status(404).json({ error: 'not_found' })
    // Count the open; a failure here never stops the page.
    fetch(`${SUPABASE_URL}/rest/v1/client_snapshots?id=eq.${row.id}`, {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ open_count: (row.open_count || 0) + 1, last_opened_at: new Date().toISOString() }),
    }).catch(() => {})
    return res.status(200).json({ data: row.data })
  } catch {
    return res.status(500).json({ error: 'unavailable' })
  }
}

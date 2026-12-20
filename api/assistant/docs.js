// GET /api/assistant/docs   Pip's help docs (docs/pip) for the signed-in
// person: only with Pip switched on, and only the docs for tools their Team
// access switches open. Pip's own brain (lib/assistant/scripts.js) searches
// them in the browser. Replies with { docs: [{ key, text }] }.

import { requireUser } from '../_lib/auth.js'
import { loadAccess } from './_lib/data.js'
import { helpFilesFor } from './_lib/helpDocs.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const user = await requireUser(req, res)
  if (!user) return
  try {
    const access = await loadAccess(user)
    if (!access.can('assistant')) return res.status(403).json({ error: "Pip isn't switched on for you yet." })
    res.setHeader('Cache-Control', 'private, no-store')
    return res.json({ docs: helpFilesFor(access) })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Something went wrong' })
  }
}

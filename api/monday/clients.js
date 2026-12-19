// GET /api/monday/clients?service=seo|google_ads|paid_social|organic_social|email
// Lists the parent items in the active-clients group(s) of the service's
// Monday board (the SEO board when no service is named). Item IDs change over
// time, so these are fetched live each time (no persisted mapping).

import { MondayClient } from './_lib/monday-client.js'
import { boardFor } from './_lib/boards.js'
import { requireUser } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (!(await requireUser(req, res))) return
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const board = boardFor(req.query?.service)
  if (!board) return res.status(400).json({ error: 'Unknown service' })

  try {
    const client = new MondayClient()
    const items = await client.listActiveClientItems({ boardId: board.boardId, groupIds: board.groupIds })
    res.json({ items, board: board.label })
  } catch (err) {
    console.error('Monday clients error:', err)
    res.status(500).json({ error: err.message })
  }
}

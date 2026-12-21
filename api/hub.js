// /api/hub?op=… — the client hub (/hub) and its setup page for the team.
//
// Client logins live in their own Supabase project (the hub project), never
// in the team's: there any signed in person reads every table. A client
// call carries the hub session; we check it with the hub project, find the
// one client that email belongs to (hub_logins, read with the team
// project's service key) and return only that client's requests from their
// Monday board. Nothing else in the app is reachable from here.
//
// Client ops (hub session):
//   GET  op=me        the client's name, requests and hours left in their block
//   POST op=request   { title, details, page, urgency, screenshots } adds an item to their board (urgency is the Priority label)
// Team ops (team session, Client hub switch on):
//   GET  op=preview&client=<id>   the same as op=me, for that client
//   GET  op=boards&q=…            admins: boards whose name matches, to pick one
//   POST op=connect   { clientId, boardId | boardUrl, groupId } admins: link that client's board
//   POST op=invite    { clientId, email, name } a hub login, emailed an invite
//
// Each client's connection is one Monday board: an admin pastes its link on
// the setup page and that board id is saved here (one client per board,
// migration 037). Every Monday call below names that one board and nothing
// else; a client never names a board, the server works it out from their
// login. Monday has no per-board tokens, so the hub's account (help@distl,
// CLIPPY_MONDAY_TOKEN) must be able to open the board. Admins search boards
// by name to pick one (names only); after that the hub reads and writes
// the linked board and nothing else.

import { requireUser, requireAdmin, supabaseAdminHeaders, SUPABASE_URL } from './_lib/auth.js'
import { loadAccess } from './assistant/_lib/data.js'
import { MondayClient } from './monday/_lib/monday-client.js'
import { requestFromItem, sortRequests, cleanRequest, requestUpdateBody, looksLikeEmail, siteHost, priorityValue } from '../src/lib/clientHub.js'
import { hoursSummary } from '../src/lib/wfmHours.js'

const HUB_URL = process.env.HUB_SUPABASE_URL || process.env.VITE_HUB_SUPABASE_URL
const HUB_ANON = process.env.HUB_SUPABASE_ANON_KEY || process.env.VITE_HUB_SUPABASE_ANON_KEY
const HUB_SERVICE = process.env.HUB_SUPABASE_SERVICE_ROLE_KEY
const UUID = /^[0-9a-f-]{36}$/i

const db = (path, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...supabaseAdminHeaders(), ...(init.headers || {}) } })
const rows = async (path) => { const r = await db(path); return r.ok ? r.json() : [] }

/** The hub login behind the request, or null after a 401/403. */
async function requireHubLogin(req, res) {
  const header = req.headers?.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token || !HUB_URL || !HUB_ANON) { res.status(401).json({ error: 'Sign in to use this' }); return null }
  const r = await fetch(`${HUB_URL}/auth/v1/user`, { headers: { apikey: HUB_ANON, Authorization: `Bearer ${token}` } })
  if (!r.ok) { res.status(401).json({ error: 'Your session has expired, sign in again' }); return null }
  const user = await r.json()
  const email = String(user.email || '').toLowerCase()
  const [login] = email ? await rows(`hub_logins?select=id,client_id,email,name,sign_in_count&email=ilike.${encodeURIComponent(email)}&disabled_at=is.null&limit=1`) : []
  if (!login) { res.status(403).json({ error: 'not_set_up' }); return null }
  return login
}

/** The team member, with the Client hub switch on, or null after a 401/403. */
async function requireTeam(req, res) {
  const user = await requireUser(req, res)
  if (!user) return null
  const access = await loadAccess(user)
  if (!access.can('client_hub')) { res.status(403).json({ error: 'Client hub is switched off for you' }); return null }
  return user
}

function monday() {
  const token = process.env.CLIPPY_MONDAY_TOKEN
  if (!token) return null
  return new MondayClient(token)
}

/** The linked board (id, name, groups), or null if Monday doesn't return that exact board. */
async function hubBoard(m, boardId) {
  if (!/^\d+$/.test(String(boardId || ''))) return null
  const data = await m.query('query ($b: [ID!]) { me { id } boards(ids: $b) { id name state permissions owners { id } groups { id title } } }', { b: [String(boardId)] })
  const b = data?.boards?.[0]
  if (!b || String(b.id) !== String(boardId) || b.state === 'deleted') return null
  // Boards set to owners or assignees only refuse new items from anyone else
  const owner = (b.owners || []).some(o => String(o.id) === String(data?.me?.id))
  return { ...b, canAdd: owner || b.permissions === 'everyone' || b.permissions === 'collaborators' }
}

/** The board id from a Monday board link (…/boards/123456…), or a bare id. */
export function boardIdFromLink(link) {
  const t = String(link || '').trim()
  if (/^\d{5,}$/.test(t)) return t
  const m = t.match(/^https:\/\/[a-z0-9-]+\.monday\.com\/boards\/(\d{5,})(?:[/?#]|$)/i)
  return m ? m[1] : ''
}

const ITEM_FIELDS = `id name created_at updated_at state
  group { title }
  column_values(types: [status]) { id type text column { title } }
  updates(limit: 25) { id body text_body created_at creator { id } }`

/** The client's requests from their board (or one group of it). */
async function readRequests(hub) {
  const m = monday()
  if (!m || !hub?.monday_board_id) return { connected: false, requests: [] }
  const board = await hubBoard(m, hub.monday_board_id)
  if (!board) return { connected: false, requests: [] }
  const me = await m.query('query { me { id } }')
  const hubUserId = me?.me?.id
  const page = `items_page(limit: 100) { items { ${ITEM_FIELDS} } }`
  let items = []
  if (hub.monday_group_id) {
    const data = await m.query(`query ($b: [ID!], $g: [String]) { boards(ids: $b) { groups(ids: $g) { ${page} } } }`, { b: [hub.monday_board_id], g: [hub.monday_group_id] })
    items = data?.boards?.[0]?.groups?.[0]?.items_page?.items || []
  } else {
    const data = await m.query(`query ($b: [ID!]) { boards(ids: $b) { ${page} } }`, { b: [hub.monday_board_id] })
    items = data?.boards?.[0]?.items_page?.items || []
  }
  const requests = sortRequests(items.filter(i => !i.state || i.state === 'active').map(i => requestFromItem(i, hubUserId)))
  return { connected: true, requests, canAdd: board.canAdd }
}

/** Hours left across the client's open WorkflowMax blocks (daily sync, api/wfm.js), or null. */
async function readHours(hub) {
  if (!hub?.wfm_client_uuid || !UUID.test(hub.wfm_client_uuid)) return null
  const blocks = await rows(`wfm_blocks?select=block_minutes,used_minutes,synced_at&client_uuid=eq.${hub.wfm_client_uuid}`)
  return hoursSummary(blocks)
}

/** The client's website: the hub's own setting, else their sitemap's domain. */
async function clientSite(clientId, hub) {
  if (siteHost(hub?.website)) return siteHost(hub.website)
  const [sm] = await rows(`sitemaps?select=domain&client_id=eq.${clientId}&limit=1`)
  return siteHost(sm?.domain)
}

async function clientPayload(clientId) {
  const [[client], [hub]] = await Promise.all([
    rows(`clients?select=id,name&id=eq.${clientId}&limit=1`),
    rows(`hub_clients?select=*&client_id=eq.${clientId}&limit=1`),
  ])
  if (!client) return null
  const [{ connected, requests, canAdd }, hours, site] = await Promise.all([readRequests(hub), readHours(hub), clientSite(clientId, hub)])
  return { client: { name: client.name, site }, connected, requests, hours, canAdd }
}

// Screenshots: up to 5 images, already shrunk in the browser, sent as base64
const MAX_SHOTS = 5
const MAX_SHOT_BYTES = 1.5 * 1024 * 1024
// HEIC too: Mac and iPhone screenshots can be HEIC, which Chrome can't shrink, so they come as they are
const SHOT_TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/heic': 'heic', 'image/heif': 'heif' }
function cleanShots(list) {
  return (Array.isArray(list) ? list : []).slice(0, MAX_SHOTS).map((f, i) => {
    const ext = SHOT_TYPES[f?.type]
    const bytes = ext && typeof f.data === 'string' ? Buffer.from(f.data, 'base64') : null
    if (!bytes || !bytes.length || bytes.length > MAX_SHOT_BYTES) return null
    const base = String(f.name || `screenshot-${i + 1}`).replace(/\.[^.]*$/, '').replace(/[^\w .-]+/g, '').trim().slice(0, 60) || `screenshot-${i + 1}`
    return { name: `${base}.${ext}`, type: f.type, bytes }
  }).filter(Boolean)
}

/** One file onto the item's files column (or the update if the board has none). */
async function uploadShot(token, { itemId, columnId, updateId }, shot) {
  const query = columnId
    ? `mutation ($file: File!) { add_file_to_column(item_id: ${Number(itemId)}, column_id: ${JSON.stringify(columnId)}, file: $file) { id } }`
    : `mutation ($file: File!) { add_file_to_update(update_id: ${Number(updateId)}, file: $file) { id } }`
  const form = new FormData()
  form.append('query', query)
  // Monday's documented form: the file under variables[file]
  form.append('variables[file]', new Blob([shot.bytes], { type: shot.type }), shot.name)
  const r = await fetch('https://api.monday.com/v2/file', { method: 'POST', headers: { Authorization: token, 'API-Version': '2026-07' }, body: form })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || j.errors) console.error('Hub screenshot refused:', r.status, JSON.stringify(j.errors || j.error_message || '').slice(0, 300))
  return r.ok && !j.errors
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Robots-Tag', 'noindex')
  const op = String(req.query?.op || '')
  try {
    if (op === 'me' && req.method === 'GET') {
      const login = await requireHubLogin(req, res)
      if (!login) return
      db(`hub_logins?id=eq.${login.id}`, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ last_sign_in_at: new Date().toISOString(), sign_in_count: (login.sign_in_count || 0) + 1 }),
      }).catch(() => {})
      const data = await clientPayload(login.client_id)
      if (!data) return res.status(403).json({ error: 'not_set_up' })
      return res.json({ ...data, login: { email: login.email, name: login.name || '' } })
    }

    if (op === 'request' && req.method === 'POST') {
      const login = await requireHubLogin(req, res)
      if (!login) return
      const [hub] = await rows(`hub_clients?select=*&client_id=eq.${login.client_id}&limit=1`)
      const clean = cleanRequest(req.body || {}, await clientSite(login.client_id, hub))
      if (clean.error) return res.status(400).json({ error: clean.error })
      const shots = cleanShots(req.body?.screenshots)
      const m = monday()
      const board = m && hub?.monday_board_id ? await hubBoard(m, hub.monday_board_id) : null
      if (!board || (hub.monday_group_id && !board.groups?.some(g => g.id === hub.monday_group_id))) return res.status(503).json({ error: 'Requests aren’t switched on yet. Email your account manager for now.' })
      const cols = await m.query('query ($b: [ID!]) { boards(ids: $b) { columns(types: [status, file]) { id title type settings_str } } }', { b: [hub.monday_board_id] }).catch(() => null)
      const columns = cols?.boards?.[0]?.columns || []
      const priority = priorityValue(columns, clean.urgency)
      const vars = { b: hub.monday_board_id, name: clean.title, cv: JSON.stringify(priority ? { [priority.columnId]: { label: priority.label } } : {}) }
      let data
      try {
        data = hub.monday_group_id
          ? await m.query('mutation ($b: ID!, $g: String, $name: String!, $cv: JSON) { create_item(board_id: $b, group_id: $g, item_name: $name, column_values: $cv, create_labels_if_missing: false) { id } }', { ...vars, g: hub.monday_group_id })
          : await m.query('mutation ($b: ID!, $name: String!, $cv: JSON) { create_item(board_id: $b, item_name: $name, column_values: $cv, create_labels_if_missing: false) { id } }', vars)
      } catch (err) {
        // Usually the board only lets owners or assigned people add items, and help@distl isn't an owner
        console.error('Hub request not created:', err.message)
        return res.status(503).json({ error: 'That didn’t reach Distl. Email your account manager for now, we’re fixing it.' })
      }
      const itemId = data?.create_item?.id
      let attached = 0
      if (itemId) {
        const up = await m.query('mutation ($i: ID!, $body: String!) { create_update(item_id: $i, body: $body) { id } }', { i: itemId, body: requestUpdateBody({ ...clean, screenshots: shots.length }, login.name || login.email) })
        if (shots.length) {
          const columnId = columns.find(c => c.type === 'file')?.id || null
          for (const shot of shots) {
            const ok = await uploadShot(process.env.CLIPPY_MONDAY_TOKEN, { itemId, columnId, updateId: up?.create_update?.id }, shot).catch(err => { console.error('Hub screenshot failed:', err.message); return false })
            if (ok) attached++
          }
        }
      }
      const sent = Array.isArray(req.body?.screenshots) ? req.body.screenshots.length : 0
      if (sent !== attached) console.error(`Hub screenshots: ${attached} of ${sent} attached`)
      return res.json({ ok: true, id: itemId, attached, sent })
    }

    if (op === 'preview' && req.method === 'GET') {
      if (!(await requireTeam(req, res))) return
      const clientId = String(req.query?.client || '')
      if (!UUID.test(clientId)) return res.status(400).json({ error: 'Which client?' })
      const data = await clientPayload(clientId)
      if (!data) return res.status(404).json({ error: 'Client not found' })
      return res.json({ ...data, mondayReady: !!process.env.CLIPPY_MONDAY_TOKEN })
    }

    if (op === 'boards' && req.method === 'GET') {
      if (!(await requireAdmin(req, res))) return
      const m = monday()
      if (!m) return res.json({ ready: false, boards: [] })
      const q = String(req.query?.q || '').trim().toLowerCase().slice(0, 80)
      const fromLink = boardIdFromLink(q)
      if (q.length < 2 && !fromLink) return res.json({ ready: true, boards: [] })
      const data = fromLink
        ? await m.query('query ($b: [ID!]) { boards(ids: $b) { id name } }', { b: [fromLink] })
        : await m.query('query { boards(limit: 500, state: active, order_by: used_at) { id name } }')
      const words = q.split(/\s+/).filter(Boolean)
      const linked = await rows('hub_clients?select=client_id,monday_board_id')
      const boards = (data?.boards || [])
        .filter(b => fromLink || words.every(w => b.name.toLowerCase().includes(w)))
        .filter(b => !/^subitems of /i.test(b.name))
        .slice(0, 12)
        .map(b => ({ id: String(b.id), name: b.name, clientId: linked.find(l => String(l.monday_board_id) === String(b.id))?.client_id || null }))
      return res.json({ ready: true, boards })
    }

    if (op === 'connect' && req.method === 'POST') {
      if (!(await requireAdmin(req, res))) return
      const clientId = String(req.body?.clientId || '')
      const link = String(req.body?.boardUrl || '').trim()
      const boardId = req.body?.boardId ? String(req.body.boardId) : link ? boardIdFromLink(link) : ''
      if ((link || req.body?.boardId) && !/^\d+$/.test(boardId)) return res.status(400).json({ error: 'Paste the board’s link from Monday, like https://distl.monday.com/boards/123456' })
      const groupId = req.body?.groupId ? String(req.body.groupId) : ''
      if (!UUID.test(clientId)) return res.status(400).json({ error: 'Which client?' })
      if ('website' in (req.body || {})) {
        const website = siteHost(req.body.website)
        if (req.body.website && !website) return res.status(400).json({ error: 'That website doesn’t look right, try like acme.com.au' })
        const r = await db(`hub_clients?on_conflict=client_id`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ client_id: clientId, website: website || null, updated_at: new Date().toISOString() }) })
        if (!r.ok) return res.status(500).json({ error: 'Couldn’t save the website' })
        return res.json({ ok: true, website })
      }
      let canAdd = null
      let row = { client_id: clientId, monday_board_id: null, monday_board_name: null, monday_group_id: null, monday_group_name: null, updated_at: new Date().toISOString() }
      if (boardId) {
        const m = monday()
        if (!m) return res.status(503).json({ error: 'The hub’s Monday account isn’t connected yet' })
        const b = await hubBoard(m, boardId)
        if (!b) return res.status(400).json({ error: 'The hub can’t open that board. Add help@distl to it on Monday, then try again' })
        const [taken] = await rows(`hub_clients?select=client_id&monday_board_id=eq.${encodeURIComponent(boardId)}&client_id=neq.${clientId}&limit=1`)
        if (taken) return res.status(409).json({ error: 'That board is already another client’s' })
        const g = groupId ? (b.groups || []).find(x => x.id === groupId) : null
        if (groupId && !g) return res.status(400).json({ error: 'That group isn’t on the board' })
        row = { ...row, monday_board_id: String(b.id), monday_board_name: b.name, monday_group_id: g?.id || null, monday_group_name: g?.title || null }
        canAdd = b.canAdd
      }
      const r = await db('hub_clients?on_conflict=client_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) })
      if (!r.ok) return res.status(500).json({ error: 'Couldn’t save the board' })
      return res.json({ ok: true, canAdd })
    }

    if (op === 'invite' && req.method === 'POST') {
      const user = await requireTeam(req, res)
      if (!user) return
      const clientId = String(req.body?.clientId || '')
      const email = String(req.body?.email || '').trim().toLowerCase()
      const name = String(req.body?.name || '').trim().slice(0, 120)
      if (!UUID.test(clientId)) return res.status(400).json({ error: 'Which client?' })
      if (!looksLikeEmail(email)) return res.status(400).json({ error: 'That email doesn’t look right' })
      const [taken] = await rows(`hub_logins?select=client_id&email=ilike.${encodeURIComponent(email)}&limit=1`)
      if (taken && taken.client_id !== clientId) return res.status(409).json({ error: 'That email already has a hub login for another client' })
      if (!taken) {
        const r = await db('hub_logins', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ client_id: clientId, email, name: name || null, invited_by: user.email }) })
        if (!r.ok) return res.status(500).json({ error: 'Couldn’t save the login' })
      }
      // The emailed invite: a sign-in link to /hub from the hub project
      let emailed = false
      if (HUB_URL && HUB_SERVICE) {
        const origin = req.headers.origin || `https://${req.headers.host}`
        const r = await fetch(`${HUB_URL}/auth/v1/invite?redirect_to=${encodeURIComponent(`${origin}/hub/`)}`, {
          method: 'POST',
          headers: { apikey: HUB_SERVICE, Authorization: `Bearer ${HUB_SERVICE}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, data: name ? { name } : {} }),
        })
        const body = await r.json().catch(() => ({}))
        const msg = body.msg || body.message || body.error_description || ''
        emailed = r.ok
        if (!r.ok && /already been registered|already registered|exists/i.test(msg)) emailed = false
      }
      return res.json({ ok: true, emailed })
    }

    return res.status(404).json({ error: 'Unknown request' })
  } catch (err) {
    console.error('Hub error:', err)
    return res.status(500).json({ error: 'Something went wrong. Try again in a minute.' })
  }
}

// The client hub (/hub): what a client sees of their requests, worked out
// from the items on their Monday board. Shared by the hub's server function
// (api/hub.js), the hub screens and the team's preview, and tested by
// `pnpm test:hub`.
//
// The team keeps working in Monday as now. A client sees each item's name,
// a plain status and only the updates meant for them: ones the hub posted
// for the client, and team updates that start with "Client:". Everything
// else on an item stays internal.

export const HUB_PATH = '/hub'

/** Priority, picked on a new request. The label is set on the board's Priority column. */
export const URGENCY = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'urgent', label: 'Urgent' },
]
export const DEFAULT_URGENCY = 'medium'

/**
 * The board's Priority status column and the label to set on it, if the board
 * has one with that label: { columnId, label } or null.
 */
export function priorityValue(columns = [], urgency) {
  const label = URGENCY.find(u => u.id === urgency)?.label
  if (!label) return null
  for (const c of columns) {
    if (c?.type !== 'status' || !/priority|urgency/i.test(c.title || '')) continue
    let labels = {}
    try { labels = JSON.parse(c.settings_str || '{}').labels || {} } catch { labels = {} }
    const match = Object.values(labels).find(l => String(l).trim().toLowerCase() === label.toLowerCase())
    if (match) return { columnId: c.id, label: match }
  }
  return null
}

// Monday status labels, matched loosely, to the four things a client needs
const STATUS_RULES = [
  { tone: 'done', label: 'Done', match: /\b(done|complete|completed|finished|closed|live|sent)\b/i },
  { tone: 'waiting', label: 'Waiting on you', match: /\b(waiting on client|with client|client to|need(s)? info|on hold|awaiting)\b/i },
  { tone: 'progress', label: 'In progress', match: /\b(working on it|in progress|doing|underway|started|review|qa|testing|stuck)\b/i },
]

/** A Monday status label as the client reads it: { tone, label }. */
export function clientStatus(label) {
  const text = String(label || '').trim()
  for (const r of STATUS_RULES) if (r.match.test(text)) return { tone: r.tone, label: r.label }
  return { tone: 'booked', label: 'Booked in' }
}

export const isOpen = r => r.status.tone !== 'done'

const CLIENT_PREFIX = /^\s*client\s*:\s*/i

/** Text from Monday's update HTML, for when text_body is missing. */
export function plainText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * An update the client may see, as { at, from, text }, or null. `hubUserId`
 * is the Monday account the hub posts as: its updates are the client's own
 * words. A team update shows only when it starts with "Client:".
 */
export function clientUpdate(u, hubUserId) {
  const text = (u?.text_body ?? plainText(u?.body)).trim()
  if (!text) return null
  const fromHub = hubUserId && String(u?.creator?.id || '') === String(hubUserId)
  if (fromHub) return { at: u.created_at || null, from: 'You', text: text.replace(/^New request from the client hub(\s*\([^)]*\))?\s*/i, '').trim() }
  if (!CLIENT_PREFIX.test(text)) return null
  return { at: u.created_at || null, from: 'Distl', text: text.replace(CLIENT_PREFIX, '').trim() }
}

/** A Monday item as a client's request. */
export function requestFromItem(item, hubUserId) {
  const cols = item.column_values || []
  // The item's status: a status column named like a status (not Priority),
  // then any status column; a group called Resolved / Done / Complete wins.
  const named = c => /status|stage|progress/i.test(c.column?.title || '')
  const statusCol = cols.find(c => c.type === 'status' && named(c))
    || cols.find(c => c.type === 'status' && !/priority|urgen/i.test(c.column?.title || ''))
    || null
  const groupDone = /resolved|done|complete|closed/i.test(item.group?.title || '')
  const updates = (item.updates || [])
    .map(u => clientUpdate(u, hubUserId))
    .filter(Boolean)
    .sort((a, b) => String(a.at).localeCompare(String(b.at)))
  return {
    id: String(item.id),
    name: String(item.name || 'Request'),
    status: groupDone ? clientStatus('Done') : clientStatus(statusCol?.text),
    createdAt: item.created_at || null,
    updatedAt: item.updated_at || item.created_at || null,
    updates,
  }
}

/** Open first, then newest first. */
export function sortRequests(list) {
  return [...list].sort((a, b) => {
    if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
  })
}

/** What the Dashboard shows: open count and the latest few. */
export function dashboard(requests, count = 3) {
  const sorted = sortRequests(requests)
  return {
    open: requests.filter(isOpen).length,
    waiting: requests.filter(r => r.status.tone === 'waiting').length,
    recent: sorted.slice(0, count),
  }
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * A new request, checked: { title, details, page, urgency } or { error }.
 * Everything a client types is kept short and becomes plain text on Monday.
 */
/** A website as a bare host: "https://www.acme.com.au/" → "www.acme.com.au". */
export function siteHost(site) {
  const t = String(site || '').trim().replace(/^https?:\/\//i, '').replace(/[/?#].*$/, '').toLowerCase()
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(t) ? t : ''
}

/** The page asked about: a path on their site, or a full address they pasted. */
export function pageUrl(page, site) {
  const p = String(page || '').trim()
  if (!p) return ''
  if (/^https?:\/\//i.test(p)) return p.slice(0, 300)
  const host = siteHost(site)
  // They typed the whole address anyway (acme.com.au/about): keep just the path
  const bare = host.replace(/^www\./, '')
  const typed = p.toLowerCase().replace(/^www\./, '')
  const path = (bare && (typed === bare || typed.startsWith(`${bare}/`)) ? p.replace(/^(www\.)?[^/]+/i, '') : p).replace(/^\/+/, '')
  return host ? `https://${host}/${path}`.slice(0, 300) : p.slice(0, 300)
}

export function cleanRequest(input = {}, site = '') {
  const title = String(input.title || '').replace(/\s+/g, ' ').trim().slice(0, 120)
  const details = String(input.details || '').trim().slice(0, 4000)
  const page = pageUrl(input.page, site)
  const urgency = URGENCY.some(u => u.id === input.urgency) ? input.urgency : DEFAULT_URGENCY
  if (!title) return { error: 'Give it a short title' }
  return { title, details, page, urgency }
}

/** The update the hub posts on a new item: who asked, the priority, the detail. */
export function requestUpdateBody(req, from = '') {
  const urgency = URGENCY.find(u => u.id === req.urgency)?.label || ''
  const lines = [
    `<p><strong>New request from the client hub</strong>${from ? ` (${esc(from)})` : ''}</p>`,
    urgency ? `<p>Priority: ${esc(urgency)}</p>` : '',
    req.page ? `<p>Page: ${esc(req.page)}</p>` : '',
    req.screenshots ? `<p>Screenshots: ${req.screenshots}, in the files</p>` : '',
    req.details ? `<p>${esc(req.details).replace(/\n/g, '<br>')}</p>` : '',
  ]
  return lines.filter(Boolean).join('')
}

/** A simple email check, the same everywhere. */
export const looksLikeEmail = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '').trim())

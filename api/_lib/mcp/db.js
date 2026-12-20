// Database calls for the Claude connector (api/mcp.js). Every call goes to
// Supabase with the person's own token, so the row rules apply exactly as
// they do in the app. Team access switches are checked on top (see
// reads.js and changes.js), because most tables only ask "signed in?".

import { SUPABASE_URL } from '../auth.js'

const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

async function call(method, path, token, body, prefer) {
  const headers = { apikey: ANON_KEY, Authorization: `Bearer ${token}`, Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (prefer) headers.Prefer = prefer
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await r.text()
  if (!r.ok) throw new Error(`The database said ${r.status}: ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : []
}

export const db = {
  get: (path, token) => call('GET', path, token),
  insert: (table, row, token) => call('POST', table, token, row, 'return=representation'),
  update: (table, id, fields, token, key = 'id') => call('PATCH', `${table}?${key}=eq.${encodeURIComponent(id)}`, token, fields, 'return=representation'),
  upsert: (table, row, token, onConflict) => call('POST', onConflict ? `${table}?on_conflict=${onConflict}` : table, token, row, 'resolution=merge-duplicates,return=representation'),
  /** Update every row a filter path matches, e.g. `table?version_id=eq.…&keyword_id=in.(…)`. */
  patch: (path, fields, token) => call('PATCH', path, token, fields, 'return=minimal'),
  /** Delete by a filter path, e.g. `table?id=in.(…)`. Only the sitemap imports' replace uses it. */
  delete: (path, token) => call('DELETE', path, token, undefined, 'return=minimal'),
}

export const inList = ids => `in.(${ids.map(id => encodeURIComponent(id)).join(',')})`

export const eq = v => `eq.${encodeURIComponent(v)}`

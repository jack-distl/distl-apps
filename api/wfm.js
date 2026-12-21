// /api/wfm?op=… — WorkflowMax block hours for the client hub.
//
// Once a day (Vercel cron, vercel.json) this reads every open block job from
// WorkflowMax and saves each block's size and time used in wfm_blocks. The
// hub (api/hub.js) shows a client the hours left across their blocks. Pages
// never call WorkflowMax: only the sync does, so a busy morning of logins
// can't use up WorkflowMax's 60 calls a minute or break the token.
//
// Safety, because WorkflowMax has no read-only scope (one scope reads and
// writes everything):
//  - wfmGet below is the only way out to WorkflowMax: GET only, jobs and
//    clients only. Nothing in the app writes to WorkflowMax.
//  - The tokens stay on the server, in wfm_connection (row security on, no
//    policies, migration 038), encrypted with WFM_TOKEN_KEY (Vercel only).
//  - WorkflowMax hands back a new refresh token on every refresh and the old
//    one stops working, so only one refresh runs at a time (wfm_take_lock)
//    and the new tokens are saved before anything uses them.
//
// Ops:
//   GET  op=status          team (Client hub switch): connection, last sync, WFM clients with blocks
//   GET  op=connect&back=…   admins: the WorkflowMax sign-in link
//   GET  op=callback        WorkflowMax sends the admin back here (/api/wfm/callback)
//   GET  op=sync            the daily cron (CRON_SECRET), or an admin's Sync now
//   POST op=link            admins: { clientId, wfmClientUuid } which WFM client a hub client is
//   POST op=disconnect      admins: forget the tokens
//
// Env: WFM_CLIENT_ID, WFM_CLIENT_SECRET (the "Distl Hours" app on
// developer.workflowmax.com), WFM_TOKEN_KEY (encrypts the tokens, signs the
// sign-in state), CRON_SECRET (Vercel sends it on cron calls).

import crypto from 'node:crypto'
import { requireUser, requireAdmin, supabaseAdminHeaders, SUPABASE_URL } from './_lib/auth.js'
import { loadAccess } from './assistant/_lib/data.js'
import { blocksFromJobs } from '../src/lib/wfmHours.js'

const AUTH_URL = 'https://oauth.workflowmax.com/oauth/authorize'
const TOKEN_URL = 'https://oauth.workflowmax.com/oauth/token'
const API = 'https://api.workflowmax.com/v2/'
const SCOPE = 'openid profile email workflowmax offline_access'
const UUID = /^[0-9a-f-]{36}$/i

const db = (path, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...supabaseAdminHeaders(), ...(init.headers || {}) } })
const rows = async (path) => { const r = await db(path); return r.ok ? r.json() : [] }
const patchConnection = (fields) => db('wfm_connection?id=eq.1', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(fields) })
const sleep = ms => new Promise(r => setTimeout(r, ms))

// ---- Encryption and signing (WFM_TOKEN_KEY) ----

function secretKey() {
  const raw = process.env.WFM_TOKEN_KEY
  if (!raw || raw.length < 32) throw new Error('WFM_TOKEN_KEY is missing on the server')
  return crypto.createHash('sha256').update(raw).digest()
}

export function seal(text, key = secretKey()) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', key, iv)
  const body = Buffer.concat([c.update(String(text), 'utf8'), c.final()])
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), body.toString('base64')].join('.')
}

export function unseal(sealed, key = secretKey()) {
  const [v, iv, tag, body] = String(sealed || '').split('.')
  if (v !== 'v1' || !iv || !tag || !body) throw new Error('Unreadable token')
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'))
  d.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([d.update(Buffer.from(body, 'base64')), d.final()]).toString('utf8')
}

const hmac = (text, key = secretKey()) => crypto.createHmac('sha256', key).update(text).digest('base64url')

/** The sign-in state: who started it, where to go back, for ten minutes. */
export function makeState(email, back, now = Date.now(), key = secretKey()) {
  const payload = Buffer.from(JSON.stringify({ e: email, b: back, x: now + 10 * 60 * 1000, n: crypto.randomBytes(8).toString('hex') })).toString('base64url')
  return `${payload}.${hmac(payload, key)}`
}

export function readState(state, now = Date.now(), key = secretKey()) {
  const [payload, sig] = String(state || '').split('.')
  if (!payload || !sig) return null
  const want = hmac(payload, key)
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null
  try {
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return s.x > now ? s : null
  } catch { return null }
}

/** Only a path on this site, never another site. */
export const safeBack = b => (typeof b === 'string' && /^\/(?!\/)[\w\-/.?=&%]*$/.test(b) ? b : '/clients')

/** The WorkflowMax org id from the access token (a JWT). */
export function accountIdFromToken(token) {
  try {
    const claims = JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))
    const keys = ['org_id', 'orgId', 'org', 'account_id', 'accountId', 'organisation_id', 'organization_id', 'organisationId', 'organizationId', 'tenant_id', 'tenantId']
    for (const k of [...keys, ...Object.keys(claims).filter(k => /org|account|tenant/i.test(k))]) {
      const v = Array.isArray(claims[k]) ? claims[k][0] : claims[k]
      const id = typeof v === 'object' && v ? (v.id || v.uuid) : v
      if (typeof id === 'string' && UUID.test(id)) return id
    }
  } catch { /* not a JWT */ }
  return null
}

// ---- Tokens ----

const redirectUri = req => `https://${req.headers['x-forwarded-host'] || req.headers.host}/api/wfm/callback`

async function tokenRequest(fields) {
  const body = new URLSearchParams({ ...fields, client_id: process.env.WFM_CLIENT_ID || '', client_secret: process.env.WFM_CLIENT_SECRET || '' })
  const r = await fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body })
  const j = await r.json().catch(() => ({}))
  return { ok: r.ok && !!j.access_token, status: r.status, data: j }
}

async function saveTokens(t, extra = {}) {
  return patchConnection({
    access_token: seal(t.access_token),
    refresh_token: seal(t.refresh_token),
    access_expires_at: new Date(Date.now() + (Number(t.expires_in) || 1800) * 1000).toISOString(),
    needs_reconnect: false,
    ...extra,
  })
}

/** A working access token and the org id, refreshing if needed. Throws a plain-English error. */
async function accessToken() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const [conn] = await rows('wfm_connection?select=*&id=eq.1')
    if (!conn) throw new Error('WorkflowMax isn’t connected')
    if (conn.needs_reconnect) throw new Error('WorkflowMax needs connecting again')
    if (new Date(conn.access_expires_at).getTime() > Date.now() + 5 * 60 * 1000) {
      return { token: unseal(conn.access_token), accountId: conn.account_id }
    }
    const lock = await db('rpc/wfm_take_lock', { method: 'POST', body: JSON.stringify({ seconds: 60 }) })
    if (!(lock.ok && (await lock.json()) === true)) { await sleep(2000); continue }
    try {
      // Someone may have refreshed while we waited for the lock
      const [fresh] = await rows('wfm_connection?select=*&id=eq.1')
      if (new Date(fresh.access_expires_at).getTime() > Date.now() + 5 * 60 * 1000) {
        return { token: unseal(fresh.access_token), accountId: fresh.account_id }
      }
      const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: unseal(fresh.refresh_token), scope: SCOPE })
      if (!t.ok) {
        if (t.status === 400 || t.status === 401) await patchConnection({ needs_reconnect: true, last_sync_ok: false, last_sync_error: 'WorkflowMax refused the saved sign-in. Connect it again.' })
        throw new Error('WorkflowMax refused the saved sign-in. Connect it again.')
      }
      if (!t.data.refresh_token) t.data.refresh_token = unseal(fresh.refresh_token)
      const saved = await saveTokens(t.data)
      if (!saved.ok) throw new Error('Couldn’t save the new WorkflowMax sign-in')
      return { token: t.data.access_token, accountId: fresh.account_id }
    } finally {
      await patchConnection({ lock_until: null })
    }
  }
  throw new Error('WorkflowMax is busy refreshing its sign-in. Try again in a minute.')
}

// ---- The one way out to WorkflowMax: GET only, these paths only ----

const ALLOWED = [/^jobs$/, /^clients\/[0-9a-f-]{36}$/i]

export async function wfmGet(auth, path, query = {}) {
  if (!ALLOWED.some(re => re.test(path))) throw new Error(`Not allowed: ${path}`)
  const url = `${API}${path}?${new URLSearchParams(query)}`
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(url, { method: 'GET', headers: { Authorization: `Bearer ${auth.token}`, 'account-id': auth.accountId, account_id: auth.accountId, Accept: 'application/json' } })
    if (r.status === 429) {
      const wait = Math.min(20, Number(r.headers.get('retry-after')) || 5)
      await sleep(wait * 1000 + Math.random() * 500)
      continue
    }
    if (!r.ok) throw new Error(`WorkflowMax said ${r.status} for ${path}`)
    return r.json()
  }
  throw new Error('WorkflowMax is rate limiting us. The next sync will catch up.')
}

/** Every open block job, saved to wfm_blocks; blocks no longer open are removed. */
async function sync() {
  const auth = await accessToken()
  const jobs = []
  for (let page = 1; page <= 30; page++) {
    const res = await wfmGet(auth, 'jobs', { status: 'standard,on-hold', includes: 'tasks', page, pageSize: 100 })
    const data = Array.isArray(res?.data) ? res.data : []
    jobs.push(...data)
    const total = Number(res?.meta?.pagination?.total_pages) || 1
    if (page >= total || !data.length) break
  }
  const blocks = blocksFromJobs(jobs)

  // Client names for the team's picker, one call per client with a block
  const names = {}
  for (const uuid of [...new Set(blocks.map(b => b.client_uuid))].slice(0, 50)) {
    try {
      const c = await wfmGet(auth, `clients/${uuid}`)
      names[uuid] = (c?.data || c)?.name || null
    } catch { /* name stays blank */ }
  }
  const now = new Date().toISOString()
  const out = blocks.map(b => ({ ...b, client_name: names[b.client_uuid] || null, synced_at: now }))
  if (out.length) {
    const r = await db('wfm_blocks?on_conflict=job_uuid', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(out) })
    if (!r.ok) throw new Error('Couldn’t save the blocks')
  }
  // Anything not seen this run is finished or no longer a block
  await db(`wfm_blocks?synced_at=lt.${encodeURIComponent(now)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
  await patchConnection({ last_sync_at: now, last_sync_ok: true, last_sync_error: null, last_sync_blocks: out.length })
  return { blocks: out.length, jobs: jobs.length }
}

async function requireTeam(req, res) {
  const user = await requireUser(req, res)
  if (!user) return null
  const access = await loadAccess(user)
  if (!access.can('client_hub')) { res.status(403).json({ error: 'Client hub is switched off for you' }); return null }
  return user
}

const isCron = req => {
  const want = process.env.CRON_SECRET
  const got = req.headers?.authorization || ''
  if (!want || got.length !== want.length + 7) return false
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(`Bearer ${want}`))
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Robots-Tag', 'noindex')
  const op = String(req.query?.op || '')
  try {
    if (op === 'status' && req.method === 'GET') {
      if (!(await requireTeam(req, res))) return
      const [[conn], blocks] = await Promise.all([
        rows('wfm_connection?select=connected_by,connected_at,needs_reconnect,last_sync_at,last_sync_ok,last_sync_error,last_sync_blocks&id=eq.1'),
        rows('wfm_blocks?select=client_uuid,client_name,name,block_minutes,used_minutes&order=client_name'),
      ])
      const clients = {}
      for (const b of blocks) {
        const c = clients[b.client_uuid] ||= { uuid: b.client_uuid, name: b.client_name || 'Unnamed client', blocks: [] }
        c.blocks.push({ name: b.name, block_minutes: b.block_minutes, used_minutes: b.used_minutes })
      }
      return res.json({
        ready: !!(process.env.WFM_CLIENT_ID && process.env.WFM_CLIENT_SECRET && process.env.WFM_TOKEN_KEY),
        connection: conn || null,
        clients: Object.values(clients),
      })
    }

    if (op === 'connect' && req.method === 'GET') {
      const user = await requireAdmin(req, res)
      if (!user) return
      if (!process.env.WFM_CLIENT_ID || !process.env.WFM_CLIENT_SECRET) return res.status(503).json({ error: 'The WorkflowMax app keys aren’t on the server yet' })
      const q = new URLSearchParams({ response_type: 'code', client_id: process.env.WFM_CLIENT_ID, redirect_uri: redirectUri(req), scope: SCOPE, state: makeState(user.email, safeBack(req.query?.back)), prompt: 'consent' })
      return res.json({ url: `${AUTH_URL}?${q}` })
    }

    if (op === 'callback' && req.method === 'GET') {
      const state = readState(req.query?.state)
      const back = safeBack(state?.b)
      const go = (result) => { res.setHeader('Location', `${back}${back.includes('?') ? '&' : '?'}wfm=${result}`); return res.status(302).end() }
      if (!state) return go('expired')
      if (req.query?.error || !req.query?.code) return go('cancelled')
      // The admin who started it must still be an admin
      const [member] = await rows(`team_members?select=role&email=ilike.${encodeURIComponent(state.e)}&limit=1`)
      if (member?.role !== 'admin') return go('not_admin')
      const t = await tokenRequest({ grant_type: 'authorization_code', code: String(req.query.code), redirect_uri: redirectUri(req) })
      if (!t.ok || !t.data.refresh_token) return go('refused')
      const accountId = accountIdFromToken(t.data.access_token)
      if (!accountId) return go('no_org')
      const row = {
        id: 1,
        account_id: accountId,
        access_token: seal(t.data.access_token),
        refresh_token: seal(t.data.refresh_token),
        access_expires_at: new Date(Date.now() + (Number(t.data.expires_in) || 1800) * 1000).toISOString(),
        connected_by: state.e,
        connected_at: new Date().toISOString(),
        needs_reconnect: false,
        lock_until: null,
      }
      const r = await db('wfm_connection?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) })
      return go(r.ok ? 'connected' : 'not_saved')
    }

    if (op === 'sync' && (req.method === 'GET' || req.method === 'POST')) {
      if (!isCron(req) && !(await requireAdmin(req, res))) return
      try {
        return res.json({ ok: true, ...(await sync()) })
      } catch (err) {
        await patchConnection({ last_sync_at: new Date().toISOString(), last_sync_ok: false, last_sync_error: String(err.message || err).slice(0, 300) }).catch(() => {})
        return res.status(502).json({ error: err.message || 'The sync didn’t finish' })
      }
    }

    if (op === 'link' && req.method === 'POST') {
      if (!(await requireAdmin(req, res))) return
      const clientId = String(req.body?.clientId || '')
      const wfm = req.body?.wfmClientUuid ? String(req.body.wfmClientUuid) : null
      if (!UUID.test(clientId) || (wfm && !UUID.test(wfm))) return res.status(400).json({ error: 'Which client?' })
      let name = null
      if (wfm) {
        const [b] = await rows(`wfm_blocks?select=client_name&client_uuid=eq.${wfm}&limit=1`)
        if (!b) return res.status(400).json({ error: 'That WorkflowMax client has no open block' })
        const [taken] = await rows(`hub_clients?select=client_id&wfm_client_uuid=eq.${wfm}&client_id=neq.${clientId}&limit=1`)
        if (taken) return res.status(409).json({ error: 'That WorkflowMax client is already linked to another client' })
        name = b.client_name
      }
      const r = await db('hub_clients?on_conflict=client_id', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ client_id: clientId, wfm_client_uuid: wfm, wfm_client_name: name, updated_at: new Date().toISOString() }),
      })
      if (!r.ok) return res.status(500).json({ error: 'Couldn’t save the link' })
      return res.json({ ok: true })
    }

    if (op === 'disconnect' && req.method === 'POST') {
      if (!(await requireAdmin(req, res))) return
      await db('wfm_connection?id=eq.1', { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
      return res.json({ ok: true })
    }

    return res.status(404).json({ error: 'Unknown request' })
  } catch (err) {
    console.error('WFM error:', err)
    return res.status(500).json({ error: 'Something went wrong. Try again in a minute.' })
  }
}

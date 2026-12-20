// GET /api/sitemap/fetch?url=example.com
// Discovers and reads a website's XML sitemap(s) server-side (browsers cannot
// fetch other origins directly). Follows sitemap indexes, returns a flat URL
// list plus a line per sitemap file (loaded or not), so a file that times out
// or is blocked is shown and can be retried instead of quietly going missing.
// ?only=1 reads just the given .xml (and anything it indexes): the retry.
// Read-only; nothing is stored.

import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { parseSitemapXml } from '../../src/lib/sitemap/sitemapXml.js'
import { requireUser } from '../_lib/auth.js'

const MAX_SITEMAPS = 60
const MAX_URLS = 8000
const FETCH_TIMEOUT_MS = 15000
const ATTEMPTS = 3
const PARALLEL = 4
const CANDIDATES = ['/sitemap.xml', '/sitemap_index.xml', '/wp-sitemap.xml', '/sitemap/sitemap.xml', '/sitemap-index.xml', '/page-sitemap.xml']

// Only public websites. Every address is checked before it's fetched, not just
// the one typed: robots.txt lines, sitemap index entries and redirects can
// point anywhere, including the server's own network.
const MAX_REDIRECTS = 5

export function isPrivateAddress(ip) {
  const a = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '')
  const v4 = a.startsWith('::ffff:') ? a.slice(7) : a
  if (isIP(v4) === 4) {
    const [x, y] = v4.split('.').map(Number)
    return x === 0 || x === 10 || x === 127 || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) ||
      (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127) || x >= 224
  }
  if (isIP(a) === 6) return a === '::' || a === '::1' || /^f[cd]/.test(a) || /^fe[89ab]/.test(a)
  return false
}

function blockedHostname(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '')
  return !h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local') || isPrivateAddress(h)
}

/** A URL that is safe to fetch, or null. Names that resolve to private addresses are refused. */
export async function publicUrl(input, resolve = lookup) {
  let u
  try { u = new URL(input) } catch { return null }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null
  if (blockedHostname(u.hostname)) return null
  if (!isIP(u.hostname.replace(/^\[|\]$/g, ''))) {
    try {
      const addrs = await resolve(u.hostname, { all: true })
      if (addrs.some(a => isPrivateAddress(a.address))) return null
    } catch { /* doesn't resolve: the fetch fails on its own */ }
  }
  return u
}

function toOrigin(input) {
  let s = String(input || '').trim()
  if (!s) return null
  if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s
  try {
    const u = new URL(s)
    if (!/^https?:$/.test(u.protocol)) return null
    if (blockedHostname(u.hostname)) return null
    return u
  } catch {
    return null
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

/** One GET. Returns { text } or { error } in plain words. */
async function fetchOnce(url) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
  try {
    let res
    let next = url
    for (let hop = 0; ; hop++) {
      const safe = await publicUrl(next)
      if (!safe) return { error: 'Not a public web address', status: 400 }
      res = await fetch(safe.href, {
        signal: ctrl.signal,
        redirect: 'manual',
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; DistlSitemapTool/1.0; +https://distl.com.au)', accept: 'application/xml,text/xml,text/plain,*/*' },
      })
      const to = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
      if (!to) break
      if (hop >= MAX_REDIRECTS) return { error: 'Too many redirects', status: 400 }
      next = new URL(to, safe.href).href
    }
    if (!res.ok) return { error: res.status === 404 ? 'Not found (404)' : res.status === 403 || res.status === 401 ? `Blocked by the site (${res.status})` : res.status === 429 ? 'The site said slow down (429)' : `The site answered ${res.status}`, status: res.status }
    return { text: await res.text() }
  } catch (err) {
    return { error: err?.name === 'AbortError' ? 'Timed out' : 'Could not connect' }
  } finally {
    clearTimeout(timer)
  }
}

/** GET with retries for anything that might pass a second time (timeouts, 429, 5xx). */
async function fetchText(url, { retry = true } = {}) {
  let last
  for (let i = 0; i < (retry ? ATTEMPTS : 1); i++) {
    if (i) await sleep(700 * i)
    last = await fetchOnce(url)
    if (last.text != null) return last
    if (last.status && last.status !== 429 && last.status < 500) return last // 404, 403: asking again won't help
  }
  return last
}

async function sitemapsFromRobots(origin) {
  const { text } = await fetchText(origin + '/robots.txt', { retry: false })
  if (!text) return []
  return text.split(/\r?\n/)
    .map(l => l.match(/^\s*sitemap:\s*(\S+)/i)?.[1])
    .filter(Boolean)
}

/**
 * Read sitemaps breadth first. `starts` are tried in order until one loads;
 * every file an index or robots.txt names is then read, a few at a time.
 * Returns { fetched, files, urls, truncated }.
 */
async function crawl(starts, { named = new Set() } = {}) {
  const files = []          // { url, ok, count, error } for every file that was named or loaded
  const fetched = []
  const urls = new Map()
  const seen = new Set()
  let truncated = false

  function take(loc, text) {
    const { urls: found, sitemaps } = parseSitemapXml(text)
    if (!found.length && !sitemaps.length) return null
    fetched.push(loc)
    let count = 0
    for (const u of found) {
      if (urls.size >= MAX_URLS) { truncated = true; break }
      if (!urls.has(u.loc)) { urls.set(u.loc, u); count++ }
    }
    files.push({ url: loc, ok: true, count, index: sitemaps.length > 0 })
    return sitemaps
  }

  // 1. The first starting point that loads (explicit URL, robots.txt, then the usual paths)
  // Once one loads, stop guessing generic paths; other files robots.txt names still count.
  let queue = []
  for (let i = 0; i < starts.length; i++) {
    const loc = starts[i]
    if (seen.has(loc)) continue
    seen.add(loc)
    const res = await fetchText(loc, { retry: named.has(loc) })
    const children = res.text != null ? take(loc, res.text) : null
    if (children) { queue = [...children, ...starts.slice(i + 1).filter(s => named.has(s))]; break }
    if (named.has(loc)) files.push({ url: loc, ok: false, count: 0, error: res.error || 'Not a sitemap' })
  }

  // 2. Everything the index names, a few at a time
  while (queue.length && fetched.length < MAX_SITEMAPS && urls.size < MAX_URLS) {
    const batch = queue.splice(0, PARALLEL).filter(loc => !seen.has(loc))
    batch.forEach(loc => seen.add(loc))
    const results = await Promise.all(batch.map(loc => fetchText(loc)))
    results.forEach((res, i) => {
      const loc = batch[i]
      const children = res.text != null ? take(loc, res.text) : null
      if (children) queue.push(...children.filter(c => !seen.has(c)))
      else {
        const error = res.error || 'Not a sitemap file'
        files.push({ url: loc, ok: false, count: 0, error })
        console.warn(`Sitemap fetch: ${loc} failed: ${error}`)
      }
    })
  }
  for (const loc of queue) if (!seen.has(loc)) files.push({ url: loc, ok: false, count: 0, error: 'Skipped: too many sitemap files' })
  return { fetched, files, urls: [...urls.values()], truncated }
}

export default async function handler(req, res) {
  if (!(await requireUser(req, res))) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const parsed = toOrigin(req.query.url)
  if (!parsed) return res.status(400).json({ error: 'Give a website address, e.g. example.com.au' })
  const origin = parsed.origin
  const isXml = /\.xml(\?.*)?$/i.test(parsed.pathname)

  try {
    let starts
    const named = new Set()
    if (req.query.only && isXml) {
      starts = [parsed.href]
      named.add(parsed.href)
    } else {
      starts = []
      if (isXml) { starts.push(parsed.href); named.add(parsed.href) }
      const fromRobots = await sitemapsFromRobots(origin)
      fromRobots.forEach(s => named.add(s))
      starts.push(...fromRobots)
      for (const c of CANDIDATES) starts.push(origin + c)
    }

    const { fetched, files, urls, truncated } = await crawl([...new Set(starts)], { named })

    if (!fetched.length) {
      const why = files.find(f => !f.ok)?.error
      return res.status(404).json({ error: `No XML sitemap found at ${origin}${why ? ` (${why})` : ''}. Try the exact sitemap URL, or upload the file.`, files })
    }

    res.json({ origin, sitemaps: fetched, files, urls, truncated })
  } catch (err) {
    console.error('Sitemap fetch error:', err)
    res.status(500).json({ error: err.message || 'Could not fetch the sitemap' })
  }
}

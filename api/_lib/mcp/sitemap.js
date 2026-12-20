// Sitemap changes through the Claude connector: the domain and review
// cadence, review versions, Search Console and rank tracker numbers for a
// review, and keyword clusters. Same rules as every other change: propose
// saves nothing and shows what would happen, apply writes only after a yes,
// and nothing here deletes a review, page or keyword.
//
// Claude fetches the numbers (Ahrefs, Search Console) and passes rows in;
// matching uses the same code as the app's CSV import (lib/sitemap).

import { db, eq, inList } from './db.js'
import { resolveClient } from './reads.js'
import { clientSlug } from '../../../src/lib/clientRoutes.js'
import { sitePath } from '../../../src/lib/sitemap/tree.js'
import { buildReviewSnapshot } from '../../../src/lib/sitemap/matching.js'
import { parseGscPages, parseGscQueries, parseRankings } from '../../../src/lib/sitemap/importers.js'
import { periodLabel, previousReview, sortedVersions, defaultPriorityKeywordIds } from '../../../src/lib/sitemap/perf.js'
import { REVIEW_CADENCES } from '../../../src/lib/sitemap/defaults.js'

export const MAX_ROWS = 1000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ─── Field rules ─────────────────────────────────────────────

const text = (max = 4000) => v => {
  if (typeof v !== 'string') throw new Error('should be text')
  if (v.length > max) throw new Error(`is too long (${max} characters at most)`)
  return v.trim()
}
const oneOf = list => v => {
  if (!list.includes(v)) throw new Error(`should be one of ${list.join(', ')}`)
  return v
}
const bool = v => {
  if (typeof v !== 'boolean') throw new Error('should be true or false')
  return v
}
const whole = (min, max) => v => {
  const n = Number(v)
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`should be a whole number, ${min} to ${max}`)
  return n
}
const num = v => {
  if (v == null || v === '' || v === '-') return null
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''))
  return Number.isFinite(n) ? n : null
}
const count = v => Math.max(0, Math.round(num(v) || 0))

/** A domain as the app keeps it: no protocol, path or www. */
const domain = v => {
  const d = text(200)(v).toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '')
  if (d && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) throw new Error('should be a domain like distl.com.au')
  return d || null
}

/** "2026-10", "2026-10-15" or "Oct 2026" → "2026-10-01" (reviews run in whole months). */
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
export const month = v => {
  const s = String(v ?? '').trim().toLowerCase()
  let m = s.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/)
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${m[1]}-${String(+m[2]).padStart(2, '0')}-01`
  m = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{4})$/)
  if (m && MONTH_NAMES.includes(m[1])) return `${m[2]}-${String(MONTH_NAMES.indexOf(m[1]) + 1).padStart(2, '0')}-01`
  throw new Error('should be a month, like 2026-10-01')
}

const PARSERS = { gsc_pages: parseGscPages, gsc_queries: parseGscQueries, rankings: parseRankings }

/**
 * The rows of an import, as an array of objects or as pasted CSV (with a
 * header row, read by the app's own CSV import), into one plain shape per kind.
 * Paths are worked out later, once the sitemap's domain is known.
 */
export function readRows(kind, rows) {
  let list
  if (typeof rows === 'string') {
    const t = rows.trim()
    if (t.startsWith('[')) {
      try { list = JSON.parse(t) } catch { throw new Error('rows looks like JSON but doesn\'t parse.') }
    } else {
      try { list = PARSERS[kind](t) } catch (err) { throw new Error(`rows: ${err.message}`) }
    }
  } else list = rows
  if (!Array.isArray(list)) throw new Error('rows should be a list of rows, or CSV text with a header row.')
  if (!list.length) throw new Error('rows is empty.')
  if (list.length > MAX_ROWS) throw new Error(`That's ${list.length} rows. Send up to ${MAX_ROWS} at a time: the first lot with mode "replace", then the rest with mode "add".`)
  return list.map((r, i) => {
    if (!r || typeof r !== 'object') throw new Error(`Row ${i + 1} isn't an object.`)
    if (kind === 'rankings') {
      const keyword = String(r.keyword ?? '').trim().toLowerCase()
      if (!keyword) throw new Error(`Row ${i + 1} has no keyword.`)
      const row = { keyword, position: num(r.position), ranking_url: r.ranking_url ?? r.url ?? null }
      // Optional: on this review's priority list or not. Left out, the list is kept (or the default used)
      if (r.is_priority != null && r.is_priority !== '') row.is_priority = r.is_priority === true || /^(true|yes|y|1)$/i.test(String(r.is_priority))
      return row
    }
    const url = String(r.url ?? r.page ?? r.path ?? '').trim()
    const row = { url, clicks: count(r.clicks), impressions: count(r.impressions), position: num(r.position) }
    if (kind === 'gsc_queries') {
      const query = String(r.query ?? '').trim().toLowerCase()
      if (!query) throw new Error(`Row ${i + 1} has no query.`)
      return { ...row, query }
    }
    if (!url) throw new Error(`Row ${i + 1} has no url.`)
    return row
  })
}

const KEYWORD = v => {
  if (!v || typeof v !== 'object') throw new Error('should be { keyword, volume, is_primary }')
  const keyword = text(200)(String(v.keyword ?? ''))
  if (!keyword) throw new Error('has a keyword with no text')
  return { keyword, volume: v.volume == null ? 0 : whole(0, 100000000)(v.volume), is_primary: v.is_primary == null ? false : bool(v.is_primary) }
}
const keywordList = v => {
  if (!Array.isArray(v) || !v.length) throw new Error('should be a list of { keyword, volume, is_primary }')
  if (v.length > 200) throw new Error('is too long (200 keywords at a time)')
  return v.map(KEYWORD)
}

const KINDS = ['gsc_pages', 'gsc_queries', 'rankings']
const KIND_TABLE = { gsc_pages: 'sitemap_version_page_metrics', gsc_queries: 'sitemap_version_queries', rankings: 'sitemap_version_keyword_positions' }
const KIND_WORDS = { gsc_pages: 'Search Console page numbers', gsc_queries: 'Search Console queries', rankings: 'rank tracker positions' }

// ─── Reading what's there ────────────────────────────────────

function need(ctx) {
  if (!ctx.access.can('sitemap')) throw new Error("This person doesn't have the sitemap switched on, so Claude can't change it. Jack can turn it on in Team access.")
}
function checkClient(clientId, ctx) {
  if (!ctx.access.can('example_client') && (ctx.exampleIds || []).includes(clientId)) throw new Error("That's the Example client, which isn't switched on for this person.")
}

const sitemapLink = async (clientId, ctx) => {
  const c = (await db.get(`clients?select=id,name&id=${eq(clientId)}`, ctx.token))[0] || { id: clientId, name: '' }
  return `${ctx.base}/sitemap/${clientSlug(c)}`
}

async function sitemapForClient(ref, ctx) {
  need(ctx)
  const c = await resolveClient(ref, ctx)
  checkClient(c.id, ctx)
  const map = (await db.get(`sitemaps?select=id,client_id,domain,review_cadence&client_id=${eq(c.id)}`, ctx.token))[0]
  if (!map) throw new Error(`${c.name} has no sitemap yet. Start it in the app first.`)
  return { c, map, link: `${ctx.base}/sitemap/${clientSlug(c)}` }
}

async function versionOf(id, ctx) {
  need(ctx)
  if (!UUID.test(String(id))) throw new Error('target should be the review version id (from get_sitemap).')
  const v = (await db.get(`sitemap_versions?select=id,name,type,period_start,period_end,sitemap_id,sitemaps(id,client_id,domain)&id=${eq(id)}`, ctx.token))[0]
  if (!v) throw new Error("Couldn't find that version. get_sitemap lists each version's id.")
  checkClient(v.sitemaps.client_id, ctx)
  if (v.type !== 'review') throw new Error(`"${v.name}" is the planning version, not a review. Numbers go on a review: add one with add_sitemap_review.`)
  return v
}

/** Every page of a sitemap, with its keywords (PostgREST pages at 1,000 rows). */
async function pagesOf(sitemapId, ctx, withKeywords = false) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const rows = await db.get(`sitemap_pages?select=id,name,url,status,is_priority,group_parent_id,sort_order${withKeywords ? ',sitemap_keywords(id,keyword,volume,is_primary,sort_order)' : ''}&sitemap_id=${eq(sitemapId)}&order=url.asc&offset=${from}&limit=1000`, ctx.token)
    out.push(...rows)
    if (rows.length < 1000) return out
  }
}

async function versionRows(table, versionId, select, ctx) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const rows = await db.get(`${table}?select=${select}&version_id=${eq(versionId)}&order=id.asc&offset=${from}&limit=1000`, ctx.token)
    out.push(...rows)
    if (rows.length < 1000) return out
  }
}

async function pageOf(target, ctx) {
  need(ctx)
  const ref = String(target || '').trim()
  let page
  if (UUID.test(ref)) {
    page = (await db.get(`sitemap_pages?select=id,name,url,sitemap_id,sitemaps(client_id)&id=${eq(ref)}`, ctx.token))[0]
    if (!page) throw new Error("Couldn't find that page. get_sitemap lists each page's id.")
  } else {
    // "Distl /seo/" or "Distl https://distl.com.au/seo/": the client, then the page's url
    const m = ref.match(/^(.*?)\s*((?:https?:\/\/|\/)\S*)$/i)
    if (!m || !m[1]) throw new Error('target should be the page id, or the client and the page url, like "Distl /seo/".')
    const { c, map } = await sitemapForClient(m[1], ctx)
    const path = sitePath(m[2], map.domain)
    page = (await db.get(`sitemap_pages?select=id,name,url,sitemap_id,sitemaps(client_id)&sitemap_id=${eq(map.id)}&url=${eq(path)}`, ctx.token))[0]
    if (!page) throw new Error(`${c.name}'s sitemap has no page at ${path}.`)
  }
  checkClient(page.sitemaps.client_id, ctx)
  page.keywords = await db.get(`sitemap_keywords?select=id,keyword,volume,is_primary,sort_order&page_id=${eq(page.id)}&order=sort_order.asc`, ctx.token)
  return page
}

// ─── Priority keywords ───────────────────────────────────────

/** A sitemap's reviews in order, with the pages (and keywords) for the default list. */
async function reviewSetting(v, ctx, pages = null) {
  const all = pages || await pagesOf(v.sitemap_id, ctx, true)
  const versions = await db.get(`sitemap_versions?select=id,name,type,sort_order,period_start,period_end&sitemap_id=${eq(v.sitemap_id)}`, ctx.token)
  const sitemap = { pages: all.map(p => ({ ...p, keywords: p.sitemap_keywords || [] })), versions }
  return { sitemap, version: versions.find(x => x.id === v.id) || v }
}

async function flaggedIn(versionId, ctx) {
  const rows = await db.get(`sitemap_version_keyword_positions?select=keyword_id&version_id=${eq(versionId)}&is_priority=is.true&limit=5000`, ctx.token)
  return new Set(rows.map(r => r.keyword_id))
}

/** The list a review starts with: the previous review's, or the primary keyword of every priority page and every page under a priority hub. */
async function defaultPriority(v, ctx, pages) {
  const { sitemap, version } = await reviewSetting(v, ctx, pages)
  const prev = previousReview(sitemap, version)
  if (prev) prev.keywordPositions = Object.fromEntries([...await flaggedIn(prev.id, ctx)].map(id => [id, { keyword_id: id, is_priority: true }]))
  return defaultPriorityKeywordIds(sitemap, version)
}

// ─── Import maths ────────────────────────────────────────────

const round1 = n => (n == null ? null : Math.round(n * 10) / 10)

/** Fold new page rows into existing ones (mode add): sum, impression-weighted position. */
function combineMetrics(a, b) {
  const wa = a.impressions || 0, wb = b.impressions || 0
  let position = a.position ?? b.position ?? null
  if (a.position != null && b.position != null) position = wa + wb ? (a.position * wa + b.position * wb) / (wa + wb) : (a.position + b.position) / 2
  return { ...a, clicks: a.clicks + b.clicks, impressions: a.impressions + b.impressions, position: round1(position) }
}

/**
 * Work out an import without writing: what rows land, what doesn't match,
 * and what replace would clear. Pure, so the tests can run it.
 */
export function planImport({ kind, rows, mode = 'replace', maxQueries = 10, pages, domain, existing, priorityDefaults = [] }) {
  const pageById = new Map(pages.map(p => [p.id, p]))
  const sitemap = { pages: pages.map(p => ({ ...p, keywords: p.sitemap_keywords || [] })) }
  const unmatched = []
  let writes = []
  let matched = 0
  let priorityPreview = null

  if (kind === 'gsc_pages' || kind === 'gsc_queries') {
    const ready = []
    const paths = new Set(pages.map(p => sitePath(p.url)))
    for (const r of rows) {
      const path = r.url ? sitePath(r.url, domain) : null
      if (r.url && !path) { unmatched.push({ url: r.url, ...(r.query ? { query: r.query } : {}), reason: 'a different site' }); continue }
      // A query that names its page goes to that page or nowhere, never to a page guessed from keywords
      if (kind === 'gsc_queries' && path && !paths.has(path)) { unmatched.push({ url: r.url, query: r.query, clicks: r.clicks }); continue }
      ready.push({ ...r, path })
    }
    if (kind === 'gsc_pages') {
      const snap = buildReviewSnapshot({ sitemap, gscPages: ready })
      matched = snap.stats.gsc_pages.matched
      unmatched.push(...snap.unmatched.pages.map(r => ({ url: r.url, clicks: r.clicks, impressions: r.impressions })))
      writes = Object.values(snap.pageMetrics)
      if (mode === 'add') {
        const old = new Map(existing.map(e => [e.page_id, e]))
        writes = writes.map(w => (old.has(w.page_id) ? combineMetrics(old.get(w.page_id), w) : w)).map(({ id, version_id, ...w }) => w)
      }
    } else {
      const snap = buildReviewSnapshot({ sitemap, gscQueries: ready.map(r => ({ ...r, url: r.url ? r.path : null })) })
      matched = snap.stats.gsc_queries.matched
      unmatched.push(...snap.unmatched.queries.map(r => ({ url: null, query: r.query, clicks: r.clicks, reason: 'no url, and no tracked keyword matches it' })))
      // Top N per page by clicks, then impressions
      const have = new Map()
      if (mode === 'add') for (const e of existing) have.set(e.page_id, (have.get(e.page_id) || 0) + 1)
      const byPage = new Map()
      for (const q of snap.queries) {
        if (!byPage.has(q.page_id)) byPage.set(q.page_id, [])
        byPage.get(q.page_id).push(q)
      }
      for (const [pageId, list] of byPage) {
        list.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
        const start = have.get(pageId) || 0
        list.slice(0, Math.max(0, maxQueries - start)).forEach((q, i) => writes.push({ ...q, sort_order: start + i }))
      }
    }
  } else {
    const snap = buildReviewSnapshot({ sitemap, rankings: rows.map(r => ({ keyword: r.keyword, position: r.position, url: r.ranking_url })) })
    matched = snap.stats.rankings.matched
    unmatched.push(...snap.unmatched.keywords.map(r => ({ keyword: r.keyword, position: r.position, reason: 'not on any page' })))
    writes = Object.values(snap.keywordPositions)

    // This review's priority list: kept as it was, rows can tick or untick
    // keywords (is_priority), and a review with no list gets the default
    const idsByText = new Map()
    for (const p of sitemap.pages) for (const k of p.keywords) {
      const t = String(k.keyword).trim().toLowerCase()
      if (!idsByText.has(t)) idsByText.set(t, [])
      idsByText.get(t).push(k.id)
    }
    const had = new Set(existing.filter(e => e.is_priority).map(e => e.keyword_id))
    const list = new Set(had)
    let explicit = false
    for (const r of rows) {
      if (r.is_priority === undefined) continue
      explicit = true
      for (const id of idsByText.get(r.keyword) || []) r.is_priority ? list.add(id) : list.delete(id)
    }
    if (!list.size && !explicit) for (const id of priorityDefaults) list.add(id)
    writes = writes.map(w => ({ ...w, is_priority: list.has(w.keyword_id) }))
    // A priority keyword the file doesn't rank shows as not ranking (replace), or keeps its position (add)
    const written = new Set(writes.map(w => w.keyword_id))
    const old = new Map(existing.map(e => [e.keyword_id, e]))
    for (const id of new Set([...list, ...had])) {
      if (written.has(id)) continue
      const e = old.get(id)
      if (!list.has(id) && !e) continue
      writes.push({ keyword_id: id, position: mode === 'add' && e ? e.position : null, ranking_url: mode === 'add' && e ? e.ranking_url : null, is_priority: list.has(id) })
    }
    const name = id => sitemap.pages.flatMap(p => p.keywords).find(k => k.id === id)?.keyword
    priorityPreview = {
      priority_keywords: list.size,
      ...(had.size ? {} : { priority_list: list.size ? 'This review had no priority keywords, so it starts with ' + (explicit ? 'the ones ticked in these rows.' : 'the default list (the last review\'s, or the primary keyword of each priority page).') : 'No priority keywords: none ticked in the rows and no priority pages for the default.' }),
      ...([...list].some(id => !had.has(id)) && had.size ? { priority_added: [...list].filter(id => !had.has(id)).map(name) } : {}),
      ...([...had].some(id => !list.has(id)) ? { priority_dropped: [...had].filter(id => !list.has(id)).map(name) } : {}),
    }
  }

  // Replace clears this kind's rows that the new ones don't overwrite
  const key = kind === 'gsc_pages' ? 'page_id' : kind === 'rankings' ? 'keyword_id' : null
  let clears = []
  if (mode === 'replace') clears = key ? existing.filter(e => !writes.some(w => w[key] === e[key])) : existing
  const replaced = mode === 'replace' ? existing.length : 0

  // Preview: top 10 pages by clicks, or the biggest movers when this version already had numbers
  let top
  if (kind === 'gsc_pages') {
    const before = new Map(existing.map(e => [e.page_id, e]))
    const lines = writes.map(w => ({ page: pageById.get(w.page_id)?.url, clicks: w.clicks, impressions: w.impressions, position: w.position, ...(before.has(w.page_id) ? { clicks_before: before.get(w.page_id).clicks } : {}) }))
    top = existing.length
      ? { biggest_movers: lines.filter(l => 'clicks_before' in l && l.clicks !== l.clicks_before).sort((a, b) => Math.abs(b.clicks - b.clicks_before) - Math.abs(a.clicks - a.clicks_before)).slice(0, 10) }
      : { top_pages_by_clicks: lines.sort((a, b) => b.clicks - a.clicks).slice(0, 10) }
  } else if (kind === 'gsc_queries') {
    const totals = new Map()
    for (const w of writes) totals.set(w.page_id, (totals.get(w.page_id) || 0) + w.clicks)
    top = { top_pages_by_query_clicks: [...totals].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, clicks]) => ({ page: pageById.get(id)?.url, clicks, queries: writes.filter(w => w.page_id === id).length })) }
  } else {
    top = { best_positions: writes.filter(w => w.position != null).sort((a, b) => a.position - b.position).slice(0, 10).map(w => ({ keyword: sitemap.pages.flatMap(p => p.keywords).find(k => k.id === w.keyword_id)?.keyword, position: w.position })) }
  }

  return {
    writes,
    clears,
    unmatched,
    preview: {
      rows_sent: rows.length,
      matched,
      unmatched: unmatched.length,
      rows_to_write: writes.length,
      ...top,
      ...(priorityPreview || {}),
      unmatched_rows: unmatched,
      replace: mode === 'replace'
        ? (existing.length ? `Clears this review's ${existing.length} existing ${KIND_WORDS[kind]} first (and their upload record). Nothing else: other kinds, other reviews and the plan stay as they are.` : `Nothing to clear: this review has no ${KIND_WORDS[kind]} yet.`)
        : `Adds to this review's ${existing.length} existing ${KIND_WORDS[kind]}${kind === 'gsc_pages' ? ' (a page already there gets the new numbers added to it)' : ''}.`,
      replaced_rows: replaced,
    },
  }
}

// ─── Writing in batches ──────────────────────────────────────

async function deleteIds(table, ids, ctx) {
  for (let i = 0; i < ids.length; i += 150) await db.delete(`${table}?id=${inList(ids.slice(i, i + 150))}`, ctx.token)
}
async function insertAll(table, rows, ctx, onConflict) {
  for (let i = 0; i < rows.length; i += 500) {
    const part = rows.slice(i, i + 500)
    if (onConflict) await db.upsert(table, part, ctx.token, onConflict)
    else await db.insert(table, part, ctx.token)
  }
}

// ─── The changes ─────────────────────────────────────────────

export const SITEMAP_ACTIONS = {
  edit_sitemap: {
    describe: `Set a sitemap's domain (needed to match Search Console URLs, like distl.com.au) or review cadence (${REVIEW_CADENCES.map(c => c.value).join(', ')}). target: the client's name.`,
    fields: { domain, review_cadence: oneOf(REVIEW_CADENCES.map(c => c.value)) },
    async load(target, fields, ctx) {
      const { c, map, link } = await sitemapForClient(target, ctx)
      return { table: 'sitemaps', op: 'update', id: map.id, before: map, where: `${c.name}'s sitemap`, link, stamp: true }
    },
  },

  add_sitemap_review: {
    describe: 'Add a review version to a sitemap, for a period\'s Search Console and ranking numbers. target: the client\'s name. period_start and period_end are the first day of the first and last month (Oct to Dec 2026 is 2026-10-01 to 2026-12-01). name defaults to the period, like "Oct – Dec 2026". It starts with the last review\'s priority keywords (or the default list). Refuses if a review already covers that period.',
    fields: { name: text(120), period_start: month, period_end: month },
    required: ['period_start', 'period_end'],
    async load(target, fields, ctx) {
      const { c, map, link } = await sitemapForClient(target, ctx)
      if (fields.period_end < fields.period_start) throw new Error('period_end is before period_start.')
      const versions = await db.get(`sitemap_versions?select=id,name,type,sort_order,period_start,period_end&sitemap_id=${eq(map.id)}`, ctx.token)
      const same = versions.find(v => v.type === 'review' && v.period_start === fields.period_start && v.period_end === fields.period_end)
      if (same) throw new Error(`${c.name} already has a review for that period: "${same.name}" (id ${same.id}). Load the numbers into that one with import_sitemap_review_data.`)
      const sort = versions.length ? Math.max(...versions.map(v => Number(v.sort_order) || 0)) + 1 : 0
      const name = fields.name || periodLabel(fields.period_start, fields.period_end)
      const row = { sitemap_id: map.id, type: 'review', ...fields, name, sort_order: sort }
      return {
        table: 'sitemap_versions', op: 'insert', row,
        where: `New review "${name}" on ${c.name}'s sitemap`,
        link,
        preview: { priority_keywords: "Starts with the last review's priority keywords, or the primary keyword of each priority page if there's no earlier list." },
        async run() {
          const saved = (await db.insert('sitemap_versions', row, ctx.token))[0]
          if (!saved) return null
          // The review starts with its priority keyword list, so Results has something to report on
          const ids = await defaultPriority({ id: saved.id, sitemap_id: map.id, type: 'review' }, ctx)
          if (ids.length) await insertAll('sitemap_version_keyword_positions', ids.map(id => ({ version_id: saved.id, keyword_id: id, is_priority: true })), ctx, 'version_id,keyword_id')
          return { id: saved.id, priority_keywords: ids.length }
        },
      }
    },
  },

  import_sitemap_review_data: {
    describe: `Load Search Console or rank tracker numbers into a review. target: the review version id. kind: gsc_pages (rows {url, clicks, impressions, position}), gsc_queries (rows {url, query, clicks, impressions, position}) or rankings (rows {keyword, position, ranking_url, is_priority}; is_priority is optional and ticks or unticks the keyword on this review's priority list. Left out, the review keeps its list, or starts with the default: the last review's list, else the primary keyword of each priority page and every page under a priority hub). rows: a list of those, or CSV text with a header row; up to ${MAX_ROWS} a call (send the rest in a second call with mode add). source: a short label of where the numbers came from, like "Ahrefs GSC, 1 Oct to 19 Dec 2026". mode: replace (default; clears only this review's rows of this kind first) or add. max_queries_per_page: queries kept per page, top by clicks (default 10). URLs match pages by path, rankings match the sitemap's keywords by text; anything that doesn't match is listed, never created.`,
    fields: { kind: oneOf(KINDS), source: text(300), rows: v => v, mode: oneOf(['replace', 'add']), max_queries_per_page: whole(1, 100) },
    required: ['kind', 'source', 'rows'],
    clean(fields) {
      return { mode: 'replace', ...fields, rows: readRows(fields.kind, fields.rows) }
    },
    async load(target, fields, ctx) {
      const v = await versionOf(target, ctx)
      const { kind, mode } = fields
      const table = KIND_TABLE[kind]
      const pages = await pagesOf(v.sitemap_id, ctx, kind !== 'gsc_pages')
      const select = { gsc_pages: 'id,page_id,clicks,impressions,position', gsc_queries: 'id,page_id,query,clicks,impressions,position,sort_order', rankings: 'id,keyword_id,position,ranking_url,is_priority' }[kind]
      const existing = await versionRows(table, v.id, select, ctx)
      const uploads = await db.get(`sitemap_version_uploads?select=id&version_id=${eq(v.id)}&kind=${eq(kind)}`, ctx.token)
      const priorityDefaults = kind === 'rankings' && !existing.some(e => e.is_priority) ? await defaultPriority(v, ctx, pages) : []
      const plan = planImport({ kind, rows: fields.rows, mode, maxQueries: fields.max_queries_per_page || 10, pages, domain: v.sitemaps.domain, existing, priorityDefaults })
      const where = `${KIND_WORDS[kind][0].toUpperCase()}${KIND_WORDS[kind].slice(1)} for the "${v.name}" review`
      const note = !v.sitemaps.domain && (kind !== 'rankings') ? ['This sitemap has no domain set, so URLs only match by path. Set it with edit_sitemap if most rows come back unmatched.'] : []
      return {
        table, where,
        link: await sitemapLink(v.sitemaps.client_id, ctx),
        // Moves if anyone changes this kind of row in the review after the proposal
        state: existing.map(e => Object.values(e).join('|')).sort(),
        preview: { ...plan.preview, ...(note.length ? { note: note[0] } : {}) },
        async run() {
          const rows = plan.writes.map(w => ({ ...w, version_id: v.id }))
          if (kind === 'gsc_pages') await insertAll(table, rows, ctx, 'version_id,page_id')
          else if (kind === 'rankings') await insertAll(table, rows, ctx, 'version_id,keyword_id')
          else await insertAll(table, rows, ctx)
          // New rows first, then the old ones go: a failure part way leaves extra rows, never none
          if (plan.clears.length) await deleteIds(table, plan.clears.map(e => e.id), ctx)
          if (mode === 'replace' && uploads.length) await deleteIds('sitemap_version_uploads', uploads.map(u => u.id), ctx)
          const upload = (await db.insert('sitemap_version_uploads', {
            version_id: v.id, kind, filename: fields.source, uploaded_by: ctx.actorName,
            row_count: fields.rows.length, matched_count: plan.preview.matched, unmatched: plan.unmatched,
          }, ctx.token))[0]
          return { id: upload?.id, written: rows.length, cleared: plan.clears.length, unmatched: plan.unmatched.length }
        },
      }
    },
  },

  set_review_priority_keywords: {
    describe: 'Set the priority keywords for a review: the list Results reports that period\'s ranking on, and counts how they moved since the review before. target: the review version id. keywords: the whole list, as keyword ids or keyword text (get_sitemap with include keywords). carry_forward: true gives every later review the same list too. The preview shows who is added and dropped on each review.',
    fields: {
      keywords: v => {
        if (!Array.isArray(v)) throw new Error('should be a list of keyword ids or keyword text')
        if (v.length > 500) throw new Error('is too long (500 keywords at most)')
        return v.map(k => String(k ?? '').trim()).filter(Boolean)
      },
      carry_forward: bool,
    },
    required: ['keywords'],
    async load(target, fields, ctx) {
      const v = await versionOf(target, ctx)
      const pages = await pagesOf(v.sitemap_id, ctx, true)
      const all = pages.flatMap(p => (p.sitemap_keywords || []).map(k => ({ ...k, page: p })))
      const byId = new Map(all.map(k => [k.id, k]))
      const ids = new Set()
      const missing = []
      const notes = []
      for (const ref of fields.keywords) {
        if (UUID.test(ref)) { byId.has(ref) ? ids.add(ref) : missing.push(ref); continue }
        const hits = all.filter(k => k.keyword.trim().toLowerCase() === ref.toLowerCase())
        if (!hits.length) { missing.push(ref); continue }
        if (hits.length > 1) notes.push(`"${ref}" is on ${hits.length} pages (${hits.map(h => h.page.url).join(', ')}); all of them go on the list. Use keyword ids to pick one.`)
        for (const h of hits) ids.add(h.id)
      }
      if (missing.length) throw new Error(`These aren't keywords on this sitemap: ${missing.join(', ')}. get_sitemap with include keywords lists them.`)
      const { sitemap, version } = await reviewSetting(v, ctx, pages)
      const reviews = sortedVersions(sitemap).filter(x => x.type === 'review')
      const at = reviews.findIndex(x => x.id === version.id)
      const targets = fields.carry_forward ? reviews.slice(at) : [reviews[at]]
      const name = id => byId.get(id)?.keyword || id
      const plans = []
      for (const t of targets) {
        const had = await flaggedIn(t.id, ctx)
        plans.push({ t, had, add: [...ids].filter(id => !had.has(id)), drop: [...had].filter(id => !ids.has(id)) })
      }
      return {
        table: 'sitemap_version_keyword_positions',
        where: `Priority keywords for the "${v.name}" review${targets.length > 1 ? ` and the ${targets.length - 1} after it` : ''}`,
        link: await sitemapLink(v.sitemaps.client_id, ctx),
        state: plans.map(p => `${p.t.id}:${[...p.had].sort().join(',')}`),
        preview: {
          priority_keywords: ids.size,
          reviews: plans.map(p => ({ review: p.t.name, ...(p.add.length ? { added: p.add.map(name) } : {}), ...(p.drop.length ? { dropped: p.drop.map(name) } : {}), ...(!p.add.length && !p.drop.length ? { unchanged: true } : {}) })),
          ...(notes.length ? { notes } : {}),
        },
        async run() {
          for (const p of plans) {
            if (p.add.length) await insertAll('sitemap_version_keyword_positions', p.add.map(id => ({ version_id: p.t.id, keyword_id: id, is_priority: true })), ctx, 'version_id,keyword_id')
            for (let i = 0; i < p.drop.length; i += 150) await db.patch(`sitemap_version_keyword_positions?version_id=${eq(p.t.id)}&keyword_id=${inList(p.drop.slice(i, i + 150))}`, { is_priority: false }, ctx.token)
          }
          return { id: v.id, reviews: plans.length, priority_keywords: ids.size }
        },
      }
    },
  },

  add_sitemap_keywords: {
    describe: 'Add keywords to a page\'s cluster. target: the page id, or the client and page url, like "Distl /seo/". keywords: [{keyword, volume, is_primary}]. A page has one primary: a new primary takes over from the old one (the preview says so), and only the first marked primary in a call counts. Keywords already on the page are skipped.',
    fields: { keywords: keywordList },
    required: ['keywords'],
    async load(target, fields, ctx) {
      const page = await pageOf(target, ctx)
      const onPage = new Set(page.keywords.map(k => k.keyword.trim().toLowerCase()))
      const skipped = [], adding = [], notes = []
      let primary = null
      for (const k of fields.keywords) {
        const low = k.keyword.toLowerCase()
        if (onPage.has(low)) { skipped.push(`${k.keyword} (already on the page)`); continue }
        if (adding.some(a => a.keyword.toLowerCase() === low)) { skipped.push(`${k.keyword} (twice in this list)`); continue }
        let isPrimary = k.is_primary
        if (isPrimary && primary) { notes.push(`"${k.keyword}" was also marked primary; only "${primary}" is, so "${k.keyword}" goes in as a secondary keyword.`); isPrimary = false }
        if (isPrimary) primary = k.keyword
        adding.push({ ...k, is_primary: isPrimary })
      }
      if (!adding.length) throw new Error(`Nothing to add: ${skipped.join(', ')}.`)
      const oldPrimary = page.keywords.find(k => k.is_primary)
      if (primary && oldPrimary) notes.push(`"${oldPrimary.keyword}" stops being the primary keyword; "${primary}" takes over.`)
      const start = page.keywords.length ? Math.max(...page.keywords.map(k => Number(k.sort_order) || 0)) + 1 : 0
      const rows = adding.map((k, i) => ({ page_id: page.id, ...k, sort_order: start + i }))
      return {
        table: 'sitemap_keywords',
        where: `Keywords on ${page.name} (${page.url})`,
        link: await sitemapLink(page.sitemaps.client_id, ctx),
        state: page.keywords.map(k => `${k.id}|${k.keyword}|${k.is_primary}`).sort(),
        preview: { adding: rows.map(r => ({ keyword: r.keyword, volume: r.volume, primary: r.is_primary })), ...(skipped.length ? { skipped } : {}), ...(notes.length ? { notes } : {}) },
        async run() {
          if (primary && oldPrimary) await db.update('sitemap_keywords', oldPrimary.id, { is_primary: false }, ctx.token)
          const saved = await db.insert('sitemap_keywords', rows, ctx.token)
          return { id: page.id, added: saved.length, skipped: skipped.length }
        },
      }
    },
  },

  edit_sitemap_keyword: {
    describe: 'Change one keyword: its text, volume, is_primary, or page_id to move it to another page on the same sitemap. target: the keyword id (get_sitemap with include keywords). Making it primary takes primary off the page\'s old one.',
    fields: { keyword: text(200), volume: whole(0, 100000000), is_primary: bool, page_id: v => { if (!UUID.test(String(v))) throw new Error('should be a page id'); return v } },
    async load(target, fields, ctx) {
      need(ctx)
      if (!UUID.test(String(target))) throw new Error('target should be the keyword id.')
      const k = (await db.get(`sitemap_keywords?select=id,page_id,keyword,volume,is_primary,sort_order,sitemap_pages(id,name,url,sitemap_id,sitemaps(client_id))&id=${eq(target)}`, ctx.token))[0]
      if (!k) throw new Error("Couldn't find that keyword. get_sitemap with include keywords lists their ids.")
      checkClient(k.sitemap_pages.sitemaps.client_id, ctx)
      const toPage = fields.page_id && fields.page_id !== k.page_id
        ? (await db.get(`sitemap_pages?select=id,name,url,sitemap_id&id=${eq(fields.page_id)}`, ctx.token))[0]
        : k.sitemap_pages
      if (!toPage) throw new Error("Couldn't find the page to move it to.")
      if (toPage.sitemap_id !== k.sitemap_pages.sitemap_id) throw new Error('That page is on a different sitemap. Keywords only move within one sitemap.')
      const siblings = await db.get(`sitemap_keywords?select=id,keyword,is_primary,sort_order&page_id=${eq(toPage.id)}`, ctx.token)
      const others = siblings.filter(s => s.id !== k.id)
      const text_ = (fields.keyword ?? k.keyword).trim().toLowerCase()
      if (others.some(s => s.keyword.trim().toLowerCase() === text_)) throw new Error(`${toPage.url} already has "${fields.keyword ?? k.keyword}".`)
      const moving = toPage.id !== k.page_id
      const update = { ...fields }
      const otherPrimary = others.find(s => s.is_primary)
      const notes = []
      let wantPrimary = 'is_primary' in fields ? fields.is_primary : k.is_primary
      if (moving && !('is_primary' in fields) && k.is_primary && otherPrimary) {
        wantPrimary = false
        update.is_primary = false
        notes.push(`${toPage.url} already has "${otherPrimary.keyword}" as primary, so this one moves as a secondary keyword. Set is_primary true to swap them.`)
      }
      if (moving) update.sort_order = others.length ? Math.max(...others.map(s => Number(s.sort_order) || 0)) + 1 : 0
      const demote = wantPrimary && otherPrimary ? otherPrimary : null
      if (demote) notes.push(`"${demote.keyword}" stops being the primary keyword on ${toPage.url}.`)
      if (moving) notes.push(`Moves from ${k.sitemap_pages.url} to ${toPage.url}.`)
      return {
        table: 'sitemap_keywords',
        where: `Keyword "${k.keyword}" on ${k.sitemap_pages.url}`,
        link: await sitemapLink(k.sitemap_pages.sitemaps.client_id, ctx),
        before: k,
        state: [`${k.keyword}|${k.volume}|${k.is_primary}|${k.page_id}`, ...siblings.map(s => `${s.id}|${s.is_primary}`).sort()],
        preview: notes.length ? { notes } : undefined,
        async run() {
          if (demote) await db.update('sitemap_keywords', demote.id, { is_primary: false }, ctx.token)
          const saved = (await db.update('sitemap_keywords', k.id, update, ctx.token))[0]
          if (!saved) throw new Error("The database didn't save it (this person may not be allowed to change it).")
          return { id: saved.id }
        },
      }
    },
  },
}

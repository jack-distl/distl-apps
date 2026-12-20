// The Claude connector's sitemap changes (api/_lib/mcp/sitemap.js), run end
// to end against a small in-memory stand-in for the database: propose shows
// the preview and saves nothing, apply writes, replace doesn't double up,
// unmatched rows are listed and never created, and the switch is checked.
import assert from 'node:assert/strict'

process.env.MCP_CHANGE_SECRET = 'test-secret'
const { db } = await import('../api/_lib/mcp/db.js')
const { proposeChange, applyChange, cleanFields } = await import('../api/_lib/mcp/changes.js')
const { planImport, readRows, month, MAX_ROWS } = await import('../api/_lib/mcp/sitemap.js')
const { sitePath } = await import('../src/lib/sitemap/tree.js')

let passed = 0
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { passed++ }, err => { console.error(`✗ ${name}\n  ${err.stack}`); process.exitCode = 1 })

// ─── A tiny PostgREST ────────────────────────────────────────

let seq = 0
const id = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`
let T
const PARENT = { sitemaps: 'sitemap_id', sitemap_pages: 'page_id', clients: 'client_id' }
const CHILD = { sitemap_keywords: 'page_id', sitemap_versions: 'sitemap_id', sitemap_version_page_metrics: 'version_id', sitemap_version_queries: 'version_id', sitemap_version_keyword_positions: 'version_id' }

function embeds(select) {
  const out = []
  let depth = 0, start = 0, name = ''
  for (let i = 0; i < select.length; i++) {
    const ch = select[i]
    if (ch === '(') { if (depth === 0) { name = select.slice(start, i).split(',').pop().trim(); start = i + 1 } depth++ }
    else if (ch === ')') { depth--; if (depth === 0) { out.push([name, select.slice(start, i)]); start = i + 1 } }
    else if (ch === ',' && depth === 0) start = i + 1
  }
  return out
}
function expand(table, row, select) {
  const r = { ...row }
  for (const [name, inner] of embeds(select)) {
    if (PARENT[name]) r[name] = expand(name, T[name].find(x => x.id === row[PARENT[name]]) || null, inner)
    else if (inner === 'count') r[name] = [{ count: T[name].filter(x => x[CHILD[name]] === row.id).length }]
    else r[name] = T[name].filter(x => x[CHILD[name]] === row.id).map(x => expand(name, x, inner))
  }
  return r
}
function parse(path) {
  const [table, qs = ''] = path.split('?')
  const params = qs ? qs.split('&').map(p => { const i = p.indexOf('='); return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))] }) : []
  return { table, params }
}
function filtered(table, params) {
  let rows = T[table]
  for (const [k, v] of params) {
    if (['select', 'order', 'offset', 'limit', 'on_conflict'].includes(k)) continue
    const [op, ...rest] = v.split('.')
    const val = rest.join('.')
    if (op === 'eq') rows = rows.filter(r => String(r[k]) === val)
    else if (op === 'in') { const set = new Set(val.slice(1, -1).split(',').map(decodeURIComponent)); rows = rows.filter(r => set.has(String(r[k]))) }
    else if (op === 'like') rows = rows.filter(r => String(r[k]).startsWith(val.replace(/\*$/, '')))
    else if (op === 'lt') rows = rows.filter(r => String(r[k]) < val)
    else if (op === 'is') rows = rows.filter(r => String(!!r[k]) === val)
    else throw new Error(`fake db: no ${op}`)
  }
  return rows
}
function install({ canWrite = () => true } = {}) {
  db.get = async path => {
    const { table, params } = parse(path)
    const p = Object.fromEntries(params)
    let rows = filtered(table, params)
    if (p.order) { const [col, dir] = p.order.split('.'); rows = [...rows].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'desc' ? -1 : 1)) }
    rows = rows.slice(Number(p.offset || 0), p.limit ? Number(p.offset || 0) + Number(p.limit) : undefined)
    return rows.map(r => expand(table, r, p.select || '*'))
  }
  db.insert = async (table, row) => {
    if (!canWrite(table)) return []
    const list = (Array.isArray(row) ? row : [row]).map(r => ({ id: id(), ...r }))
    if (table === 'sitemap_keywords') for (const r of list) if (r.is_primary && T[table].some(k => k.page_id === r.page_id && k.is_primary)) throw new Error('one primary per page')
    T[table].push(...list)
    return list
  }
  db.upsert = async (table, row, token, onConflict) => {
    const keys = onConflict.split(',')
    const out = []
    for (const r of row) {
      const hit = T[table].find(x => keys.every(k => x[k] === r[k]))
      if (hit) { Object.assign(hit, r); out.push(hit) } else { const n = { id: id(), ...r }; T[table].push(n); out.push(n) }
    }
    return out
  }
  db.update = async (table, rowId, fields) => {
    if (!canWrite(table)) return []
    const hit = T[table].find(x => x.id === rowId)
    if (!hit) return []
    if (table === 'sitemap_keywords' && fields.is_primary && T[table].some(k => k.id !== rowId && k.page_id === (fields.page_id || hit.page_id) && k.is_primary)) throw new Error('one primary per page')
    Object.assign(hit, fields)
    return [hit]
  }
  db.patch = async (path, fields) => {
    const { table, params } = parse(path)
    for (const r of filtered(table, params)) Object.assign(r, fields)
    return []
  }
  db.delete = async path => {
    const { table, params } = parse(path)
    const gone = new Set(filtered(table, params))
    T[table] = T[table].filter(r => !gone.has(r))
    return []
  }
}

function seed() {
  seq = 0
  T = Object.fromEntries(['clients', 'sitemaps', 'sitemap_pages', 'sitemap_keywords', 'sitemap_versions', 'sitemap_version_uploads', 'sitemap_version_page_metrics', 'sitemap_version_queries', 'sitemap_version_keyword_positions', 'assistant_proposals', 'assistant_changes'].map(t => [t, []]))
  const client = { id: id(), name: 'Distl', abbreviation: 'DIS', stage: 'active', is_active: true, is_example: false }
  const example = { id: id(), name: 'Saltbrook Homes', abbreviation: 'SBH', stage: 'active', is_active: true, is_example: true }
  T.clients.push(client, example)
  const map = { id: id(), client_id: client.id, domain: null, review_cadence: 'quarterly' }
  const exMap = { id: id(), client_id: example.id, domain: 'saltbrook.example', review_cadence: 'quarterly' }
  T.sitemaps.push(map, exMap)
  const page = (url, name) => { const p = { id: id(), sitemap_id: map.id, url, name, status: 'keep' }; T.sitemap_pages.push(p); return p }
  const pages = { home: page('/', 'Home'), seo: page('/seo/', 'SEO'), ads: page('/google-ads/', 'Google Ads'), about: page('/about/', 'About') }
  const kw = (p, keyword, is_primary, sort_order) => { const k = { id: id(), page_id: p.id, keyword, volume: 100, is_primary, sort_order }; T.sitemap_keywords.push(k); return k }
  kw(pages.seo, 'seo perth', true, 0)
  kw(pages.seo, 'seo agency perth', false, 1)
  kw(pages.ads, 'google ads perth', true, 0)
  T.sitemap_versions.push({ id: id(), sitemap_id: map.id, name: 'Current site', type: 'plan', sort_order: 0, period_start: null, period_end: null })
  T.sitemap_versions.push({ id: id(), sitemap_id: exMap.id, name: 'Proposed', type: 'plan', sort_order: 0 })
  return { client, example, map, pages }
}

const ctxFor = (switches = { sitemap: true }) => ({
  user: { id: 'u1', email: 'jack@example.com' }, token: 't', base: 'https://app',
  access: { can: k => !!switches[k], isAdmin: false, planServices: [] },
  actorName: 'Jack', exampleIds: T.clients.filter(c => c.is_example).map(c => c.id),
})

const ctxCache = () => { const c = ctxFor(); return c }
const run = async (action, target, fields, ctx = ctxCache()) => {
  const p = await proposeChange({ action, target, fields }, ctx)
  return { p, applied: await applyChange({ change: p.change }, ctx) }
}

// The Search Console page rows of the brief's Distl example, in small
const gscPages = [
  { url: 'https://distl.com.au/', clicks: 300, impressions: 9000, position: 4.2 },
  { url: 'https://www.distl.com.au/seo/', clicks: 80, impressions: 2000, position: 6 },
  { url: 'https://distl.com.au/seo/?utm_source=x', clicks: 20, impressions: 2000, position: 10 },
  { url: 'https://distl.com.au/google-ads', clicks: 40, impressions: 1000, position: 8.1 },
  { url: 'https://distl.com.au/marketing/old-page/', clicks: 5, impressions: 300, position: 30 },
  { url: 'https://distl.com.au/wp-content/uploads/2019/x.html', clicks: 1, impressions: 50, position: 40 },
  { url: 'https://another-site.com/seo/', clicks: 9, impressions: 90, position: 9 },
]

// ─── The URL rule ────────────────────────────────────────────

await ok('URLs match by path: protocol, www, the domain, query and anchor come off', () => {
  assert.equal(sitePath('https://www.Distl.com.au/SEO?x=1#top', 'distl.com.au'), '/seo/')
  assert.equal(sitePath('distl.com.au/seo', 'distl.com.au'), '/seo/')
  assert.equal(sitePath('/seo', null), '/seo/')
  assert.equal(sitePath('https://distl.com.au', 'www.distl.com.au'), '/')
  assert.equal(sitePath('https://another-site.com/seo/', 'distl.com.au'), null)
})

await ok('review months read as the first of the month', () => {
  assert.equal(month('2026-10'), '2026-10-01')
  assert.equal(month('2026-12-19'), '2026-12-01')
  assert.equal(month('Dec 2026'), '2026-12-01')
  assert.throws(() => month('Q4'), /should be a month/)
})

// ─── The brief's tests ───────────────────────────────────────

await ok('1. domain, then the Oct to Dec review, then the page numbers', async () => {
  const { map, pages } = seed()
  install()
  const d = await run('edit_sitemap', 'Distl', { domain: 'https://www.Distl.com.au/' })
  assert.deepEqual(d.p.changes, [{ field: 'domain', before: null, after: 'distl.com.au' }])
  assert.equal(map.domain, 'distl.com.au')

  const r = await run('add_sitemap_review', 'Distl', { period_start: '2026-10-01', period_end: '2026-12-01' })
  const review = T.sitemap_versions.find(v => v.id === r.applied.id)
  assert.equal(review.name, 'Oct – Dec 2026')
  assert.equal(review.type, 'review')
  assert.equal(review.sort_order, 1)
  await assert.rejects(proposeChange({ action: 'add_sitemap_review', target: 'Distl', fields: { period_start: '2026-10', period_end: '2026-12' } }, ctxFor()), /already has a review for that period: "Oct – Dec 2026"/)

  const ctx = ctxFor()
  const p = await proposeChange({ action: 'import_sitemap_review_data', target: review.id, fields: { kind: 'gsc_pages', source: 'Ahrefs GSC, 1 Oct to 19 Dec 2026', rows: gscPages } }, ctx)
  assert.equal(T.sitemap_version_page_metrics.length, 0, 'propose saves nothing')
  assert.equal(p.preview.matched, 4)
  assert.equal(p.preview.unmatched, 3)
  assert.deepEqual(p.preview.unmatched_rows.map(u => u.url), ['https://another-site.com/seo/', 'https://distl.com.au/marketing/old-page/', 'https://distl.com.au/wp-content/uploads/2019/x.html'])
  assert.equal(p.preview.top_pages_by_clicks[0].page, '/')
  assert.match(p.preview.replace, /Nothing to clear/)
  await applyChange({ change: p.change }, ctx)

  const seo = T.sitemap_version_page_metrics.find(m => m.page_id === pages.seo.id)
  assert.equal(seo.clicks, 100, 'with and without a query string add up')
  assert.equal(seo.impressions, 4000)
  assert.equal(seo.position, 8, 'impression weighted position')
  assert.equal(T.sitemap_version_page_metrics.length, 3)
  const up = T.sitemap_version_uploads
  assert.equal(up.length, 1)
  assert.deepEqual({ kind: up[0].kind, filename: up[0].filename, uploaded_by: up[0].uploaded_by, row_count: up[0].row_count, matched_count: up[0].matched_count, unmatched: up[0].unmatched.length },
    { kind: 'gsc_pages', filename: 'Ahrefs GSC, 1 Oct to 19 Dec 2026', uploaded_by: 'Jack', row_count: 7, matched_count: 4, unmatched: 3 })
  assert.equal(T.assistant_changes.at(-1).fields.rows, '7 rows', 'the change log keeps a count, not the rows')
})

await ok('2. the same import again with replace doesn\'t double up', async () => {
  const review = T.sitemap_versions.find(v => v.name === 'Oct – Dec 2026')
  const before = T.sitemap_version_page_metrics.length
  const p = await proposeChange({ action: 'import_sitemap_review_data', target: review.id, fields: { kind: 'gsc_pages', source: 'Ahrefs GSC again', rows: gscPages.map(r => ({ ...r, clicks: r.clicks + 1 })) } }, ctxFor())
  assert.match(p.preview.replace, /Clears this review's 3 existing Search Console page numbers/)
  assert.ok(p.preview.biggest_movers.length, 'a re-run shows movers, not the top pages')
  await applyChange({ change: p.change }, ctxFor())
  assert.equal(T.sitemap_version_page_metrics.length, before)
  assert.equal(T.sitemap_version_uploads.length, 1, 'the old upload record goes with its rows')
  assert.equal(T.sitemap_version_uploads[0].filename, 'Ahrefs GSC again')
})

await ok('3. two primaries in one call: the first wins and the preview says so', async () => {
  const p = await proposeChange({ action: 'add_sitemap_keywords', target: 'Distl /seo/', fields: { keywords: [
    { keyword: 'SEO Perth', volume: 10, is_primary: false },
    { keyword: 'search engine optimisation perth', volume: 300, is_primary: true },
    { keyword: 'seo company perth', volume: 200, is_primary: true },
  ] } }, ctxFor())
  assert.deepEqual(p.preview.skipped, ['SEO Perth (already on the page)'])
  assert.match(p.preview.notes.join(' '), /"seo company perth" was also marked primary; only "search engine optimisation perth" is/)
  assert.match(p.preview.notes.join(' '), /"seo perth" stops being the primary keyword/)
  await applyChange({ change: p.change }, ctxFor())
  const seo = T.sitemap_pages.find(x => x.url === '/seo/')
  const kws = T.sitemap_keywords.filter(k => k.page_id === seo.id)
  assert.deepEqual(kws.filter(k => k.is_primary).map(k => k.keyword), ['search engine optimisation perth'])
  assert.equal(kws.length, 4)
})

await ok('4. a ranking for a keyword on no page is listed and not written', async () => {
  const review = T.sitemap_versions.find(v => v.name === 'Oct – Dec 2026')
  const p = await proposeChange({ action: 'import_sitemap_review_data', target: review.id, fields: { kind: 'rankings', source: 'Ahrefs Rank Tracker', rows: [
    { keyword: 'Google Ads Perth', position: 3, ranking_url: 'https://distl.com.au/google-ads/' },
    { keyword: 'branding agency sydney', position: 40, ranking_url: null },
  ] } }, ctxFor())
  assert.equal(p.preview.matched, 1)
  assert.deepEqual(p.preview.unmatched_rows, [{ keyword: 'branding agency sydney', position: 40, reason: 'not on any page' }])
  await applyChange({ change: p.change }, ctxFor())
  assert.equal(T.sitemap_version_keyword_positions.length, 1)
  assert.equal(T.sitemap_keywords.some(k => k.keyword === 'branding agency sydney'), false, 'nothing is created')
})

await ok('5. without the sitemap switch every new change refuses, and the Example client stays out', async () => {
  const review = T.sitemap_versions.find(v => v.name === 'Oct – Dec 2026')
  const kw = T.sitemap_keywords[0]
  const no = ctxFor({ seo_plan: true })
  const tries = [
    ['edit_sitemap', 'Distl', { domain: 'distl.com.au' }],
    ['add_sitemap_review', 'Distl', { period_start: '2027-01', period_end: '2027-03' }],
    ['import_sitemap_review_data', review.id, { kind: 'gsc_pages', source: 'x', rows: gscPages }],
    ['add_sitemap_keywords', 'Distl /seo/', { keywords: [{ keyword: 'new one' }] }],
    ['edit_sitemap_keyword', kw.id, { volume: 5 }],
  ]
  for (const [action, target, fields] of tries) await assert.rejects(proposeChange({ action, target, fields }, no), /doesn't have the sitemap switched on/, action)
  await assert.rejects(proposeChange({ action: 'edit_sitemap', target: 'Saltbrook', fields: { domain: 'x.com' } }, ctxFor()), /No client called|Example client/)
})

// ─── The rest ────────────────────────────────────────────────

await ok('a big import waits on the server and the change code stays short', async () => {
  const review = T.sitemap_versions.find(v => v.name === 'Oct – Dec 2026')
  const rows = Array.from({ length: 600 }, (_, i) => ({ url: `https://distl.com.au/blog/post-${i}/`, query: `query ${i}`, clicks: i, impressions: i * 10, position: 5 }))
  rows.push({ url: 'https://distl.com.au/seo/', query: 'seo perth', clicks: 50, impressions: 500, position: 2 })
  const ctx = ctxFor()
  const p = await proposeChange({ action: 'import_sitemap_review_data', target: review.id, fields: { kind: 'gsc_queries', source: 'GSC queries', rows } }, ctx)
  assert.ok(p.change.length < 600, `code is ${p.change.length} characters`)
  assert.equal(T.assistant_proposals.length, 1)
  assert.equal(p.preview.matched, 1)
  assert.equal(p.preview.unmatched, 600, 'a query naming a page that isn\'t on the sitemap is never guessed onto another page')
  await applyChange({ change: p.change }, ctx)
  assert.equal(T.sitemap_version_queries.length, 1)
  assert.equal(T.assistant_proposals.length, 0, 'cleared once applied')
})

await ok('held rows that changed on the server are refused', async () => {
  const review = T.sitemap_versions.find(v => v.name === 'Oct – Dec 2026')
  const rows = Array.from({ length: 100 }, (_, i) => ({ url: 'https://distl.com.au/', clicks: i, impressions: i, position: 1 }))
  const p = await proposeChange({ action: 'import_sitemap_review_data', target: review.id, fields: { kind: 'gsc_pages', source: 'x', rows } }, ctxFor())
  T.assistant_proposals[0].fields.rows[0].clicks = 99999
  await assert.rejects(applyChange({ change: p.change }, ctxFor()), /aren't on the server any more/)
  T.assistant_proposals = []
})

await ok('a change to the review\'s rows after the proposal stops the apply', async () => {
  const review = T.sitemap_versions.find(v => v.name === 'Oct – Dec 2026')
  const p = await proposeChange({ action: 'import_sitemap_review_data', target: review.id, fields: { kind: 'gsc_pages', source: 'x', rows: gscPages.slice(0, 2) } }, ctxFor())
  T.sitemap_version_page_metrics[0].clicks += 1
  await assert.rejects(applyChange({ change: p.change }, ctxFor()), /Someone has changed this/)
})

await ok('queries keep the top 10 per page by clicks, or max_queries_per_page', () => {
  const pages = [{ id: 'p1', url: '/seo/', sitemap_keywords: [] }]
  const rows = Array.from({ length: 15 }, (_, i) => ({ url: '/seo/', query: `q${i}`, clicks: i, impressions: 1, position: 1 }))
  const ten = planImport({ kind: 'gsc_queries', rows, pages, domain: null, existing: [] })
  assert.equal(ten.writes.length, 10)
  assert.deepEqual(ten.writes.slice(0, 2).map(w => w.query), ['q14', 'q13'])
  assert.equal(planImport({ kind: 'gsc_queries', rows, maxQueries: 3, pages, domain: null, existing: [] }).writes.length, 3)
})

await ok('mode add folds new page numbers into what\'s there and clears nothing', () => {
  const pages = [{ id: 'p1', url: '/seo/' }]
  const existing = [{ id: 'm1', page_id: 'p1', clicks: 10, impressions: 100, position: 4 }]
  const plan = planImport({ kind: 'gsc_pages', mode: 'add', rows: [{ url: '/seo/?a', clicks: 5, impressions: 300, position: 8 }], pages, domain: null, existing })
  assert.deepEqual(plan.writes, [{ page_id: 'p1', clicks: 15, impressions: 400, position: 7 }])
  assert.equal(plan.clears.length, 0)
})

await ok('rows come as a list or as CSV text, up to 1,000 a call', () => {
  const csv = 'Page,Clicks,Impressions,Position\nhttps://distl.com.au/seo/,12,340,5.5\n'
  assert.deepEqual(readRows('gsc_pages', csv), [{ url: 'https://distl.com.au/seo/', clicks: 12, impressions: 340, position: 5.5 }])
  assert.equal(readRows('rankings', 'Keyword,Position,URL\nSEO Perth,3,https://distl.com.au/seo/')[0].keyword, 'seo perth')
  assert.throws(() => readRows('gsc_pages', Array.from({ length: MAX_ROWS + 1 }, () => ({ url: '/' }))), /Send up to 1000 at a time/)
  assert.throws(() => cleanFields('import_sitemap_review_data', { kind: 'gsc_pages', rows: [] }), /needs source/)
  assert.throws(() => cleanFields('import_sitemap_review_data', { kind: 'clicks', source: 'x', rows: [] }), /kind should be one of/)
})

await ok('a keyword moves to another page, and a primary there keeps its place unless asked', async () => {
  seed(); install()
  const seoPrimary = T.sitemap_keywords.find(k => k.keyword === 'seo perth')
  const ads = T.sitemap_pages.find(p => p.url === '/google-ads/')
  const p = await proposeChange({ action: 'edit_sitemap_keyword', target: seoPrimary.id, fields: { page_id: ads.id } }, ctxFor())
  assert.match(p.preview.notes.join(' '), /already has "google ads perth" as primary, so this one moves as a secondary keyword/)
  await applyChange({ change: p.change }, ctxFor())
  assert.equal(seoPrimary.page_id, ads.id)
  assert.equal(seoPrimary.is_primary, false)
  await run('edit_sitemap_keyword', seoPrimary.id, { is_primary: true })
  assert.deepEqual(T.sitemap_keywords.filter(k => k.page_id === ads.id && k.is_primary).map(k => k.keyword), ['seo perth'])
})

await ok('the planning version takes no numbers', async () => {
  const plan = T.sitemap_versions.find(v => v.type === 'plan')
  await assert.rejects(proposeChange({ action: 'import_sitemap_review_data', target: plan.id, fields: { kind: 'gsc_pages', source: 'x', rows: gscPages } }, ctxFor()), /planning version, not a review/)
})

// ─── Priority keywords per review ────────────────────────────

await ok('a new review starts with the default priority list, then copies the last one', async () => {
  const { pages } = seed()
  install()
  pages.seo.is_priority = true
  const a = await run('add_sitemap_review', 'Distl', { period_start: '2026-01-01', period_end: '2026-03-01' })
  const seoPerth = T.sitemap_keywords.find(k => k.keyword === 'seo perth')
  const adsPerth = T.sitemap_keywords.find(k => k.keyword === 'google ads perth')
  const flagged = vid => T.sitemap_version_keyword_positions.filter(r => r.version_id === vid && r.is_priority).map(r => r.keyword_id)
  assert.deepEqual(flagged(a.applied.id), [seoPerth.id], 'first review: the primary keyword of each priority page')
  assert.equal(a.applied.priority_keywords, 1)

  // Rankings keep the list, and a row can tick another keyword on
  const p = await proposeChange({ action: 'import_sitemap_review_data', target: a.applied.id, fields: { kind: 'rankings', source: 'Ahrefs', rows: [
    { keyword: 'seo perth', position: 9 },
    { keyword: 'google ads perth', position: 4, is_priority: true },
  ] } }, ctxFor())
  assert.equal(p.preview.priority_keywords, 2)
  assert.deepEqual(p.preview.priority_added, ['google ads perth'])
  await applyChange({ change: p.change }, ctxFor())
  assert.deepEqual(flagged(a.applied.id).sort(), [seoPerth.id, adsPerth.id].sort())
  assert.equal(T.sitemap_version_keyword_positions.find(r => r.version_id === a.applied.id && r.keyword_id === seoPerth.id).position, 9)

  const b = await run('add_sitemap_review', 'Distl', { period_start: '2026-04-01', period_end: '2026-06-01' })
  assert.deepEqual(flagged(b.applied.id).sort(), [seoPerth.id, adsPerth.id].sort(), 'later reviews copy the last list')

  // A replace that leaves a priority keyword out keeps it on the list, not ranking
  await run('import_sitemap_review_data', b.applied.id, { kind: 'rankings', source: 'Ahrefs', rows: [{ keyword: 'seo perth', position: 7 }] })
  const ads = T.sitemap_version_keyword_positions.find(r => r.version_id === b.applied.id && r.keyword_id === adsPerth.id)
  assert.equal(ads.is_priority, true)
  assert.equal(ads.position, null)
})

await ok('set_review_priority_keywords changes one review, or carries forward', async () => {
  const [a, b] = T.sitemap_versions.filter(v => v.type === 'review').sort((x, y) => x.period_start < y.period_start ? -1 : 1)
  const flagged = vid => T.sitemap_version_keyword_positions.filter(r => r.version_id === vid && r.is_priority).map(r => T.sitemap_keywords.find(k => k.id === r.keyword_id).keyword).sort()
  const p = await proposeChange({ action: 'set_review_priority_keywords', target: a.id, fields: { keywords: ['seo perth', 'seo agency perth'] } }, ctxFor())
  assert.deepEqual(p.preview.reviews, [{ review: 'Jan – Mar 2026', added: ['seo agency perth'], dropped: ['google ads perth'] }])
  await applyChange({ change: p.change }, ctxFor())
  assert.deepEqual(flagged(a.id), ['seo agency perth', 'seo perth'])
  assert.deepEqual(flagged(b.id), ['google ads perth', 'seo perth'], 'later reviews untouched without carry_forward')

  await run('set_review_priority_keywords', a.id, { keywords: ['seo perth'], carry_forward: true })
  assert.deepEqual(flagged(a.id), ['seo perth'])
  assert.deepEqual(flagged(b.id), ['seo perth'], 'carry_forward gives later reviews the same list')
  await assert.rejects(proposeChange({ action: 'set_review_priority_keywords', target: a.id, fields: { keywords: ['nope'] } }, ctxFor()), /aren't keywords on this sitemap: nope/)

  const { getSitemap } = await import('../api/_lib/mcp/reads.js')
  const got = await getSitemap({ client: 'Distl' }, ctxFor())
  const seoPerth = T.sitemap_keywords.find(k => k.keyword === 'seo perth')
  assert.deepEqual(got.sitemap.versions.filter(v => v.type === 'review').map(v => v.priority_keyword_ids), [[seoPerth.id], [seoPerth.id]])
})

console.log(`${passed} connector sitemap checks passed`)

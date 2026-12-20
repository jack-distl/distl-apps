// The live-site fetch and the tidy step, on the shape of distl.com.au:
// a Yoast index of six files where one times out once, team profiles at
// /team/<name>/ with the team page at /about/team/.
//   node scripts/sitemap-fetch-tidy.test.mjs

import { looseFolders, suggestParentFor, showUnderTargets } from '../src/lib/sitemap/tidy.js'
import { buildVisualSilos } from '../src/lib/sitemap/tree.js'

let failures = 0
const check = (c, m) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures++ }

const O = 'https://example.com.au'
const urlset = paths => `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${O}${p}</loc></url>`).join('')}</urlset>`
const index = files => `<?xml version="1.0"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files.map(f => `<sitemap><loc>${O}/${f}</loc></sitemap>`).join('')}</sitemapindex>`

const team = ['amber-beck', 'tom-porter', 'jack-headford'].map(n => `/team/${n}/`)
const pagesXml = ['/', '/seo/', '/seo/local-seo/', '/about/', '/about/team/', '/services/', '/contact-us/']
const site = {
  '/robots.txt': 'User-agent: *\nSitemap: ' + O + '/sitemap_index.xml',
  '/sitemap_index.xml': index(['post-sitemap.xml', 'page-sitemap.xml', 'team-sitemap.xml', 'local-sitemap.xml']),
  '/post-sitemap.xml': urlset(['/insights/', '/insights/a-post/']),
  '/page-sitemap.xml': urlset(pagesXml),
  '/team-sitemap.xml': urlset(team),
}
let pageAttempts = 0

// ─── 1. Fetch ──────────────────────────────────────────────
console.log('Fetching an index where one file times out once and one is blocked')
process.env.SUPABASE_URL = 'https://supabase.test'
globalThis.fetch = async (url) => {
  const u = new URL(url)
  if (u.hostname === 'supabase.test') return new Response(JSON.stringify({ id: 'u1', email: 'x@y' }), { status: 200 })
  if (u.pathname === '/page-sitemap.xml' && ++pageAttempts === 1) { const e = new Error('aborted'); e.name = 'AbortError'; throw e }
  if (u.pathname === '/local-sitemap.xml') return new Response('nope', { status: 403 })
  const body = site[u.pathname]
  return body ? new Response(body, { status: 200 }) : new Response('', { status: 404 })
}
const { default: handler } = await import('../api/sitemap/fetch.js')
function call(query) {
  return new Promise(resolve => {
    const res = { code: 200, status(c) { this.code = c; return this }, json(b) { resolve({ code: this.code, body: b }) } }
    handler({ method: 'GET', query, headers: { authorization: 'Bearer t' } }, res)
  })
}
const r = await call({ url: 'example.com.au' })
const paths = r.body.urls.map(u => new URL(u.loc).pathname)
check(r.code === 200, 'answers 200')
check(pathsHave(paths, pagesXml), 'page-sitemap.xml lands after a retry (services, about, contact)')
check(pathsHave(paths, team), 'team profiles land')
const local = r.body.files.find(f => f.url.endsWith('local-sitemap.xml'))
check(local && !local.ok && /Blocked/.test(local.error), `a blocked file is listed as failed with why (${local?.error})`)
check(r.body.files.find(f => f.url.endsWith('page-sitemap.xml'))?.count === pagesXml.length, 'each file says how many pages it gave')
const again = await call({ url: `${O}/team-sitemap.xml`, only: '1' })
check(again.body.urls.length === team.length && again.body.files.length === 1, 'Retry (only=1) reads just that file')
function pathsHave(all, want) { return want.every(p => all.includes(p)) }

// ─── 2. Tidy ───────────────────────────────────────────────
console.log('Tidy: loose folders and their suggested parent')
const pages = [...pagesXml, ...team, '/insights/', '/insights/a-post/', '/works/x/', '/works/y/'].map((url, i) => ({ id: `p${i}`, url, name: url, sort_order: i }))
const groups = looseFolders(pages)
const teamGroup = groups.find(g => g.folder === '/team/')
check(teamGroup?.pages.length === 3, '/team/ pages are found as loose (no /team/ page)')
check(teamGroup?.suggestion?.url === '/about/team/', 'suggested parent for /team/ is /about/team/')
check(!groups.some(g => g.folder === '/insights/' || g.folder === '/seo/'), 'folders with their own page are not loose')
check(groups.find(g => g.folder === '/works/')?.suggestion === null, 'no made-up suggestion when nothing matches')
check(suggestParentFor('works', [{ id: 'a', url: '/our-work/', name: 'Our work' }])?.id === 'a', 'aliases match (works → our-work)')

console.log('Showing them under the suggestion groups them on the board')
const grouped = pages.map(p => (teamGroup.pages.includes(p) ? { ...p, group_parent_id: teamGroup.suggestion.id } : p))
check(looseFolders(grouped).every(g => g.folder !== '/team/'), 'grouped pages are no longer loose')
const { silos } = buildVisualSilos(grouped)
const about = silos.find(s => s.root.url === '/about/')
check(team.every(t => about.children.some(c => c.url === t)), 'team profiles sit in the About column under Team')
check(!silos.some(s => team.includes(s.root.url)), 'and no longer have a column each')
const targets = showUnderTargets(grouped, [grouped.find(p => p.url === '/about/').id])
check(!targets.some(t => t.url === '/about/team/' || team.includes(t.url)), "a page can't be moved under its own children")

if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1) }
console.log('\nAll fetch and tidy checks passed')

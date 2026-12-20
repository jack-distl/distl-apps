// Tests for the client snapshot (src/lib/clientSnapshot.js): the one-page
// link a client opens with no login. Built from the Example client.
//
//   node scripts/client-snapshot.test.mjs

const ex = await import('../src/lib/exampleClient.js')
const results = await import('../src/lib/results.js')
const summaryLib = await import('../src/lib/clientSummary.js')
const snap = await import('../src/lib/clientSnapshot.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Against what we expected')
check(snap.verdict(110, 100) === 'ahead' && snap.verdict(100, 100) === 'expected' && snap.verdict(96, 100) === 'expected' && snap.verdict(90, 100) === 'short', 'ahead at 10% over, as expected from 5% under, else a little short')
check(snap.verdict(120, 150, true) === 'ahead' && snap.verdict(152, 145, true) === 'expected' && snap.verdict(200, 150, true) === 'short', 'lower is better flips it')
check(snap.verdict(null, 100) === null && snap.verdict(5, '') === null, 'no verdict without both numbers')
const b = snap.bar(50, 100)
check(b.tick > b.fill && b.tick < 100, 'the bar leaves room past the target')
const tok = snap.snapshotToken()
check(/^[a-zA-Z2-9]{24}$/.test(tok) && tok !== snap.snapshotToken(), 'tokens are 24 random characters')

console.log('The Example')
const data = ex.exampleClient()
const T = Object.fromEntries(data.tables.map(t => [t.table, t.rows]))
const sitemap = {
  ...T.sitemaps[0],
  pages: T.sitemap_pages.map(p => ({ ...p, keywords: T.sitemap_keywords.filter(k => k.page_id === p.id) })),
  versions: T.sitemap_versions.map(v => ({ ...v,
    pageMetrics: Object.fromEntries(T.sitemap_version_page_metrics.filter(m => m.version_id === v.id).map(m => [m.page_id, m])),
    keywordPositions: Object.fromEntries(T.sitemap_version_keyword_positions.filter(m => m.version_id === v.id).map(m => [m.keyword_id, m])),
    queries: T.sitemap_version_queries.filter(q => q.version_id === v.id) })),
}
const periods = T.okr_periods.map(p => ({
  id: p.id, startMonth: p.start_month, startYear: p.start_year, endMonth: p.end_month, endYear: p.end_year, goal: p.goal,
  objectives: T.okr_objectives.filter(o => o.period_id === p.id).map(o => ({ id: o.id, title: o.title, isActioned: o.is_actioned, keyResults: [] })),
}))
const plansByService = {}
for (const p of T.service_plans) (plansByService[p.service] ||= []).push({
  ...p, startMonth: p.start_month, startYear: p.start_year, endMonth: p.end_month, endYear: p.end_year, mediaSpend: p.media_spend,
  items: T.service_plan_items.filter(i => i.plan_id === p.id),
  metrics: T.service_plan_metrics.filter(m => m.plan_id === p.id).map(m => ({ ...m, lowerIsBetter: m.lower_is_better, isPrimary: m.is_primary })),
  log: [],
})
const retainers = Object.fromEntries(T.client_retainers.map(r => [r.service_type, r.monthly_amount]))
const board = { blueprint: T.blueprints[0], elements: T.blueprint_elements, log: T.blueprint_log, notes: [] }
const res = results.buildClientResults({ sitemap, okrPeriods: periods, plansByService }, { clientView: true })
const now = new Date(2026, 11, 20)
const summary = summaryLib.buildClientSummary({ client: T.clients[0], retainers, board, okrPeriods: periods, plansByService, results: res }, { now })
const s = snap.buildClientSnapshot({ client: T.clients[0], summary, results: res }, { now })

check(s.name === 'Saltbrook Homes' && s.asAt === 'December 2026' && s.goal.startsWith('Be the builder'), 'name, month and goal')
check(s.monthly === 9800 && s.retainers.map(r => r.label).join() === 'SEO,Social media,Google Ads,Email', `$9,800 a month over four retainers (${s.retainers.map(r => r.label).join(', ')})`)
check(s.services.map(x => x.id).join() === 'seo,google_ads,paid_social,organic_social,email', 'every service, SEO first')
const social = s.services.filter(x => x.id.endsWith('social'))
check(social[0].retainer + social[1].retainer === 2400, 'paid and organic social add up to the social media retainer')
const seo = s.services[0]
check(seo.plan.label === 'Oct – Dec 2026' && seo.plan.tasks.length === 4, `SEO plan is the quarter running now, four lines (${seo.plan.label})`)
check(seo.results.trend.points.length === 6 && seo.results.trend.points.every((p, i, a) => i === 0 || p.value > a[i - 1].value), 'SEO clicks trend, six quarters, growing')
check(seo.results.figures.some(f => /^Average ranking, our \d+ priority keywords$/.test(f.label)), 'SEO ranking beside it, on the priority keywords')
const ads = s.services.find(x => x.id === 'google_ads')
check(ads.results.metrics.length === 3 && ads.results.metrics.every(m => snap.VERDICTS[m.verdict]), `Google Ads results against what we expected (${ads.results.metrics.map(m => `${m.label} ${m.value} ${m.verdict}`).join(', ')})`)
check(ads.results.trend && ads.results.trend.points.length >= 3, 'Google Ads leads over time')
check(s.journey.length >= 3 && s.journey[s.journey.length - 1].when === 'Next', `the journey, then what's next (${s.journey.map(j => j.when + ' ' + j.text).join(' | ')})`)
const text = JSON.stringify(s)
check(!/hour/i.test(text) && !/Team only/.test(text), 'no hours and nothing team only')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

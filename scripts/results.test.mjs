// Tests for Results (src/lib/results.js): every service a client has, as
// one shape, in order, with the client view keeping to what was shared.
//
//   node scripts/results.test.mjs

const r = await import('../src/lib/results.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

const plan = (id, { month, year, published = true, result = 'pending', actual = null, log = [] } = {}) => ({
  id, service: 'google_ads', startMonth: month, startYear: year, endMonth: month + 2, endYear: year,
  goal: `Goal ${id}`, summary: '', result, isPublished: published, mediaSpend: 9000, settings: {},
  items: [{ id: `${id}-i1`, kind: 'campaign', title: 'Brand', detail: {}, status: 'live' }, { id: `${id}-i2`, kind: 'campaign', title: 'Non brand', detail: {}, status: 'live' }],
  metrics: [
    { id: `${id}-m1`, label: 'Leads', unit: 'number', target: 140, actual, lowerIsBetter: false, isPrimary: true, note: '' },
    { id: `${id}-m2`, label: 'Cost per lead', unit: 'currency', target: 85, actual: actual == null ? null : 71.4, lowerIsBetter: true, isPrimary: false, note: '' },
  ],
  log,
})

console.log('Plans')
const q2 = plan('q2', { month: 4, year: 2026, result: 'met', actual: 163, log: [
  { id: 'l1', kind: 'action', body: 'Rebuilt the campaigns', isClient: true },
  { id: 'l2', kind: 'outcome', body: '163 enquiries', isClient: true },
  { id: 'l3', kind: 'recommendation', body: 'Lift the budget', isClient: true },
  { id: 'l4', kind: 'learning', body: 'Calls convert better', isClient: false },
  { id: 'l5', kind: 'action', body: 'Internal tidy-up', isClient: false },
] })
const q3 = plan('q3', { month: 7, year: 2026, published: false })
let svc = r.buildPlanResults('google_ads', [q3, q2])
check(svc.id === 'google_ads' && svc.label === 'Google Ads' && svc.kind === 'plan' && svc.noun === 'quarter', 'a plan service carries its label and cadence')
check(svc.periods.map(p => p.id).join() === 'q2,q3' && svc.latest.id === 'q2', 'periods run oldest first; the latest is the last with results in, as for SEO')
check(r.buildPlanResults('google_ads', [q3]).latest.id === 'q3', 'with no results in yet, the latest is simply the last')
check(svc.periods[0].label === 'Apr – Jun 2026' && svc.periods[0].result === 'met' && svc.periods[0].goal === 'Goal q2' && svc.periods[1].result === null, 'label, goal and result per period (pending reads as no result)')
check(svc.periods[0].stats[0].label === 'Leads' && svc.periods[0].stats[0].value === '163' && svc.periods[0].stats[0].accent && svc.periods[0].stats[0].change.kind === 'up' && svc.periods[0].stats[0].sub === 'Target 140', 'the headline metric leads, with its target and a change marker')
check(svc.periods[0].stats[1].value === '$71.40' && svc.periods[0].stats[1].change.kind === 'up' && svc.periods[0].stats[1].sub === 'Target $85 or less', 'a cost metric under target counts as up')
check(svc.periods[1].stats[0].value === '140' && svc.periods[1].stats[0].change === null && svc.periods[1].stats[0].sub.startsWith('Target 140 · awaiting'), 'an unreviewed period shows the target and no change')
check(svc.periods[0].reviewed === true && svc.periods[1].reviewed === false, 'reviewed means at least one actual is in')
const baseline = r.buildPlanResults('google_ads', [{ ...q2, id: 'b', metrics: [{ id: 'bm', label: 'Leads', unit: 'number', target: null, actual: 46, lowerIsBetter: false, isPrimary: true, note: '' }] }])
check(baseline.periods[0].stats[0].value === '46' && baseline.periods[0].stats[0].sub === 'Target to come', 'a baseline quarter with results and no target reads "Target to come"')
check(svc.periods[0].work.map(w => w.text).join('|') === 'Rebuilt the campaigns|Internal tidy-up' && svc.periods[0].work[1].sub === 'Team only', 'internally every action note shows, team-only ones marked')
check(svc.periods[0].outcomes.length === 1 && svc.periods[0].next.length === 1 && !svc.periods[0].outcomes.some(o => /Calls/.test(o.text)), 'outcomes and next steps come from the notes; old learnings never')
check(svc.periods[1].work.length === 1 && svc.periods[1].work[0].text === '2 campaigns running', 'a period with no action notes yet describes its structure')
check(svc.periods[0].mediaSpend === 9000 && svc.periods[0].metrics.length === 2 && svc.periods[0].metrics[0].isPrimary, 'media spend and the full metric list ride along')

svc = r.buildPlanResults('google_ads', [q3, q2], { clientView: true })
check(svc.periods.length === 2 && svc.periods[0].id === 'q2' && svc.periods[1].id === 'q3', 'the client view shows every period: the Client view switch is the one control')
check(svc.periods[0].work.map(w => w.text).join() === 'Rebuilt the campaigns' && svc.periods[0].work[0].sub === null, 'and to the notes marked for the client')
check(r.buildPlanResults('nope', []) === null && r.buildPlanResults('email', []).periods.length === 0, 'unknown service is null; no plans is empty')

console.log('SEO')
const okr = [
  { id: 'p1', startMonth: 1, startYear: 2026, endMonth: 3, endYear: 2026, isPublished: false, goal: 'Q1 goal', objectives: [{ id: 'o1', title: 'Technical fixes', isActioned: true, keyResults: [{ amHours: 1, seoHours: 3 }] }, { id: 'o2', title: 'Parked', isActioned: false, keyResults: [] }] },
  { id: 'p2', startMonth: 4, startYear: 2026, endMonth: 6, endYear: 2026, isPublished: true, goal: 'Q2 goal', objectives: [{ id: 'o3', title: 'Wills content', isActioned: true, keyResults: [{ amHours: 0, seoHours: 5 }, { amHours: 0, seoHours: 2 }] }] },
]
const sitemap = {
  pages: [{ id: 'pg1', name: 'Home', keywords: [{ id: 'k1' }], is_priority: false }, { id: 'pg2', name: 'Wills', keywords: [{ id: 'k2' }], is_priority: true }],
  versions: [
    { id: 'v1', type: 'review', name: 'Q1', period_start: '2026-01', period_end: '2026-03', sort_order: 1, pageMetrics: { pg1: { clicks: 100, impressions: 1000 }, pg2: { clicks: 50, impressions: 500 } }, keywordPositions: { k1: { position: 12 }, k2: { position: 20 } } },
    { id: 'v2', type: 'review', name: 'Q2', period_start: '2026-04', period_end: '2026-06', sort_order: 2, pageMetrics: { pg1: { clicks: 140, impressions: 1200 }, pg2: { clicks: 90, impressions: 900 } }, keywordPositions: { k1: { position: 9 }, k2: { position: 6 } } },
  ],
}
let seo = r.buildSeoResults(sitemap, okr)
check(seo.id === 'seo' && seo.kind === 'seo' && seo.periods.length === 2 && seo.periods.map(p => p.label).join('|') === 'Jan – Mar 2026|Apr – Jun 2026', 'each Sitemap review is a period, oldest first')
const q2seo = seo.periods[1]
check(q2seo.stats[0].label === 'Search clicks' && q2seo.stats[0].value === '230' && q2seo.stats[0].change.kind === 'up' && q2seo.stats[0].change.delta === 80, 'clicks with the change against the review before')
check(q2seo.stats[2].label === 'Priority keyword ranking' && q2seo.stats[2].sub === 'No priority keywords set' && q2seo.second === null && q2seo.priority.empty && q2seo.stats[3].label === 'Pages improved' && q2seo.stats[3].value === 2, 'position and pages improved ride along')
check(q2seo.work.length === 1 && q2seo.work[0].text === 'Wills content' && q2seo.work[0].sub === '2 tasks' && q2seo.hours === 7 && q2seo.goal === 'Q2 goal', 'the SEO plan\'s delivered objectives are the work, with hours for the team')
check(q2seo.pages.length === 2 && q2seo.pages[0].name === 'Wills' && q2seo.pages[0].isPriority && q2seo.pages[0].change.kind === 'up', 'the pages that moved, best first, flagged when priority')
check(seo.periods[0].work.map(w => w.text).join() === 'Technical fixes', 'parked objectives are not work done')
check(seo.latest.id === 'v2', 'the latest reviewed period leads')
check(seo.periods[1].planPeriodId === 'p2' && seo.periods[0].planPeriodId === 'p1', 'each review opens into the SEO plan period it overlaps')
check(r.buildSeoResults(null, okr).periods[0].planPeriodId === 'p1' && r.buildPlanResults('google_ads', [q2]).periods[0].planPeriodId === 'q2', 'an unreviewed period and a plan open into themselves')
seo = r.buildSeoResults(sitemap, okr, { clientView: true })
check(seo.periods[0].work.length === 1 && seo.periods[1].work.length === 1, 'the client view counts every SEO plan period as work')
seo = r.buildSeoResults(null, okr)
check(seo.periods.length === 2 && seo.periods.every(p => !p.reviewed && p.stats.length === 0) && seo.latest.id === 'p2', 'with no Sitemap yet the SEO plan periods still tell the story, without numbers')
check(r.buildSeoResults(null, []).periods.length === 0, 'nothing at all is empty')

console.log('Priority keywords')
{
  const perf = await import('../src/lib/sitemap/perf.js')
  // Twelve priority pages, one primary keyword each, plus a page nobody is working on
  const kws = Array.from({ length: 13 }, (_, i) => ({ id: `pk${i}`, keyword: `keyword ${i}`, is_primary: true }))
  const pages = kws.map((k, i) => ({ id: `pp${i}`, name: `Page ${i}`, url: `/page-${i}/`, sort_order: i, is_priority: i < 12, keywords: [k] }))
  const pos = (base, shift = 0) => Object.fromEntries(kws.map((k, i) => [k.id, { keyword_id: k.id, position: base + i + (i < 8 ? -shift : i < 10 ? 0 : shift), is_priority: false }]))
  const sm = { pages, versions: [
    { id: 'r1', type: 'review', name: 'Jan – Mar 2026', period_start: '2026-01-01', period_end: '2026-03-01', sort_order: 1, keywordPositions: pos(10), pageMetrics: {} },
    { id: 'r2', type: 'review', name: 'Apr – Jun 2026', period_start: '2026-04-01', period_end: '2026-06-01', sort_order: 2, keywordPositions: pos(10, 3), pageMetrics: {} },
    { id: 'r3', type: 'review', name: 'Jul – Sep 2026', period_start: '2026-07-01', period_end: '2026-09-01', sort_order: 3, keywordPositions: pos(10, 4), pageMetrics: {} },
  ] }
  // The backfill: the default rule, oldest first
  for (const v of perf.sortedVersions(sm)) for (const id of perf.defaultPriorityKeywordIds(sm, v)) v.keywordPositions[id].is_priority = true
  check(perf.defaultPriorityKeywordIds(sm, sm.versions[0]).length === 12 && sm.versions.every(v => perf.priorityKeywordIds(v).size === 12), 'the default list is the primary keyword of the 12 priority pages, copied forward')
  let res = r.buildSeoResults(sm, [])
  const [q1, q2, q3] = res.periods
  check(q1.priority.count === 12 && q1.priority.movement.startsWith('First review') && q1.priority.compared === 0, 'the first review shows positions only')
  check(q2.priority.improved === 8 && q2.priority.held === 2 && q2.priority.dropped === 2 && q2.priority.compared === 12 && q2.priority.movement === '8 of 12 improved, average up 1.5 places', `movement since the last review: ${q2.priority.movement}`)
  check(q2.second.label === "average ranking for the 12 priority keywords we're working on" && !/site/.test(q2.second.label), 'labelled as the priority list, never the site\'s average')
  check(res.altSeries.length === 3 && res.altLowerIsBetter && res.altSeries[1].actual === Number(q2.priority.value), 'a second chart: average priority keyword ranking per period')
  const q3before = JSON.stringify(q3.priority)

  // Untick one keyword in Apr to Jun and tick the one nobody was watching
  sm.versions[1].keywordPositions.pk11.is_priority = false
  sm.versions[1].keywordPositions.pk12.is_priority = true
  res = r.buildSeoResults(sm, [])
  check(res.periods[1].priority.compared === 11 && res.periods[1].priority.newToList.map(k => k.keyword).join() === 'keyword 12' && res.periods[1].priority.newToList[0].position === 25, 'Apr to Jun: 11 movers plus 1 new to the list, with its position')
  check(JSON.stringify(res.periods[0].priority) === JSON.stringify(q1.priority), 'Jan to Mar doesn\'t change')
  check(res.periods[2].priority.count === 12 && res.periods[2].priority.newToList.map(k => k.keyword).join() === 'keyword 11', 'Jul to Sep keeps its own list; the keyword dropped in Apr to Jun counts as new to the list there')

  // A keyword that drops out of the rankings is listed, not averaged
  sm.versions[2].keywordPositions.pk0.position = null
  const m = perf.priorityKeywordMovements(sm, sm.versions[2])
  check(m.notRanking.map(k => k.keyword).join() === 'keyword 0' && m.compared === 10 && m.keywords.find(k => k.id === 'pk0').status === 'not_ranking' && m.avgPosition === Math.round(m.keywords.filter(k => k.position != null).reduce((a, k) => a + k.position, 0) / 11 * 10) / 10, 'not ranking is listed and stays out of the averages')
  check(res.periods[1].stats[2].label === 'Priority keyword ranking' && res.periods[1].stats[2].change.kind === 'up', 'the ranking stat follows the priority list')

  // Clicks and times seen: the Search Console queries with the keyword's words; pages: their own numbers
  sm.versions[1].queries = [{ page_id: 'pp1', query: 'Keyword 1', clicks: 10, impressions: 100 }, { page_id: 'pp2', query: 'keyword 2', clicks: 5, impressions: 50 }]
  sm.versions[2].queries = [{ page_id: 'pp1', query: 'keyword 1', clicks: 30, impressions: 300 }]
  sm.versions[1].pageMetrics = { pp1: { clicks: 40, impressions: 400 }, pp12: { clicks: 9, impressions: 90 } }
  sm.versions[2].pageMetrics = { pp1: { clicks: 60, impressions: 500 } }
  res = r.buildSeoResults(sm, [])
  const f = Object.fromEntries(res.periods[2].priority.figures.map(x => [x.key, x]))
  check(f.clicks.value === '30' && f.clicks.change.kind === 'up' && f.clicks.change.delta === 15 && f.impressions.value === '300', 'priority keywords: clicks and times seen from their searches, against the last review')
  const pg = res.periods[2].priorityPages
  check(pg.count === 12 && pg.label === "the 12 priority pages we're working on" && pg.figures[0].value === '60' && pg.figures[0].change.kind === 'up' && pg.pages[0].name === 'Page 1', 'priority pages: clicks, times seen and ranking, a row per page, the unflagged page left out')

  // One switch: the priority work or the whole site, numbers and chart
  const sc = res.periods[2].scopes
  check(sc.priority.headline.value === '60' && sc.priority.headline.label === "clicks to the 12 priority pages we're working on" && sc.priority.figures[1].label === 'Average ranking, 12 priority keywords' && sc.priority.ranking === Number(res.periods[2].priority.value), 'priority: clicks to the priority pages, ranking of the priority keywords')
  check(sc.site.headline.label === 'clicks from Google, the whole site' && sc.site.figures[1].label === 'Average ranking, every tracked keyword', 'whole site: labelled as the whole site')
  check(res.scopeSeries.priority.clicks.length === 3 && res.scopeSeries.priority.clicks[2].actual === 60 && res.scopeSeries.priority.ranking.length === 3 && res.scopeSeries.site.ranking.length === 3, 'the chart has clicks and ranking for each side of the switch')

  // A priority Home page is just itself, not the whole site under it
  const home = { id: 'home', name: 'Home', url: '/', is_priority: true, keywords: [] }
  const hs = { pages: [home, ...pages.map(x => ({ ...x, is_priority: x.id === 'pp0' }))], versions: [] }
  check(perf.priorityPageScope(hs).map(x => x.id).sort().join() === 'home,pp0', 'a priority Home page counts as itself only')
  const hub = { pages: [{ id: 'svc', name: 'Services', url: '/services/', is_priority: true }, { id: 'seo', name: 'SEO', url: '/services/seo/' }, { id: 'other', name: 'About', url: '/about/' }], versions: [] }
  check(perf.priorityPageScope(hub).map(x => x.id).join() === 'svc,seo', 'any other priority hub still brings its pages')
}

console.log('Everything')
let all = r.buildClientResults({ sitemap, okrPeriods: okr, plansByService: { google_ads: [q3, q2], email: [] } })
check(all.services.map(s => s.id).join() === 'seo,google_ads' && all.byId.seo && all.byId.google_ads && all.hasAny && all.since === 'Jan – Mar 2026', 'SEO first, then the plans that exist, and when the story starts')
all = r.buildClientResults({ sitemap: null, okrPeriods: [], plansByService: {} })
check(all.services.length === 0 && !all.hasAny && all.since === null, 'a client with nothing has no services')
all = r.buildClientResults({ sitemap, okrPeriods: okr, plansByService: { google_ads: [q3, q2] } })
check(r.resultsForElement(all, { service: 'seo,ai_seo' }).map(s => s.id).join() === 'seo' && r.resultsForElement(all, { service: 'google_ads' })[0]?.id === 'google_ads' && r.resultsForElement(all, { service: 'brand' }).length === 0 && r.resultsForElement(all, { service: 'email' }).length === 0, 'a Blueprint item zooms into the results of its services, once each, only where there are some')
check(r.periodsLine(all.byId.google_ads) === '2 periods since Apr – Jun 2026' && r.periodsLine({ periods: [{ label: 'x' }] }) === '1 period · x' && r.periodsLine({ periods: [] }) === 'Nothing yet', 'the periods line')
check(r.resultLabel('met') === 'Goal met' && r.resultLabel('missed') === 'Short of the goal' && r.resultLabel('pending') === 'In progress', 'results in the client\'s words')

console.log('What we expected')
const e = await import('../src/lib/expectations.js')
const m = (target, actual, lowerIsBetter = false) => ({ target, actual, lowerIsBetter })
check(e.landedFor(m(80, 77)) === 'short' && e.landedFor(m(80, 79)) === 'expected' && e.landedFor(m(55, 61)) === 'ahead' && e.landedFor(m(80, 50)) === 'under' && e.landedFor(m(80, null)) === null, 'landed reads the result against what we expected, not against last quarter')
check(e.landedFor(m(150, 123, true)) === 'ahead' && e.landedFor(m(145, 152, true)) === 'short', 'a cost under what we expected lands ahead')
check(e.aimFor('hold', true) === 'hold' && e.aimFor(null, true) === 'grow' && e.aimFor(null, false) === 'work' && e.aimFor('nonsense', false) === 'work', 'an unset aim reads as grow with targets, else doing the work')
check(e.landedHeadline([{ label: 'SEO', landed: null }, { label: 'Google Ads', landed: 'short' }, { label: 'Email', landed: 'expected' }, { label: 'Paid social', landed: 'ahead' }]) === 'Two services landed where we expected, and Google Ads came in a little short', 'the headline counts what landed, and names what came in short')
check(e.landedHeadline([{ label: 'Email', landed: 'expected' }, { label: 'Paid social', landed: 'ahead' }]) === 'Everything landed where we expected, and Paid social came in ahead' && e.landedHeadline([{ label: 'SEO', landed: null }]) === null, 'all landed, or nothing to judge')
const held = r.buildPlanResults('google_ads', [{ ...q2, aim: 'hold', expectation: 'Hold at about 140.' }])
const hp = held.periods[0]
check(hp.aim === 'hold' && hp.expectation === 'Hold at about 140.' && hp.landed === 'ahead' && hp.headline.value === '163' && hp.headline.expected === '140' && hp.second.label === 'cost per lead, expected $85 or less', 'a plan period carries its aim, expectation, landed and the numbers against what we expected')
check(hp.doing.length === 2 && hp.doing.every(d => d.on) && held.series.length === 1 && held.series[0].expected === 140 && held.seriesLabel === 'Leads', 'the work itself, and a series for the chart')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

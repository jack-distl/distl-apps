// Tests for the client Overview (src/lib/clientSummary.js): the lines of
// ongoing work and why, the retainers and hours, the period running now,
// the timeline and what we could help with next.
//
//   node scripts/client-summary.test.mjs

const s = await import('../src/lib/clientSummary.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

const now = new Date(2026, 11, 19) // 19 Dec 2026

console.log('Current period')
const q = (id, sm, sy, em, ey, extra = {}) => ({ id, startMonth: sm, startYear: sy, endMonth: em, endYear: ey, goal: `Goal ${id}`, ...extra })
let c = s.currentPeriod([q('a', 7, 2026, 9, 2026), q('b', 10, 2026, 12, 2026)], now)
check(c.period.id === 'b' && c.when === 'now' && c.month === 3 && c.months === 3, 'the period covering this month, and the month it is up to')
c = s.currentPeriod([q('a', 7, 2026, 9, 2026), q('c', 1, 2027, 3, 2027)], now)
check(c.period.id === 'c' && c.when === 'next', 'between periods, the next one to start')
c = s.currentPeriod([q('a', 7, 2026, 9, 2026), q('z', 1, 2026, 3, 2026)], now)
check(c.period.id === 'a' && c.when === 'last', 'all finished, the last one')
check(s.currentPeriod([], now) === null, 'no periods, nothing')

console.log('Hours')
check(s.retainerHours(5400) === 30, '$5,400 is 30 hours at $180')
check(s.retainerHours(1000) === 5.5, 'rounded to the half hour')

console.log('Lines, projects and money')
const el = (id, service, status, extra = {}) => ({ id, title: `Item ${id}`, service, status, why: '', what: '', impact: 'medium', next_up: false, sort_order: 0, ...extra })
const board = {
  blueprint: { goal: 'Own custom homes in the northern suburbs', summary: 'A year in.' },
  elements: [
    el('seo', 'seo', 'amber', { why: 'Margin is in custom homes', next_up: true }),
    el('local', 'seo', 'green'),
    el('gads', 'google_ads', 'green', { why: 'Leads while SEO builds' }),
    el('brand', 'brand', 'green', { why: 'New identity' }),
    el('social', 'organic_social', 'grey', { impact: 'high' }),
    el('email', 'email', 'grey', { impact: 'low' }),
  ],
  log: [
    { kind: 'stage', to_value: 'active', created_at: '2025-11-20T00:00:00Z' },
  ],
  notes: [
    { id: 'n1', body: 'Older', created_at: '2026-01-01T00:00:00Z' },
    { id: 'n2', body: 'Newer', created_at: '2026-06-01T00:00:00Z' },
    { id: 'n3', body: '  ', created_at: '2026-07-01T00:00:00Z' },
  ],
}
const okrPeriods = [
  q('o1', 4, 2026, 6, 2026, { objectives: [{ title: 'Service pages', isActioned: true }] }),
  q('o2', 10, 2026, 12, 2026, { seoRetainer: 6300, objectives: [{ title: 'Location pages', isActioned: true }, { title: 'Parked', isActioned: false }] }),
]
const plansByService = {
  google_ads: [
    q('g1', 7, 2026, 9, 2026, { result: 'met', mediaSpend: 8000 }),
    q('g2', 10, 2026, 12, 2026, { result: 'pending', mediaSpend: 9000, tier: 2 }),
  ],
}
const results = {
  byId: {
    seo: { latest: { label: 'Apr – Jun 2026', reviewed: true, result: null, stats: [{ label: 'Search clicks', value: '889' }, { label: 'Times seen', value: '19,558' }, { label: 'Avg', value: '9.3' }, { label: 'Pages', value: 8 }] } },
  },
}
const sum = s.buildClientSummary({
  client: { stage: 'active' },
  retainers: { seo: 5400, google_ads: 1800, branding: 0 },
  board, okrPeriods, plansByService, results,
}, { now })

check(sum.lines.map(l => l.id).join(',') === 'seo,google_ads', 'SEO first, then the plans, one line each')
const seo = sum.lines[0]
check(seo.items.length === 2 && seo.status === 'amber', 'SEO gathers both SEO items, the one wanting a lift first')
check(seo.why === 'Margin is in custom homes', 'the why comes from the Blueprint')
check(seo.retainer === 6300 && seo.retainerFromPeriod && seo.hours === 35, 'the period’s own retainer wins over the client’s, with its hours')
check(seo.current.id === 'o2' && seo.current.month === 3 && seo.current.objectives.join() === 'Location pages', 'the SEO plan period running now, with the objectives being worked on')
check(seo.latest.stats.length === 3 && seo.latest.label === 'Apr – Jun 2026', 'the latest review’s headline numbers, three at most')
const gads = sum.lines[1]
check(gads.current.id === 'g2' && gads.current.mediaSpend === 9000 && gads.current.tier === 2, 'the plan running now, its media budget and tier')
check(!('doc' in gads), 'no link out to a Monday doc: Process opens the page in the app')
check(sum.projects.length === 1 && sum.projects[0].id === 'brand', 'running items with no plan are projects')

check(sum.money.monthly === 8100 && sum.money.annual === 97200 && sum.money.hours === 45, 'monthly, annual and hours: the client’s retainers, with a period’s own retainer winning')
check(sum.money.rows.map(r => r.key).join() === 'seo,google_ads', 'zero retainers left out, biggest first')
check(sum.money.mediaMonthly === 9000, 'media budgets of the plans running now')

check(sum.nextUp[0].id === 'seo' && sum.nextUp[1].id === 'social' && sum.nextUp[2].id === 'email', 'next moves first, then Later by impact')
check(sum.notes.length === 2 && sum.notes[0].id === 'n2', 'internal notes newest first, empty ones dropped')
check(sum.signedOn === '2025-11-20T00:00:00Z' && sum.since === 'Apr 2026', 'when they signed on and when the planned work starts')
check(sum.goal === 'Own custom homes in the northern suburbs', 'the Blueprint goal')

console.log('Timeline')
const t = sum.timeline
check(t.rows.length === 2 && t.first === 2026 * 12 + 3 && t.last === 2026 * 12 + 11, 'from the first period to the end of the last, and today')
check(t.today === 2026 * 12 + 11, 'today is marked')
check(t.rows[1].bars[0].result === 'met' && t.rows[1].bars[1].isCurrent, 'results and the running period on the bars')
const long = s.buildClientSummary({ okrPeriods: [q('old', 1, 2022, 3, 2022), q('new', 10, 2026, 12, 2026)] }, { now })
check(long.timeline.months.length === 24 && long.timeline.hidden === 1, 'two years at most, older periods counted')

console.log('Retainer without a plan')
const shared = s.buildClientSummary({ retainers: { social_media: 2000 } }, { now })
check(shared.lines.map(l => l.id).join() === 'paid_social', 'a social media retainer with nothing else shows as one line')
const both = s.buildClientSummary({
  retainers: { social_media: 2000 },
  board: { elements: [el('p', 'paid_social', 'green'), el('o', 'organic_social', 'green')] },
}, { now })
check(both.lines.length === 2 && both.lines[0].retainerSharedWith.length === 1, 'paid and organic share the social retainer, and say so')

const laterOnly = s.buildClientSummary({ retainers: { email: 900 }, board: { elements: [el('e', 'email', 'grey', { why: 'List sits idle' })] } }, { now })
check(laterOnly.lines[0].status === 'grey' && laterOnly.lines[0].why === 'List sits idle', 'a line on Later on the Blueprint still carries its why')

const empty = s.buildClientSummary({}, { now })
check(empty.lines.length === 0 && empty.timeline === null && empty.money.monthly === 0, 'a client with nothing yet')

console.log(failures ? `\n${failures} failed` : '\nAll passed')
process.exit(failures ? 1 : 0)

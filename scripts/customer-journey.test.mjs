// Tests for the Customer journey (src/lib/customerJourney.js): what counts
// as live, planned or still to try, the gaps, and the links to and from the
// plans and the Blueprint.
//
//   node scripts/customer-journey.test.mjs

const cj = await import('../src/lib/customerJourney.js')
const { FUNNEL_STAGES, rolloverPlan } = await import('../src/lib/servicePlanner.js')
const { exampleClient } = await import('../src/lib/exampleClient.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

const now = new Date(2026, 11, 22)
const client = { id: 'c1', name: 'Acme Homes' }
const plan = (id, sm, sy, em, ey, items) => ({ id, startMonth: sm, startYear: sy, endMonth: em, endYear: ey, items, metrics: [] })
const item = (id, status, messages, stage) => ({ id, kind: 'campaign', title: id, status, detail: { messages, stage } })
const msg = (id, stage, extra = {}) => ({ id, audience_id: 'a1', stage, message: `Say ${id}`, element_ids: [], places: '', sort_order: 0, ...extra })
const el = (id, status, next_up = false) => ({ id, title: id, status, next_up })

console.log('Stages')
check(cj.JOURNEY_STAGES === FUNNEL_STAGES && cj.JOURNEY_STAGES.map(s => s.label).join() === 'Get known,Get considered,Get chosen,Get passed on', 'the journey and the plans share one stage list')
check(cj.journeyStops().length === 5 && cj.journeyStops()[0] === 'Doesn’t know you', 'five stops, from a stranger to someone who sends others')

console.log('Live, planned, to try')
const base = {
  client,
  audiences: [{ id: 'a2', name: 'Second', sort_order: 1 }, { id: 'a1', name: 'First', sort_order: 0, moments: '- One\n\nTwo', stages: { retention: { next_step: 'A referral email.' } } }],
  messages: [
    msg('old', 'awareness'), msg('running', 'awareness', { sort_order: 1 }), msg('paused', 'consideration'), msg('later', 'conversion', { element_ids: ['e-later'] }),
  ],
  plans: { google_ads: [
    plan('p2', 10, 2026, 12, 2026, [item('i1', 'live', ['running']), item('i2', 'paused', ['paused']), item('i3', 'ended', ['old'])]),
    plan('p1', 7, 2026, 9, 2026, [item('i0', 'live', ['old'])]),
  ] },
  elements: [el('e-later', 'grey'), el('e-next', 'grey', true), el('e-on', 'amber')],
}
let j = cj.buildCustomerJourney(base, { now })
let [a] = j.audiences
let [known, considered, chosen, passed] = a.stageList
check(a.name === 'First' && a.momentList.join() === 'One,Two' && a.stageList.length === 4, 'audiences in order, each with every stage')
check(known.status === 'live' && known.lead.id === 'running', 'a live campaign in the current period makes a message live, and it leads its stage')
check(known.messages.find(m => m.id === 'old').status === 'try', 'last period’s campaigns and ended ones don’t count')
check(considered.status === 'planned' && !considered.gap, 'a paused campaign is lined up, not live')
check(chosen.gap && chosen.lead.could.length === 1 && cj.nextMoveText(chosen) === 'e-later', 'a Blueprint item at Later leaves a gap, and is what we’d add next')
check(passed.gap && cj.nextMoveText(passed) === 'A referral email.' && cj.nextMoveText({ messages: [] }) === 'The next one to work out.', 'a gap always has something to say')
const withEl = ids => cj.buildCustomerJourney({ ...base, messages: [msg('m', 'awareness', { element_ids: ids })] }, { now }).audiences[0].stageList[0].status
check(withEl(['e-next']) === 'planned' && withEl(['e-on']) === 'live', 'Next move on the Blueprint is planned; Ready for a lift is running')
check(cj.buildCustomerJourney({ ...base, messages: [msg('m', 'awareness', { places: 'Signs on site' })] }, { now }).audiences[0].stageList[0].status === 'live', 'a place outside the app counts')
const ahead = cj.buildCustomerJourney({ ...base, plans: { google_ads: [plan('p3', 1, 2027, 3, 2027, [item('i9', 'live', ['running'])])] } }, { now })
check(ahead.audiences[0].stageList[0].status === 'planned', 'a plan that hasn’t started yet is planned')

console.log('Links')
check(j.carriers.find(c => c.id === 'i1').href === '/paid-media/acme-homes/google_ads?period=p2', 'a campaign opens its plan at that period')
check(j.carriers.find(c => c.id === 'e-on').href === '/clients/acme-homes/blueprint?item=e-on', 'a Blueprint item opens on the Blueprint')
check(cj.journeyHref(client, { audience: 'a1', stage: 'conversion', message: 'm' }) === '/clients/acme-homes/journey?audience=a1&stage=conversion&message=m' && cj.journeyHref(client) === '/clients/acme-homes/journey', 'any audience, stage or message has its own link')
let d = cj.withMessage({ share: 20 }, { id: 'm1', stage: 'conversion' }, true, { hasStage: true })
check(d.stage === 'conversion' && d.messages.join() === 'm1' && d.share === 20, 'the first message sets a campaign’s stage')
d = cj.withMessage(cj.withMessage(d, { id: 'm2', stage: 'awareness' }, true, { hasStage: true }), { id: 'm1' }, false)
check(d.stage === 'conversion' && d.messages.join() === 'm2', 'a stage already set is left alone, and a message comes off')
check(!('stage' in cj.withMessage({}, { id: 'm1', stage: 'conversion' }, true)), 'email and organic items have no stage to set')
check(rolloverPlan({ ...base.plans.google_ads[0], endMonth: 12, endYear: 2026 }).items[0].detail.messages[0] === 'running', 'messages roll forward with the plan')
check(cj.messageOptions(base.audiences, base.messages).map(o => o.id).join() === 'old,running,paused,later', 'the plans and the Blueprint list messages by audience, then stage')

console.log('The Example')
const T = Object.fromEntries(exampleClient().tables.map(t => [t.table, t.rows]))
const plans = {}
for (const p of T.service_plans) (plans[p.service] ||= []).push(plan(p.id, p.start_month, p.start_year, p.end_month, p.end_year, T.service_plan_items.filter(i => i.plan_id === p.id)))
j = cj.buildCustomerJourney({ client: T.clients[0], audiences: T.journey_audiences, messages: T.journey_messages, plans, elements: T.blueprint_elements }, { now })
const named = j.audiences.flatMap(x => x.stageList.flatMap(s => s.messages.flatMap(m => m.carriers)))
check(j.audiences.length === 2 && j.audiences.every(x => x.stageList.every(s => s.messages.length && s.thinking && s.holdBack && s.signal)), 'two audiences, every stage filled in')
check(j.audiences.flatMap(x => x.stageList).filter(s => s.gap).length === 1, 'one gap, left on purpose')
check(named.length === 14, `every campaign and Blueprint item named was found (${named.length})`)

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

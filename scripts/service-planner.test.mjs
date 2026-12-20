// Tests for the Service Planner's pure helpers (src/lib/servicePlanner.js)
// and the app registry: the config is well-formed, periods roll over
// correctly across a year boundary, metric status honours "lower is
// better", and history reads oldest-first with the headline metric.
//
//   node scripts/service-planner.test.mjs


const m = await import('../src/lib/servicePlanner.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Config')
check(m.SERVICE_IDS.join(',') === 'google_ads,paid_social,organic_social,email', 'four services in a fixed order')
check(m.PLANNER_APPS.length === 3 && m.PLANNER_APPS.every(a => a.services.every(s => m.SERVICES[s]?.app === a.id)), 'every app lists services that point back at it')
for (const s of Object.values(m.SERVICES)) {
  check(s.tiers.length === 3 && s.tiers.every((t, i) => t.tier === i + 1), `${s.id}: tiers 1 to 3 (what each includes lives in the Monday doc)`)
  check(s.settingsFields.every(f => f.key && f.label && f.type), `${s.id}: settings fields are complete`)
  check(s.itemKinds.length >= 1 && s.itemKinds.every(k => k.kind && k.plural && Array.isArray(k.fields)), `${s.id}: item kinds are complete`)
  check(s.metricPresets.length >= 4 && s.metricPresets.every(p => ['number', 'currency', 'percent', 'multiple'].includes(p.unit)), `${s.id}: metric presets use known units`)
  check(!s.doc, `${s.id}: no link out to Monday`)
  for (const k of s.itemKinds) {
    if (k.groupBy) check(k.fields.some(f => f.key === k.groupBy && f.type === 'select'), `${s.id}/${k.kind}: groupBy names a select field`)
  }
}
check(m.plannerHref('google_ads', 'c1') === '/paid-media/c1/google_ads' && m.plannerHref('paid_social', 'c1') === '/paid-media/c1/paid_social', 'paid media routes carry the service')
check(m.plannerHref('organic_social', 'c1') === '/social/c1' && m.plannerHref('email', 'c1') === '/email/c1', 'single-service apps do not')
check(m.SERVICES.paid_social.label === 'Paid social' && m.SERVICES.organic_social.label === 'Organic social', 'social services are "Paid social" and "Organic social"')
for (const s of Object.values(m.SERVICES)) {
  const word = s.periodNoun === 'half-year' ? 'half-year' : 'quarter'
  check(s.clientCopy.review === `The ${word} in review` && s.clientCopy.history.toLowerCase() === `${word} by ${word}`, `${s.id}: client copy names the ${word}`)
}
check(m.SERVICES.organic_social.periodNoun === 'half-year' && ['google_ads', 'paid_social', 'email'].every(id => m.SERVICES[id].periodNoun === 'quarter'), 'cadence per service')
check(Object.values(m.SERVICES).filter(s => s.budget.spend).every(s => s.budget.spendLabel === 'Monthly media budget'), 'one name for spend: Monthly media budget')

console.log('Periods')
let p = m.createBlankPlan('google_ads', { startMonth: 11, startYear: 2026 })
check(p.endMonth === 1 && p.endYear === 2027 && m.planMonths(p) === 3, 'quarter from November ends in January next year')
p = m.createBlankPlan('organic_social', { startMonth: 7, startYear: 2026 })
check(p.endMonth === 12 && p.endYear === 2026 && m.planMonths(p) === 6, 'organic social runs six months')
check(m.planPeriodLabel(p) === 'Jul – Dec 2026', 'period label')
const rolled = m.rolloverPlan({ ...p, goal: 'Grow Instagram', strategy: 'Reels first', tier: 2, settings: { postsPerMonth: 12 }, items: [{ id: 'i', kind: 'pillar', title: 'x', detail: {} }], metrics: [{ id: 'm', label: 'Followers', unit: 'number', target: 100, actual: 90, note: 'n' }], log: [{ id: 'l', kind: 'action', body: 'did' }], result: 'met', isPublished: true, summary: 's' })
check(rolled.startMonth === 1 && rolled.startYear === 2027 && rolled.endMonth === 6 && rolled.endYear === 2027, 'rollover starts the month after and keeps the length')
check(rolled.id !== p.id && rolled.items[0].id !== 'i' && rolled.metrics[0].id !== 'm', 'rollover gives new ids everywhere')
check(rolled.metrics[0].target === 100 && rolled.metrics[0].actual === null && rolled.metrics[0].note === '', 'rollover keeps targets, clears actuals')
check(rolled.log.length === 0 && rolled.result === 'pending' && rolled.isPublished === false && rolled.summary === '', 'rollover clears the notes, result, summary and sharing')
check(Array.isArray(m.createBlankPlan('email').attachments) && m.createBlankPlan('email').attachments.length === 0, 'a new plan starts with no visuals')
check(Array.isArray(m.rolloverPlan({ ...p, attachments: [{ id: 'v', kind: 'file', url: 'x' }] }).attachments) && m.rolloverPlan({ ...p, attachments: [{ id: 'v' }] }).attachments.length === 0, 'rollover leaves the visuals behind: the next period gets its own')
check(rolled.goal === '' && rolled.strategy === 'Reels first' && rolled.tier === 2 && rolled.settings.postsPerMonth === 12, 'rollover clears the goal, keeps strategy, commercials and settings')
check(m.rolloverPlan(p, { keepItems: false, keepMetrics: false }).items.length === 0, 'rollover can start structure from scratch')

console.log('Metrics')
check(m.metricStatus({ target: 100, actual: 120 }) === 'met', 'over target is met')
check(m.metricStatus({ target: 100, actual: 95 }) === 'close', 'within 10% is close')
check(m.metricStatus({ target: 100, actual: 50 }) === 'missed', 'far under is missed')
check(m.metricStatus({ target: 85, actual: 71, lowerIsBetter: true }) === 'met', 'cost under target is met when lower is better')
check(m.metricStatus({ target: 85, actual: 90, lowerIsBetter: true }) === 'close', 'cost a little over is close when lower is better')
check(m.metricStatus({ target: 100, actual: null }) === null && m.metricStatus({ target: null, actual: 5 }) === null, 'no status without both numbers')
check(m.metricProgress({ target: 200, actual: 50 }) === 25 && m.metricProgress({ target: 100, actual: 300 }) === 150, 'progress as a capped percentage')
check(m.metricProgress({ target: 80, actual: 40, lowerIsBetter: true }) === 150 && m.metricProgress({ target: 0, actual: 3 }) === null, 'inverse progress for cost metrics; no progress against a zero target')
check(m.formatMetric(1234, 'currency') === '$1,234' && m.formatMetric(71.4, 'currency') === '$71.40' && m.formatMetric(4.6, 'percent') === '4.6%' && m.formatMetric(4, 'multiple') === '4×' && m.formatMetric(null, 'number') === '—', 'metric formatting per unit')
const plan = { metrics: [{ id: 'a', label: 'A', unit: 'number', target: 10, actual: 12 }, { id: 'b', label: 'B', unit: 'number', target: 10, actual: 2, isPrimary: true }] }
check(m.primaryMetric(plan).id === 'b' && m.primaryMetric({ metrics: [{ id: 'z' }] }).id === 'z' && m.primaryMetric({ metrics: [] }) === null, 'primary metric: starred, else first, else null')
check(m.suggestResult(plan) === 'partial' && m.suggestResult({ metrics: [{ target: 1, actual: 2 }] }) === 'met' && m.suggestResult({ metrics: [] }) === 'pending', 'suggested result from metric statuses')

console.log('Visuals')
check(m.captionFromFilename('meta-ad_kitchens-v2.png') === 'Meta ad kitchens v2' && m.captionFromFilename('IMG_0042.JPG') === 'IMG 0042' && m.captionFromFilename('') === '', 'a caption is suggested from the file name')
const withVisuals = { attachments: [{ id: 'a', sort_order: 0 }, { id: 'b', sort_order: 4 }] }
const uploaded = m.createAttachment(withVisuals, { url: 'https://x/y.png', thumb_url: 'https://x/t.png', storage_path: 'plans/p/ad-one.png', mime: 'image/png', size: 100, filename: 'ad-one.png' }, { name: 'ad-one.png', type: 'image/png', size: 100 })
check(uploaded.kind === 'file' && uploaded.url === 'https://x/y.png' && uploaded.thumb_url === 'https://x/t.png' && uploaded.storage_path === 'plans/p/ad-one.png' && uploaded.mime === 'image/png' && uploaded.title === 'Ad one' && uploaded.sort_order === 5 && uploaded.id, 'an upload becomes an attachment row at the end of the plan\'s visuals')
check(m.createAttachment({ attachments: [] }, { url: 'u' }, { name: 'n.pdf', type: 'application/pdf', size: 5 }).sort_order === 0 && m.createAttachment({ attachments: [] }, { url: 'u' }, { name: 'n.pdf', type: 'application/pdf', size: 5 }).mime === 'application/pdf', 'the first visual is first; the file type falls back to the browser\'s')
check(m.VISUAL_ACCEPT.includes('image/png') && m.VISUAL_ACCEPT.includes('.pdf'), 'visuals are images or PDFs')

console.log('Structure and record')
const camp = m.SERVICES.google_ads.itemKinds[0]
const groups = m.groupItems([
  { id: '1', kind: 'campaign', detail: { stage: 'conversion' } },
  { id: '2', kind: 'campaign', detail: { stage: 'awareness' } },
  { id: '3', kind: 'campaign', detail: { stage: 'Launch week' } },
  { id: '4', kind: 'pillar', detail: {} },
  { id: '5', kind: 'campaign', detail: {} },
], camp)
check(groups.map(g => g.id).join(',') === 'awareness,conversion,own-Launch week,other', 'campaigns grouped by funnel stage in funnel order, then stages typed as Custom, then unset ones')
check(groups.find(g => g.id === 'own-Launch week').label === 'Launch week', 'a custom stage is headed by what was typed')
check(m.optionLabel(m.FUNNEL_STAGES, 'awareness') === 'Awareness' && m.optionLabel(m.FUNNEL_STAGES, 'Launch week') === 'Launch week' && m.optionLabel(m.FUNNEL_STAGES, null) === '', 'a custom value reads as itself')
check(groups.every(g => g.items.every(i => i.kind === 'campaign')), 'other kinds are left out of the group')
const item = m.createItem(camp)
check(item.kind === 'campaign' && item.detail.stage === 'awareness' && item.status === 'planned', 'new campaign defaults to the first funnel stage')
const withLog = { log: [{ id: 'a', kind: 'action', body: 'x', isClient: true }, { id: 'b', kind: 'action', body: 'y', isClient: false }, { id: 'c', kind: 'learning', body: 'z', isClient: true }, { id: 'd', kind: 'outcome', body: 'w', isClient: true }] }
check(m.logEntries(withLog, 'action').length === 2 && m.logEntries(withLog, 'action', true).length === 1, 'client-only filter hides internal entries')
check(m.LOG_KINDS.map(k => k.id).join(',') === 'action,outcome,recommendation' && m.LOG_KINDS.every(k => k.client), 'three review questions, each shareable per note')
check(m.notesFor(withLog.log, 'outcome').map(e => e.id).join(',') === 'c,d' && m.isLegacyNote(withLog.log[2]) && !m.isLegacyNote(withLog.log[3]), 'old learnings show to the team under What happened')
check(m.LOG_KINDS.every(k => !m.logEntries(withLog, k.id, true).some(e => e.kind === 'learning')), 'old learnings never reach the client view')
check(m.createLogEntry('outcome').kind === 'outcome' && m.createLogEntry('outcome').isClient === true && m.createLogEntry('learning').kind !== 'learning', 'new notes cannot be learnings')
const hist = m.planHistory([
  { id: 'q3', startMonth: 7, startYear: 2026, endMonth: 9, endYear: 2026, isPublished: true, result: 'pending', goal: 'g3', metrics: [{ label: 'Leads', unit: 'number', target: 180, actual: 97, isPrimary: true }] },
  { id: 'q2', startMonth: 4, startYear: 2026, endMonth: 6, endYear: 2026, isPublished: true, result: 'met', goal: 'g2', metrics: [{ label: 'Leads', unit: 'number', target: 140, actual: 163 }] },
  { id: 'd', startMonth: 10, startYear: 2026, endMonth: 12, endYear: 2026, isPublished: false, result: 'pending', goal: 'draft', metrics: [] },
], { publishedOnly: true })
check(hist.map(h => h.id).join(',') === 'q2,q3', 'history is oldest first and published only when asked')
check(hist[0].metric.actual === '163' && hist[0].metric.target === '140' && hist[0].metric.status === 'met' && hist[0].result === 'met', 'history carries the headline metric and result')
check(m.planHistory([{ id: 'x', startMonth: 1, startYear: 2026, endMonth: 3, endYear: 2026, isPublished: false, metrics: [] }]).length === 1 && m.planHistory([{ id: 'x', startMonth: 1, startYear: 2026, endMonth: 3, endYear: 2026, isPublished: false, metrics: [] }])[0].metric === null, 'drafts appear internally; no metric → null')

console.log('Examples')
const ex = await import('../src/lib/planExamples.js')
for (const sid of m.SERVICE_IDS) {
  const svc = m.SERVICES[sid]
  const p = ex.buildExamplePlan(sid, { retainer: 3000 })
  const kinds = new Set(svc.itemKinds.map(k => k.kind))
  check(p && p.service === sid && !p.isPublished && p.goal.startsWith('Example:') && ex.isExamplePlan(p), `${sid}: example is a draft marked Example`)
  check(p.items.length >= 3 && p.items.every(i => kinds.has(i.kind) && i.title), `${sid}: example items use this service's kinds`)
  check(p.metrics.length >= 3 && p.metrics.filter(x => x.isPrimary).length === 1 && p.metrics.every(x => x.target != null && x.actual === null), `${sid}: example targets set, actuals empty, one headline`)
  check(p.log.some(e => e.isClient === false) && p.log.every(e => m.LOG_KINDS.some(k => k.id === e.kind)), `${sid}: example carries a hidden note to replace it, under a review question`)
  for (const k of svc.itemKinds) {
    const sel = k.fields.filter(f => f.type === 'select')
    for (const it of p.items.filter(i => i.kind === k.kind)) for (const f of sel) if (it.detail[f.key] != null) check(f.options.some(o => o.id === it.detail[f.key]), `${sid}/${k.kind}: ${f.key}=${it.detail[f.key]} is a known option`)
  }
  check(m.planMonths(p) === svc.periodMonths, `${sid}: example runs the service's period length`)
}
check(ex.buildExamplePlan('google_ads', { retainer: 5000 }).mediaSpend === 12000 && ex.buildExamplePlan('google_ads', { retainer: 1000 }).mediaSpend === 3000, 'paid media budget scales with the retainer')
check(ex.buildExamplePlan('google_ads', { retainer: 2500, spend: 7000 }).mediaSpend === 7000, 'a known media spend wins')
check(ex.buildExamplePlan('nope') === null, 'unknown service → null')
const exPlan = ex.buildExamplePlan('email', { retainer: 2000 })
check(ex.isExamplePlan({ goal: 'Example: x', settings: {} }) && ex.isExamplePlan({ goal: 'Real goal', settings: { example: true } }) && !ex.isExamplePlan({ goal: 'Real goal', settings: {} }), 'an example is flagged by its goal or its settings')
check(ex.isExamplePlan({ ...exPlan, ...ex.withGoal(exPlan, 'Example: still') }) && ex.isExamplePlan({ ...exPlan, ...ex.withGoal(exPlan, '  ') }), 'an example stays an example until the goal is rewritten')
const rewritten = { ...exPlan, ...ex.withGoal(exPlan, 'Lift click rate to 3%') }
check(!ex.isExamplePlan(rewritten) && rewritten.settings.esp === exPlan.settings.esp && !('example' in rewritten.settings), 'rewriting the goal drops the example flag, keeps the other settings')
check(ex.isExamplePlan(m.rolloverPlan(exPlan)), 'rolling an example forward keeps it unshareable until a goal is written')

console.log('Targets per campaign')
{
  const ga = m.getService('google_ads')
  const kind = m.targetKind(ga)
  check(kind?.kind === 'campaign' && m.targetKind(m.getService('organic_social'))?.kind === 'channel' && m.targetKind(m.getService('email'))?.kind === 'flow', 'campaigns, channels and flows carry targets')
  const camp = (title, targets, share) => ({ ...m.createItem(kind), title, detail: { share, targets } })
  const t = (label, unit, target, actual, lowerIsBetter = false) => ({ id: label + target, label, unit, target, actual, lowerIsBetter })
  const leads = { ...m.createMetric({ label: 'Leads', unit: 'number' }), target: 1, actual: 1 }
  const cpl = { ...m.createMetric({ label: 'Cost per lead', unit: 'currency', lowerIsBetter: true }), target: 75, actual: 80 }
  const plan = { ...m.createBlankPlan('google_ads', { startMonth: 7, startYear: 2026 }), mediaSpend: 10000,
    metrics: [leads, cpl],
    items: [camp('A', [t('Leads', 'number', 100, 60), t('Cost per lead', 'currency', 70, 72, true)], 40), camp('B', [t('leads ', 'number', 80, null)], 60)] }
  const synced = m.syncRollups(plan)
  const sl = synced.metrics.find(x => x.label === 'Leads')
  check(sl.target === 180 && sl.actual === 60, 'an account target with the same name adds up the campaigns (name matched loosely)')
  check(synced.metrics.find(x => x.label === 'Cost per lead').target === 75, 'cost targets never add up: the account keeps its own')
  check(m.syncRollups({ ...plan, items: [] }).metrics[0].target === 1, 'with no campaign targets the account target stands alone')
  check(m.syncRollups(synced) === synced, 'syncing twice changes nothing')
  const spend = m.itemSpend(plan, plan.items[0])
  check(spend.month === 4000 && spend.period === 12000 && m.itemSpend({ ...plan, mediaSpend: 0 }, plan.items[0]) === null, 'a campaign\'s spend is its share of the media budget, a month and over the period')
}

console.log('Registry')
const apps = await import('../src/lib/apps.js')
check(apps.PLANNER_ROUTE_APPS.length === 3 && apps.PLANNER_ROUTE_APPS.every(a => a.services.length > 0 && a.icon && a.href.startsWith('/') && m.PLANNER_APPS.some(p => p.id === a.id)), 'the three planner route apps are the ones with services')
check(apps.getApp('paid-media')?.status === 'live' && apps.getApp('social')?.status === 'live' && apps.getApp('email')?.status === 'live', 'the planner apps are live, not beta')
check(apps.BETA_APPS.every(a => !m.PLANNER_APPS.some(p => p.id === a.id)), 'no planner app is left in the beta area')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

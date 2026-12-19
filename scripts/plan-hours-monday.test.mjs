// Tests for the plans' hours and the Monday push (src/lib/planHours.js and
// api/monday): the retainer to hours maths matches the SEO plan's, and the
// push maps tasks to a board's columns, schedule and people and skips what
// is already there.
//
//   node scripts/plan-hours-monday.test.mjs

const sp = await import('../src/lib/servicePlanner.js')
const pt = await import('../src/lib/planHours.js')
const { MONDAY_BOARDS, boardFor } = await import('../api/monday/_lib/boards.js')
const push = await import('../api/monday/push.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Hours')
const ga = sp.getService('google_ads')
const plan = { ...sp.createBlankPlan('google_ads', { startMonth: 1, startYear: 2027 }), settings: {} }
const h = pt.planHours(plan, ga, 1800)
// $1,800 × 3 = $5,400 ÷ 180 = 30h; ad hoc 10% = 3h; AM 5% = 1.5h; 25.5h for the work
check(h.gross === 5400 && h.baseHours === 30 && h.bufferHours === 3 && h.accountManagementHours === 1.5 && h.availableHours === 25.5, 'retainer × months ÷ $180, less ad hoc 10% and account management 5%')
check(h.split.am === 0.3 && h.specialistHours === 19 && h.amHours === 6.5 && h.amHours + h.specialistHours === h.availableHours, 'Google Ads splits 30% AM, 70% specialist (DM Client Health Check), adding up to the hours for the work')
check(h.availablePerMonth === 8.5 && h.specialistPerMonth === 6.5 && h.amPerMonth === 2, 'hours a month')
check(pt.planHours({ ...plan, retainer: 3600 }, ga, 1800).baseHours === 60, "the plan's own retainer wins over the client's")
check(pt.planHours({ ...plan, settings: { adHocPercent: 0, accountManagementPercent: 0 } }, ga, 1800).availableHours === 30, 'the buffers are per plan')
const em = pt.planHours({ ...plan, service: 'email' }, sp.getService('email'), 1800)
check(pt.hoursSplit(sp.getService('email')).am === 1 && em.specialistHours === 0 && em.amHours === em.availableHours, 'Email hours are all AM, as on Monday')
check(pt.planHours(plan, ga, 0).baseHours === 0, 'no retainer, no hours')
for (const s of Object.values(sp.SERVICES)) check(typeof s.hours?.am === 'number', `${s.id}: hours split set`)

console.log('Monday boards')
check(boardFor() === MONDAY_BOARDS.seo && boardFor('nope') === null, 'SEO by default, unknown service refused')
check(Object.keys(MONDAY_BOARDS).join() === 'seo', 'only the SEO plan pushes to Monday')
// A board without an Objective column and with a frequency column, shaped like the Ongoing boards.
const ONGOING = {
  label: 'Ongoing', boardId: '1', groupIds: ['topics'],
  columns: { hours: 'numbers', timeline: 'scheduled_for', status: 'status2', assignee: 'person', freq: 'status_13' },
  statusLabel: 'Scheduled',
  freqLabels: { once: 'One-Off', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' },
}
for (const id of ['seo']) {
  const b = MONDAY_BOARDS[id]
  check(b && b.boardId && b.groupIds.length && b.columns.hours && b.columns.timeline && b.columns.status && b.statusLabel, `${id}: board, groups and columns named`)
}
const period = { startMonth: 1, startYear: 2027, endMonth: 3, endYear: 2027 }
const mt = [
  { name: 'ABC - Monthly reporting - 1 of 2', objectiveTitle: 'Account work', frequency: 'monthly', hours: 3, amHours: 3, specialistHours: 0 },
  { name: 'ABC - Other - 2 of 2', objectiveTitle: 'Account work', frequency: 'once', hours: 0, amHours: 0, specialistHours: 0 },
  { name: 'ABC - Build campaign - 1 of 2', objectiveTitle: 'Campaign: Brand search', frequency: 'once', hours: 6, amHours: 0, specialistHours: 6 },
  { name: 'ABC - Ad copy - 2 of 2', objectiveTitle: 'Campaign: Brand search', frequency: 'once', hours: 3, amHours: 1, specialistHours: 2 },
]
const rows = push.planSubitems(ONGOING, period, mt, { amPersonId: '1', specialistPersonId: '2', existing: new Set(['ABC - Ad copy - 2 of 2']) })
const cols = ONGOING.columns
check(rows[0].columnValues[cols.freq].label === 'Monthly' && rows[0].columnValues[cols.timeline].from === '2027-01-01' && rows[0].columnValues[cols.timeline].to === '2027-03-31', 'a monthly task spans the period with its frequency')
check(rows[2].columnValues[cols.timeline].from === rows[2].columnValues[cols.timeline].to && rows[2].columnValues[cols.freq].label === 'One-Off', 'a one-off lands on one working day, marked One-Off')
check(!('text' in rows[2].columnValues) && rows[2].columnValues[cols.hours] === '6', 'no Objective column: nothing written there; hours as a string')
check(JSON.stringify(rows[0].columnValues[cols.assignee]) === JSON.stringify({ personsAndTeams: [{ id: 1, kind: 'person' }] }) && rows[2].columnValues[cols.assignee].personsAndTeams[0].id === 2, 'AM on AM hours, specialist on specialist hours')
check(rows[3].skip && !rows[2].skip, 'a task already on Monday is skipped')
const seo = push.planSubitems(MONDAY_BOARDS.seo, period, [{ name: 'X', objectiveTitle: 'Obj', amHours: 1, seoHours: 2 }], { specialistPersonId: '9' })
check(seo[0].columnValues.text === 'Obj' && seo[0].columnValues.numbers2 === '3' && !('color' in seo[0].columnValues) && seo[0].columnValues.person.personsAndTeams[0].id === 9, 'SEO push unchanged: Objective column, AM + SEO hours, no frequency')
check(push.buildUpdateBody({ objectiveTitle: 'Campaign: A <b>', description: 'Do it' }, { withFor: true }) === '<b>For:</b> Campaign: A &lt;b&gt;<br/><br/><b>Details:</b> Do it', 'the update says what the task is for, escaped')
check(push.buildUpdateBody({ objectiveTitle: 'Obj' }) === '', 'no update when there is nothing to say')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

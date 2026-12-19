// Tests for the plans' hours and Monday push (src/lib/planTasks.js and
// api/monday): the retainer to hours maths matches the SEO plan's, tasks
// group by what they are for and roll forward with their items, and every
// service's board gets the right columns, schedule and people.
//
//   node scripts/plan-hours-monday.test.mjs

const sp = await import('../src/lib/servicePlanner.js')
const pt = await import('../src/lib/planTasks.js')
const { MONDAY_BOARDS, boardFor } = await import('../api/monday/_lib/boards.js')
const push = await import('../api/monday/push.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Hours')
const ga = sp.getService('google_ads')
const plan = { ...sp.createBlankPlan('google_ads', { startMonth: 1, startYear: 2027 }), settings: {} }
let h = pt.planHours(plan, ga, 1800)
// $1,800 × 3 = $5,400 ÷ 180 = 30h; ad hoc 10% = 3h; AM 5% = 1.5h; 25.5h for tasks
check(h.gross === 5400 && h.baseHours === 30 && h.bufferHours === 3 && h.accountManagementHours === 1.5 && h.availableForTasks === 25.5, 'retainer × months ÷ $180, less ad hoc 10% and account management 5%')
check(h.split.am === 0.3 && h.idealSpecialistHours === 19 && h.idealAmHours === 6.5, 'Google Ads splits 30% AM, 70% specialist (DM Client Health Check)')
check(pt.planHours({ ...plan, retainer: 3600 }, ga, 1800).baseHours === 60, "the plan's own retainer wins over the client's")
check(pt.planHours({ ...plan, settings: { adHocPercent: 0, accountManagementPercent: 0 } }, ga, 1800).availableForTasks === 30, 'the buffers are per plan')
check(pt.hoursSplit(sp.getService('email')).am === 1, 'Email hours are all AM, as on Monday')
for (const s of Object.values(sp.SERVICES)) {
  check(typeof s.hours?.am === 'number' && s.taskPresets?.length >= 3 && s.taskPresets.every(p => p.task && pt.FREQUENCIES.some(f => f.id === p.frequency)), `${s.id}: hours split and usual tasks set`)
}

console.log('Tasks')
const item = { ...sp.createItem(ga.itemKinds[0]), title: 'Brand search' }
const tasks = [
  pt.createPlanTask({ task: 'Monthly reporting', frequency: 'monthly', amHours: 3 }),
  pt.createPlanTask({ itemId: item.id, task: 'Build campaign', specialistHours: 6 }),
  pt.createPlanTask({ itemId: item.id, task: 'Ad copy', amHours: 1, specialistHours: 2 }),
  pt.createPlanTask({ itemId: 'gone', task: 'Orphan', specialistHours: 1 }),
  pt.createPlanTask({ task: '   ' }),
]
const withTasks = { ...plan, items: [item], settings: { tasks } }
h = pt.planHours(withTasks, ga, 1800)
check(h.totalAmHours === 4 && h.totalSpecialistHours === 9 && h.totalTaskHours === 13 && h.remainingHours === 12.5, 'task hours add up against what is available')
const groups = pt.groupTasks(withTasks)
check(groups[0].itemId === null && groups[0].tasks.length === 3 && groups[1].tasks.length === 2, 'Account work first (with orphans), then each item')
const mt = pt.buildPlanMondayTasks(withTasks, ga, 'ABC')
check(mt.length === 4, 'blank tasks are not pushed')
check(mt[0].name === 'ABC - Monthly reporting - 1 of 2' && mt[0].objectiveTitle === 'Account work' && mt[0].frequency === 'monthly', 'account work named and counted on its own')
check(mt[2].name === 'ABC - Build campaign - 1 of 2' && mt[2].objectiveTitle === 'Campaign: Brand search' && mt[2].hours === 6, 'campaign tasks name their campaign')
const rolled = sp.rolloverPlan({ ...withTasks, metrics: [], log: [] })
const rolledTasks = rolled.settings.tasks
check(rolledTasks.length === tasks.length && rolledTasks.every((t, i) => t.id !== tasks[i].id), 'tasks roll forward as new rows')
check(rolledTasks[1].itemId === rolled.items[0].id && rolled.items[0].id !== item.id, "tasks follow their campaign's copy")
check(sp.rolloverPlan({ ...withTasks, metrics: [], log: [] }, { keepItems: false }).settings.tasks.every(t => t.itemId === null), 'without the structure, tasks become Account work')
check(withTasks.settings.tasks[1].itemId === item.id, 'rolling over leaves the old plan alone')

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

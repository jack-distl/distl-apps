// Tasks and hours for the service plans (Google Ads, Paid social, Organic
// social, Email): the same retainer to hours maths as the SEO plan, and the
// tasks that use those hours, which Push to Monday sends to the service's
// board.
//
// Everything here is internal: the client view never reads it. Tasks are kept
// on the plan's settings (`settings.tasks`), each linked to the campaign,
// channel or flow it is for (`itemId`) or to none ("Account work": reporting,
// health checks, meetings). The two percentages sit beside them
// (`settings.adHocPercent`, `settings.accountManagementPercent`), so nothing
// here needs a new column.
//
// The maths, as on the SEO plan:
//   retainer × months ÷ $180 = base hours
//   − ad hoc (10%)            held back for unplanned requests
//   − account management (5%) reserved from AM time
//   = available for tasks
// and the split between AM and the specialist follows the DM Client Health
// Check board in Monday: 30% AM, 70% specialist for Google Ads, Paid social
// and Organic social, and all AM for Email.

import {
  HOURLY_RATE, DEFAULT_ADHOC_PERCENT, DEFAULT_ACCOUNT_MANAGEMENT_PERCENT,
  roundToHalf, calculatePeriodMonths, generateId,
} from './constants.js'

export const FREQUENCIES = [
  { id: 'once', label: 'One-off' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'quarterly', label: 'Quarterly' },
]

/** The AM / specialist split for a service, from its config (30 / 70 when unset). */
export function hoursSplit(service) {
  const h = service?.hours || {}
  const am = typeof h.am === 'number' ? h.am : 0.3
  return { am, specialist: 1 - am, specialistLabel: h.specialistLabel || 'Specialist' }
}

export const planTasks = plan => (Array.isArray(plan?.settings?.tasks) ? plan.settings.tasks : [])

export function createPlanTask({ itemId = null, task = '', frequency = 'once', amHours = 0, specialistHours = 0 } = {}) {
  return { id: generateId(), itemId, task, description: '', internalNotes: '', frequency, amHours, specialistHours }
}

const n = v => Number(v) || 0
export const taskHours = t => n(t.amHours) + n(t.specialistHours)

/**
 * The hours for one plan: the SEO plan's calc, for any service. `retainer` is
 * the plan's own (when set) or the client's retainer for the service.
 */
export function planHours(plan, service, clientRetainer = 0) {
  if (!plan) return null
  const retainerAmount = plan.retainer ?? (clientRetainer || 0)
  const months = calculatePeriodMonths(plan.startMonth, plan.startYear, plan.endMonth, plan.endYear)
  const gross = retainerAmount * months
  const baseHours = roundToHalf(gross / HOURLY_RATE)

  const adHocPercent = plan.settings?.adHocPercent ?? DEFAULT_ADHOC_PERCENT
  const bufferHours = roundToHalf(baseHours * (adHocPercent / 100))
  const netPool = roundToHalf(baseHours - bufferHours)

  const accountManagementPercent = plan.settings?.accountManagementPercent ?? DEFAULT_ACCOUNT_MANAGEMENT_PERCENT
  const accountManagementHours = roundToHalf(baseHours * (accountManagementPercent / 100))
  const availableForTasks = roundToHalf(netPool - accountManagementHours)

  let totalAmHours = 0
  let totalSpecialistHours = 0
  for (const t of planTasks(plan)) {
    totalAmHours += n(t.amHours)
    totalSpecialistHours += n(t.specialistHours)
  }
  totalAmHours = roundToHalf(totalAmHours)
  totalSpecialistHours = roundToHalf(totalSpecialistHours)
  const totalTaskHours = roundToHalf(totalAmHours + totalSpecialistHours)
  const remainingHours = roundToHalf(availableForTasks - totalTaskHours)

  const split = hoursSplit(service)
  const idealSpecialistHours = roundToHalf(netPool * split.specialist)
  const idealAmHours = roundToHalf(Math.max(0, netPool * split.am - accountManagementHours))

  return {
    retainerAmount, months, gross, baseHours, bufferHours, adHocPercent,
    accountManagementPercent, accountManagementHours, availableForTasks,
    totalAmHours, totalSpecialistHours, totalTaskHours, remainingHours,
    idealAmHours, idealSpecialistHours, split,
  }
}

/** What a task is for: its campaign, channel or flow's name, or "Account work". */
export function taskForLabel(plan, service, task) {
  const item = (plan?.items || []).find(i => i.id === task.itemId)
  if (!item) return 'Account work'
  const kind = service?.itemKinds?.find(k => k.kind === item.kind)
  const name = item.title?.trim() || `Untitled ${kind?.label?.toLowerCase() || 'item'}`
  return kind ? `${kind.label}: ${name}` : name
}

/**
 * The plan's tasks grouped by what they are for, in the plan's item order,
 * with Account work first. Tasks linked to an item that is gone fall into
 * Account work.
 */
export function groupTasks(plan) {
  const tasks = planTasks(plan)
  const items = plan?.items || []
  const known = new Set(items.map(i => i.id))
  const groups = [{ itemId: null, item: null, tasks: tasks.filter(t => !t.itemId || !known.has(t.itemId)) }]
  for (const item of items) groups.push({ itemId: item.id, item, tasks: tasks.filter(t => t.itemId === item.id) })
  return groups
}

/**
 * The plan's tasks, flattened for the push. Subitem names follow the SEO
 * plan's convention: "ABBR - Task - 1 of 3", counted within what each task is for.
 */
export function buildPlanMondayTasks(plan, service, abbreviation = '') {
  if (!plan) return []
  const prefix = abbreviation ? `${abbreviation} - ` : ''
  const out = []
  for (const group of groupTasks(plan)) {
    const list = group.tasks.filter(t => (t.task || '').trim())
    list.forEach((t, i) => {
      out.push({
        name: `${prefix}${t.task.trim()} - ${i + 1} of ${list.length}`,
        objectiveTitle: taskForLabel(plan, service, t),
        description: t.description || '',
        internalNotes: t.internalNotes || '',
        frequency: t.frequency || 'once',
        hours: taskHours(t),
        amHours: n(t.amHours),
        specialistHours: n(t.specialistHours),
        sortIndex: out.length,
      })
    })
  }
  return out
}

/** Carry tasks into a rolled-over plan, following each item to its copy (or to Account work). */
export function rollTasks(tasks, itemIdMap) {
  return (tasks || []).map(t => ({ ...t, id: generateId(), itemId: t.itemId && itemIdMap[t.itemId] ? itemIdMap[t.itemId] : null }))
}

// Hours for the service plans (Google Ads, Paid social, Organic social,
// Email): the same retainer to hours maths as the SEO plan. Internal only:
// the client view never reads it.
//
// These plans carry no task list (only the SEO plan has a chunk of tasks
// worth planning and pushing to Monday), so the hours say what the retainer
// buys: the period's hours, what is held back, and the AM / specialist split.
// The two percentages are kept per plan on its settings
// (`settings.adHocPercent`, `settings.accountManagementPercent`).
//
//   retainer × months ÷ $180 = base hours
//   − ad hoc (10%)            held back for unplanned requests
//   − account management (5%) reserved from AM time
//   = hours for the work
// split between AM and the specialist as on the DM Client Health Check board
// in Monday: 30% AM, 70% specialist for Google Ads, Paid social and Organic
// social, and all AM for Email.

import {
  HOURLY_RATE, DEFAULT_ADHOC_PERCENT, DEFAULT_ACCOUNT_MANAGEMENT_PERCENT,
  roundToHalf, calculatePeriodMonths,
} from './constants.js'

/** The AM / specialist split for a service, from its config (30 / 70 when unset). */
export function hoursSplit(service) {
  const h = service?.hours || {}
  const am = typeof h.am === 'number' ? h.am : 0.3
  return { am, specialist: 1 - am, specialistLabel: h.specialistLabel || 'Specialist' }
}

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
  const availableHours = roundToHalf(netPool - accountManagementHours)

  const split = hoursSplit(service)
  const specialistHours = roundToHalf(netPool * split.specialist)
  const amHours = roundToHalf(Math.max(0, netPool * split.am - accountManagementHours))
  const perMonth = h => (months > 0 ? roundToHalf(h / months) : 0)

  return {
    retainerAmount, months, gross, baseHours, bufferHours, adHocPercent,
    accountManagementPercent, accountManagementHours, availableHours,
    amHours, specialistHours, split,
    availablePerMonth: perMonth(availableHours),
    amPerMonth: perMonth(amHours),
    specialistPerMonth: perMonth(specialistHours),
  }
}

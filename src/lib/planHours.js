// Hours for the service plans (Google Ads, Paid social, Organic social,
// Email): the same retainer to hours maths as the SEO plan. Internal only:
// the client view never reads it.
//
// These plans carry no task list (only the SEO plan has a chunk of tasks
// worth planning and pushing to Monday), so the hours say what the retainer
// buys and how it splits. No ad hoc or account management buffers: with no
// tasks to plan against, holding hours back changes nothing (Jack, Dec 2026).
// The buffers stay on the SEO plan only.
//
//   retainer × months ÷ $180 = hours
// split between AM and the specialist as on the DM Client Health Check board
// in Monday: 30% AM, 70% specialist for Google Ads, Paid social and Organic
// social, and all AM for Email.

import { HOURLY_RATE, roundToHalf, calculatePeriodMonths } from './constants.js'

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

  const availableHours = baseHours

  const split = hoursSplit(service)
  const specialistHours = roundToHalf(baseHours * split.specialist)
  const amHours = roundToHalf(baseHours - specialistHours)
  const perMonth = h => (months > 0 ? roundToHalf(h / months) : 0)

  return {
    retainerAmount, months, gross, baseHours, availableHours,
    amHours, specialistHours, split,
    availablePerMonth: perMonth(availableHours),
    amPerMonth: perMonth(amHours),
    specialistPerMonth: perMonth(specialistHours),
  }
}

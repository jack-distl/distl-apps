// What we expect from a period, and how it landed against that.
//
// Results leads with what we expected, not with "is it better?". Plenty of
// retainers are about holding a good result or simply doing the work well,
// so a period carries an aim and a sentence of what we expect, and the
// result is read against that expectation, never against last quarter.
// Nothing in here touches React or the DOM.

import { metricStatus } from './servicePlanner.js'

export const AIMS = [
  { id: 'grow', label: 'Aiming to grow', hint: 'We expect the number to climb, and say roughly by how much.' },
  { id: 'hold', label: 'Aiming to hold steady', hint: 'The job is keeping a good result where it is. Holding it is a good quarter.' },
  { id: 'work', label: 'Doing the work', hint: 'The retainer is the work itself. The work done shows first, the numbers as context.' },
]
export const AIM_IDS = AIMS.map(a => a.id)

export const LANDED = {
  ahead: { id: 'ahead', label: 'Ahead of what we expected', tone: 'ink' },
  expected: { id: 'expected', label: 'As expected', tone: 'outline' },
  short: { id: 'short', label: 'A little short', tone: 'pink' },
  under: { id: 'under', label: 'Short of what we expected', tone: 'pink' },
}

export const aimLabel = id => (AIMS.find(a => a.id === id) || AIMS[0]).label

/** The period's aim: what was set, else grow where there are targets, else doing the work. */
export function aimFor(aim, hasTargets) {
  if (AIM_IDS.includes(aim)) return aim
  return hasTargets ? 'grow' : 'work'
}

/**
 * How a metric landed against what we expected: within 3% either way is
 * as expected, more than 5% better is ahead, up to 20% under is a little
 * short, more is short. Null without both numbers.
 */
export function landedFor(metric) {
  if (!metric || !metricStatus(metric)) return null
  const t = Number(metric.target), a = Number(metric.actual)
  if (!t || !a) return null
  const ratio = metric.lowerIsBetter ? t / a : a / t
  if (ratio >= 1.05) return 'ahead'
  if (ratio >= 0.97) return 'expected'
  if (ratio >= 0.8) return 'short'
  return 'under'
}

const list = names => names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/**
 * The page's headline: one sentence on how the services landed against
 * what we expected. `items` is [{ label, landed }]; services with no
 * landed are left out of the count.
 */
export function landedHeadline(items) {
  const judged = items.filter(i => i.landed)
  if (!judged.length) return null
  const short = judged.filter(i => i.landed === 'short' || i.landed === 'under')
  const ahead = judged.filter(i => i.landed === 'ahead')
  const fine = judged.length - short.length
  const word = n => (n === 1 ? 'one service' : `${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][n] || n} services`)
  if (!short.length) {
    return ahead.length
      ? `Everything landed where we expected, and ${list(ahead.map(i => i.label))} came in ahead`
      : 'Everything landed where we expected'
  }
  const tail = short.length === 1 && short[0].landed === 'short' ? 'came in a little short' : 'came in short of what we expected'
  if (!fine) return `${list(short.map(i => i.label))} ${tail}`
  const lead = word(fine)
  return `${lead[0].toUpperCase()}${lead.slice(1)} landed where we expected, and ${list(short.map(i => i.label))} ${tail}`
}

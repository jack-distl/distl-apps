// Retainers at a glance (admins only): every active client's monthly
// retainer now and at three earlier points a quarter apart, by service.
//
// A retainer at a month is the same rule as the client Overview: a period
// covering that month with its own retainer wins (the SEO plan's period, or
// a plan's), otherwise the client's retainer from Edit client. Plans that
// share one retainer (paid and organic social) add up. client_retainers
// keeps no history, so the trend only moves where periods carried a
// different retainer, or where a client started after that point.
// Dollars only: no hours here.

import { SERVICE_TYPES, SERVICE_LABELS } from './retainers.js'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const SHORT = { social_media: 'Social media' }

export const monthIndex = (year, month) => year * 12 + (month - 1)
export const monthLabel = i => MONTHS[((i % 12) + 12) % 12]

/** The label for a retainer type, short enough for a card. */
export function serviceLabel(key) {
  return SHORT[key] || SERVICE_LABELS[key] || key
}

/**
 * clients:   clients rows (only the active, non-example ones are counted)
 * retainers: { clientId: { service_type: monthly amount } }
 * periods:   [{ clientId, key (service_type), startYear, startMonth, endYear, endMonth, retainer }]
 * now:       Date
 *
 * Returns {
 *   points: [month index × 4, oldest first], labels,
 *   services: [key …] in order,
 *   clients: [{ id, name, client, byService: { key: [4 amounts] }, totals: [4], now, change, sinceStart }],
 *   totals: [4], byService: { key: [4] },
 * }
 */
export function buildRetainerGlance({ clients = [], retainers = {}, periods = [] } = {}, { now = new Date() } = {}) {
  const nowIdx = monthIndex(now.getFullYear(), now.getMonth() + 1)
  const points = [nowIdx - 9, nowIdx - 6, nowIdx - 3, nowIdx]
  const labels = points.map(monthLabel)

  const periodsBy = {}
  for (const p of periods || []) {
    if (!p?.clientId || !p.key || !(Number(p.retainer) > 0)) continue
    const s = monthIndex(p.startYear, p.startMonth)
    const e = monthIndex(p.endYear || p.startYear, p.endMonth || p.startMonth)
    ;((periodsBy[p.clientId] ||= {})[p.key] ||= []).push({ s, e, amount: Number(p.retainer), plan: p.plan || p.key })
  }

  const active = (clients || []).filter(c => {
    if (c?.is_example === true || c?.is_example === 1 || c?.is_example === '1') return false
    const stage = c?.stage || (c?.is_active ? 'active' : 'past')
    return stage === 'active'
  })

  const keysSeen = new Set()
  const rows = active.map(c => {
    const own = retainers?.[c.id] || {}
    const per = periodsBy[c.id] || {}
    const started = c.created_at ? (() => { const d = new Date(c.created_at); return monthIndex(d.getFullYear(), d.getMonth() + 1) })() : -Infinity
    const keys = new Set([...Object.keys(own).filter(k => Number(own[k]) > 0), ...Object.keys(per)])
    const byService = {}
    for (const k of keys) {
      const vals = points.map(m => {
        // A period covering m: one per plan (the latest start wins), plans sharing a retainer add up
        const byPlan = {}
        for (const p of per[k] || []) {
          if (p.s <= m && m <= p.e && (!byPlan[p.plan] || p.s > byPlan[p.plan].s)) byPlan[p.plan] = p
        }
        const fromPeriods = Object.values(byPlan).reduce((n, p) => n + p.amount, 0)
        if (fromPeriods > 0) return fromPeriods
        // Before the client started there was nothing. Otherwise, with no
        // history kept, assume the client's retainer as it is now
        if (m < started) return 0
        return Number(own[k]) || 0
      })
      if (vals.some(v => v > 0)) { byService[k] = vals; keysSeen.add(k) }
    }
    const totals = points.map((_, i) => Object.values(byService).reduce((n, v) => n + v[i], 0))
    return {
      id: c.id, name: c.name, client: c, byService, totals,
      now: totals[3], change: totals[3] - totals[2], sinceStart: totals[3] - totals[0],
    }
  }).filter(r => r.totals.some(v => v > 0))

  const services = [...SERVICE_TYPES.filter(k => keysSeen.has(k)), ...[...keysSeen].filter(k => !SERVICE_TYPES.includes(k)).sort()]
  const sum = f => points.map((_, i) => rows.reduce((n, r) => n + f(r, i), 0))
  const byService = Object.fromEntries(services.map(k => [k, sum((r, i) => r.byService[k]?.[i] || 0)]))

  rows.sort((a, b) => b.now - a.now || a.name.localeCompare(b.name))
  return { points, labels, services, clients: rows, totals: sum((r, i) => r.totals[i]), byService }
}

/** "$43,800" */
export function dollars(n) {
  return '$' + Math.round(Number(n) || 0).toLocaleString('en-AU')
}

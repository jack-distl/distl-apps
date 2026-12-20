// The client snapshot: one page a client can open from a link, no login.
// Their goal, what they invest each month, the journey so far, and for each
// service the plan running now beside its latest results, then what's next.
//
// Built from the client Overview's summary (lib/clientSummary.js) and
// Results (lib/results.js), so it says nothing those screens don't. The
// output is plain JSON: the team makes a link, and that link keeps the
// snapshot as it was that day (client_snapshots.data), so what the client
// opens never changes under them. Nothing in here touches React or the DOM.
//
// Client-safe on purpose: no hours, no team notes, no Blueprint whys. Results
// are never framed as better or worse, only against what we expected:
// Ahead of what we expected, As expected, or A little short.

import { formatMetric } from './servicePlanner.js'
import { SERVICE_LABELS } from './retainers.js'
import { monthIndexLabel, SEO_LINE } from './clientSummary.js'

export const SNAPSHOT_VERSION = 1

export const VERDICTS = {
  ahead: { label: 'Ahead of what we expected' },
  expected: { label: 'As expected' },
  short: { label: 'A little short' },
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const num = v => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(String(v).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(n) ? n : null
}
const fmt = n => Number(n).toLocaleString('en-AU')
const shortLabel = label => String(label || '').replace(/\s*\(.*\)\s*$/, '')

/** Where an actual sits against what we expected: ahead (10% or more better), as expected, or a little short (more than 5% under). */
export function verdict(actual, target, lowerIsBetter = false) {
  const a = num(actual), t = num(target)
  if (a === null || t === null || t === 0 || a === 0) return null
  const ratio = lowerIsBetter ? t / a : a / t
  if (ratio >= 1.1) return 'ahead'
  if (ratio >= 0.95) return 'expected'
  return 'short'
}

/** A number against its target as a bar: the fill and the target's tick, as % of the track. */
export function bar(actual, target) {
  const a = Math.max(num(actual) || 0, 0), t = Math.max(num(target) || 0, 0)
  const max = Math.max(a, t) * 1.15 || 1
  return { fill: Math.round((a / max) * 1000) / 10, tick: Math.round((t / max) * 1000) / 10 }
}

/** "Jan – Mar 2026" becomes "Jan–Mar 26" for a chart's axis. */
function axisLabel(label) {
  const m = String(label || '').match(/^(\w{3})\s*–\s*(\w{3})\s+(\d{4})$/)
  return m ? `${m[1]}–${m[2]} ${m[3].slice(2)}` : String(label || '')
}

/** The SEO results: search clicks each quarter as a trend, then times seen and the priority keywords' ranking. */
function seoResults(service) {
  const reviewed = (service?.periods || []).filter(p => p.reviewed)
  if (!reviewed.length) return null
  const stat = (p, key) => num(p.stats.find(s => s.key === key)?.value)
  const last = reviewed[reviewed.length - 1]
  const prev = reviewed[reviewed.length - 2] || null
  const first = reviewed[0]
  const points = reviewed.slice(-6).map(p => ({ label: axisLabel(p.label), value: stat(p, 'clicks') || 0 }))
  const clicks = stat(last, 'clicks')
  const firstClicks = stat(first, 'clicks')
  const figures = []
  const seen = stat(last, 'impressions')
  if (seen !== null) figures.push({ label: 'Times seen on Google', value: fmt(seen), sub: prev && stat(prev, 'impressions') !== null ? `${fmt(stat(prev, 'impressions'))} the quarter before` : '' })
  // Ranking on the period's own priority keywords, never the site's average
  const pr = last.priority
  if (pr && !pr.empty && pr.value != null) figures.push({ label: `Average ranking, ${pr.count === 1 ? 'our priority keyword' : `our ${pr.count} priority keywords`}`, value: Number(pr.value).toFixed(1), sub: pr.hasPrevious && pr.compared ? `${pr.movement} (lower is better)` : 'Lower is better' })
  return {
    label: last.label,
    trend: clicks === null ? null : {
      label: 'Clicks from Google, each quarter',
      value: fmt(clicks),
      sub: reviewed.length > 1 && firstClicks !== null ? `${fmt(firstClicks)} in ${first.label}` : '',
      points,
    },
    figures,
    metrics: [],
  }
}

/** A plan's results: its targets against actuals for the last period with numbers in, and the main number over time. */
function planResults(service) {
  const reviewed = (service?.periods || []).filter(p => p.reviewed)
  if (!reviewed.length) return null
  const last = reviewed[reviewed.length - 1]
  const metrics = (last.metrics || [])
    .filter(m => num(m.actual) !== null)
    .slice(0, 3)
    .map(m => {
      const hasTarget = num(m.target) !== null
      return {
        label: m.label,
        value: formatMetric(m.actual, m.unit),
        aim: hasTarget ? `Aiming for ${formatMetric(m.target, m.unit)}${m.lowerIsBetter ? ' or less' : ''}` : '',
        verdict: hasTarget ? verdict(m.actual, m.target, m.lowerIsBetter) : null,
        ...(hasTarget ? bar(m.actual, m.target) : {}),
      }
    })
  // The main number over time, when there's enough of it to be a story.
  const primary = last.metrics.find(m => m.isPrimary) || last.metrics[0]
  let trend = null
  if (primary && (!primary.unit || primary.unit === 'number')) {
    const points = reviewed
      .map(p => ({ p, m: (p.metrics || []).find(x => x.label === primary.label) }))
      .filter(x => x.m && num(x.m.actual) !== null)
      .slice(-6)
      .map(x => ({ label: axisLabel(x.p.label), value: num(x.m.actual) }))
    if (points.length >= 3) trend = { label: `${primary.label}, each ${service.noun || 'period'}`, points }
  }
  return { label: last.label, trend, figures: [], metrics }
}

/**
 * The snapshot for one client.
 *
 *   client:   the clients row (name)
 *   summary:  buildClientSummary's output
 *   results:  buildClientResults' output (client view)
 *   now:      the day it's made
 */
export function buildClientSnapshot({ client = null, summary = null, results = null } = {}, { now = new Date() } = {}) {
  const lines = summary?.lines || []
  const money = summary?.money || { rows: [], monthly: 0 }

  // Each service: the plan running now and its latest results.
  const sharedShown = new Set()
  const services = lines.map(l => {
    let retainer = l.retainer || 0
    let retainerNote = ''
    if (l.retainerSharedWith?.length) {
      const group = [l.id, ...l.retainerSharedWith].sort().join()
      if (sharedShown.has(group)) { retainer = 0; retainerNote = 'Part of the social media retainer' }
      else { sharedShown.add(group); retainerNote = 'Paid and organic social together' }
    }
    const svc = results?.byId?.[l.id] || null
    const res = l.id === SEO_LINE ? seoResults(svc) : planResults(svc)
    const cur = l.current
    return {
      id: l.id,
      label: l.label,
      retainer,
      retainerNote,
      plan: cur ? { label: cur.label, when: cur.when, goal: cur.goal || '', tasks: (cur.tasks || []).slice(0, 4) } : null,
      results: res,
    }
  })

  // The journey: when each service started, oldest first, then what's next.
  const starts = new Map()
  for (const row of summary?.timeline?.rows || []) {
    const first = Math.min(...row.bars.map(b => b.start))
    if (!Number.isFinite(first)) continue
    ;(starts.get(first) || starts.set(first, []).get(first)).push(row.label)
  }
  const journey = [...starts.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(-5)
    .map(([month, labels]) => ({
      when: monthIndexLabel(month),
      text: `${labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}` : labels[0]} ${labels.length > 1 ? 'start' : 'starts'}`,
    }))
  const moves = (summary?.nextUp || []).filter(n => n.nextUp)
  const next = (moves.length ? moves : (summary?.nextUp || [])).slice(0, 3).map(n => n.title).filter(Boolean)
  if (journey.length && next.length) journey.push({ when: 'Next', text: next[0], now: true })

  return {
    v: SNAPSHOT_VERSION,
    name: client?.name || '',
    asAt: `${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
    madeOn: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    goal: summary?.goal || '',
    monthly: money.monthly || 0,
    retainers: (money.rows || []).map(r => ({ label: shortLabel(r.label), amount: r.amount })),
    journey,
    services,
    next,
  }
}

/** A link token: 24 random characters, hard to guess, safe in a URL. */
export function snapshotToken(random = globalThis.crypto) {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(24)
  random.getRandomValues(bytes)
  return Array.from(bytes, b => chars[b % chars.length]).join('')
}

/** The public address of a snapshot link. */
export const snapshotPath = token => `/s/${token}`

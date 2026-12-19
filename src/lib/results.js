// Results: what Distl has done for a client and what it moved, per service,
// in order. The high-level page behind the Blueprint ("Results" on every
// client's tabs and the numbers in each item's sheet), and nothing to do
// with planning: the plans keep their own screens, this reads them.
//
// One shape for every service, so a single timeline can render SEO beside
// Google Ads beside Email:
//
//   service:  { id, label, kind: 'seo' | 'plan', periods: [period…], latest }
//   period:   { id, label, order, goal, result, planPeriodId, stats: [stat…], work: [item…],
//               outcomes: [item…], next: [item…], pages: [page…], metrics: [metric…] }
//             `planPeriodId` is the period on the service's own screen to open
//             for it (an SEO plan period, a plan), or null
//   stat:     { label, value, change, sub, accent }     the headline numbers
//   item:     { id, text, sub }                          what we did, what happened, what is next
//   page:     { id, name, position, change, isPriority } SEO only: the pages that moved
//   metric:   { id, label, target, actual, unit, status, lowerIsBetter, isPrimary }
//
// Periods run oldest first: the story reads top to bottom, and `latest` is
// the last one. `clientView` keeps to what the client has been shown: the
// SEO plan periods and plans that are shared, and the notes marked for the
// client. Nothing in here touches React or the DOM.

import { buildClientOverview, summariseOkrPeriods } from './clientOverview.js'
import { SERVICES as PLAN_SERVICES, SERVICE_IDS as PLAN_SERVICE_IDS, planPeriodLabel, formatMetric, metricStatus, primaryMetric, logEntries, PLAN_RESULTS } from './servicePlanner.js'
import { SERVICES, SEO_SERVICES, elementServices } from './blueprint.js'
import { formatNumber } from './sitemap/tree.js'

const SEO_ID = 'seo'

/** The word a plan's result shows the client. */
export function resultLabel(result) {
  return (PLAN_RESULTS.find(r => r.id === result) || PLAN_RESULTS[0]).client
}

/** { kind: 'up' | 'down' | 'flat' | 'none', delta } for a metric against its target, so a plan's numbers use the same marker as SEO's. */
function metricChange(m) {
  const status = metricStatus(m)
  if (!status) return null
  const t = Number(m.target), a = Number(m.actual)
  const delta = Math.abs(a - t)
  if (status === 'met') return { kind: 'up', delta }
  return { kind: 'down', delta }
}

// ─── SEO ─────────────────────────────────────────────────────

/**
 * SEO as one service: each Sitemap review is a period, with the SEO plan's
 * work in those months. OKR periods with no review yet still appear (as
 * work without numbers) so the story has no gaps.
 */
export function buildSeoResults(sitemap, okrPeriods = [], { clientView = false } = {}) {
  const periods = clientView ? (okrPeriods || []).filter(p => p.isPublished) : (okrPeriods || [])
  const overview = buildClientOverview(sitemap || null, periods)
  const out = []

  for (const r of overview.reviews) {
    const work = summariseOkrPeriods(r.okrPeriods)
    out.push({
      id: r.version.id,
      label: r.label,
      order: r.range ? r.range[0].getTime() : 0,
      reviewed: true,
      goal: r.okrPeriods.map(p => p.goal).filter(Boolean).join(' · ') || '',
      result: null,
      planPeriodId: r.okrPeriods[0]?.id || null,
      stats: [
        { key: 'clicks', label: 'Search clicks', value: formatNumber(r.all.clicks), change: r.all.clicksChange, accent: true },
        { key: 'impressions', label: 'Times seen on Google', value: formatNumber(r.all.impressions), change: r.all.impressionsChange },
        { key: 'position', label: 'Average Google ranking', value: r.all.avgPosition ?? '—', change: r.all.avgPositionChange, sub: `${r.all.rankedCount} keywords tracked` },
        { key: 'improved', label: 'Pages improved', value: r.improved.length, sub: r.declined.length ? `${r.declined.length} declined` : 'none declined' },
      ],
      work: r.okrPeriods.flatMap(p => (p.objectives || []).filter(o => o.isActioned !== false).map(o => ({
        id: o.id,
        text: o.title,
        sub: `${(o.keyResults || []).length} task${(o.keyResults || []).length === 1 ? '' : 's'}`,
      }))),
      hours: work.hours,
      outcomes: [],
      next: [],
      pages: [...r.improved, ...r.declined].map(m => ({ id: m.page.id, name: m.page.name, position: m.avgPosition, change: m.change, isPriority: !!m.isPriority })),
      metrics: [],
    })
  }

  for (const u of overview.unmatchedOkr) {
    const p = u.period
    out.push({
      id: p.id,
      label: u.label,
      order: Date.UTC(p.startYear, p.startMonth - 1, 1),
      reviewed: false,
      goal: p.goal || '',
      result: null,
      planPeriodId: p.id,
      stats: [],
      work: (p.objectives || []).filter(o => o.isActioned !== false).map(o => ({
        id: o.id,
        text: o.title,
        sub: `${(o.keyResults || []).length} task${(o.keyResults || []).length === 1 ? '' : 's'}`,
      })),
      hours: u.work.hours,
      outcomes: [],
      next: [],
      pages: [],
      metrics: [],
    })
  }

  out.sort((a, b) => a.order - b.order)
  return {
    id: SEO_ID,
    label: 'SEO',
    kind: 'seo',
    periods: out,
    latest: [...out].reverse().find(p => p.reviewed) || out[out.length - 1] || null,
    hasSitemap: overview.hasSitemap,
  }
}

// ─── The plans ───────────────────────────────────────────────

/** One plan service as periods: each plan's goal, result, targets against actuals and its notes. */
export function buildPlanResults(serviceId, plans = [], { clientView = false } = {}) {
  const service = PLAN_SERVICES[serviceId]
  if (!service) return null
  const list = [...(plans || [])]
    .filter(p => !clientView || p.isPublished)
    .sort((a, b) => (a.startYear - b.startYear) || (a.startMonth - b.startMonth))
  const periods = list.map(p => {
    const primary = primaryMetric(p)
    const metrics = (p.metrics || []).map(m => ({ id: m.id, label: m.label, target: m.target, actual: m.actual, unit: m.unit, status: metricStatus(m), lowerIsBetter: !!m.lowerIsBetter, isPrimary: primary ? m.id === primary.id : false, note: m.note || '' }))
    const ordered = primary ? [metrics.find(m => m.id === primary.id), ...metrics.filter(m => m.id !== primary.id)].filter(Boolean) : metrics
    const stats = ordered.slice(0, 4).map((m, i) => ({
      key: m.id,
      label: m.label,
      value: formatMetric(m.actual ?? m.target, m.unit),
      change: m.actual == null || m.actual === '' ? null : metricChange(m),
      sub: m.target == null || m.target === '' ? 'Target to come' : `Target ${formatMetric(m.target, m.unit)}${m.lowerIsBetter ? ' or less' : ''}${m.actual == null || m.actual === '' ? ' · awaiting results' : ''}`,
      status: m.status,
      accent: i === 0,
    }))
    const notes = kind => logEntries(p, kind, clientView).map(e => ({ id: e.id, text: e.body, sub: !clientView && e.isClient === false ? 'Team only' : null }))
    const structure = (p.items || []).length
    const kindLabel = service.itemKinds.length === 1 ? service.itemKinds[0].plural.toLowerCase() : 'items'
    return {
      id: p.id,
      label: planPeriodLabel(p),
      order: Date.UTC(p.startYear, p.startMonth - 1, 1),
      reviewed: metrics.some(m => m.actual != null && m.actual !== ''),
      goal: p.goal || '',
      result: p.result && p.result !== 'pending' ? p.result : null,
      planPeriodId: p.id,
      summary: p.summary || '',
      stats,
      work: [
        ...notes('action'),
        ...(structure && !notes('action').length ? [{ id: `${p.id}:structure`, text: `${structure} ${structure === 1 ? kindLabel.replace(/s$/, '') : kindLabel} ${p.result && p.result !== 'pending' ? 'ran' : 'running'}`, sub: null }] : []),
      ],
      outcomes: notes('outcome'),
      next: notes('recommendation'),
      pages: [],
      metrics: ordered,
      mediaSpend: service.budget.spend ? p.mediaSpend ?? null : null,
      isPublished: !!p.isPublished,
    }
  })
  return {
    id: serviceId,
    label: service.label,
    kind: 'plan',
    noun: service.periodNoun,
    periods,
    // As for SEO: the last period with results in, so the glance shows
    // what happened rather than the targets of the quarter still running.
    latest: [...periods].reverse().find(p => p.reviewed) || periods[periods.length - 1] || null,
  }
}

// ─── Everything ──────────────────────────────────────────────

/**
 * Every service with something to show, SEO first then the plans in their
 * fixed order. `plansByService` is { [serviceId]: plans[] }.
 */
export function buildClientResults({ sitemap = null, okrPeriods = [], plansByService = {} } = {}, { clientView = false } = {}) {
  const services = []
  const seo = buildSeoResults(sitemap, okrPeriods, { clientView })
  if (seo.periods.length) services.push(seo)
  for (const id of PLAN_SERVICE_IDS) {
    const built = buildPlanResults(id, plansByService?.[id] || [], { clientView })
    if (built && built.periods.length) services.push(built)
  }
  const first = services.flatMap(s => s.periods).sort((a, b) => a.order - b.order)[0] || null
  return {
    services,
    byId: Object.fromEntries(services.map(s => [s.id, s])),
    since: first ? first.label : null,
    hasAny: services.length > 0,
  }
}

/**
 * The result services a Blueprint item zooms into: SEO for the SEO
 * services, the plan for each planner service, once each, only those with
 * something to show.
 */
export function resultsForElement(results, element) {
  if (!results) return []
  const out = []
  const seen = new Set()
  for (const key of elementServices(element)) {
    const id = SEO_SERVICES.includes(key) ? SEO_ID : SERVICES[key]?.planner || null
    if (!id || seen.has(id)) continue
    seen.add(id)
    const svc = results.byId?.[id]
    if (svc && svc.periods.length) out.push(svc)
  }
  return out
}

/** "3 periods since Jan – Mar 2026". */
export function periodsLine(service) {
  const n = service?.periods?.length || 0
  if (!n) return 'Nothing yet'
  const first = service.periods[0].label
  return n === 1 ? `1 period · ${first}` : `${n} periods since ${first}`
}

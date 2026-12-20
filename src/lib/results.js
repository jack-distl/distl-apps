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
// Each period also says what we expected and how it landed against that
// (lib/expectations.js), never whether it beat last quarter:
//   aim, expectation, landed ('ahead' | 'expected' | 'short' | 'under' | null),
//   headline: { value, label, expected } the one number, and what we expected of it
//   second:   { value, label } one more number, or null (SEO: the average
//             ranking of that period's priority keywords, never the site's)
//   priorityPages: SEO only, priorityPagesView(): clicks, times seen and
//             average ranking for the priority pages, with a row per page
//   priority: SEO only, priorityView(): the period's priority keywords, how
//             many improved, held and dropped since the last review, the
//             average change, and those new to the list, new to ranking or not ranking
//   doing:    [{ id, text, on }] the work itself (objectives, campaigns, flows)
// and each service a `series` for its chart: [{ id, label, actual, expected }],
// oldest first, with `seriesLabel` and `lowerIsBetter`. SEO adds `altSeries`
// (average priority keyword ranking per period, each on its own list).
//
// Periods run oldest first: the story reads top to bottom, and `latest` is
// the last one. `clientView` keeps to the notes marked for the client;
// every period shows either way. Nothing in here touches React or the DOM.

import { buildClientOverview, summariseOkrPeriods } from './clientOverview.js'
import { SERVICES as PLAN_SERVICES, SERVICE_IDS as PLAN_SERVICE_IDS, planPeriodLabel, formatMetric, metricStatus, primaryMetric, logEntries, PLAN_RESULTS } from './servicePlanner.js'
import { SERVICES, SEO_SERVICES, elementServices } from './blueprint.js'
import { formatNumber } from './sitemap/tree.js'
import { priorityPageScope, aggregatePages, previousReview } from './sitemap/perf.js'
import { aimFor, landedFor, landedHeadline } from './expectations.js'

const SEO_ID = 'seo'

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const places = n => `${n} place${n === 1 ? '' : 's'}`

/**
 * The SEO ranking side of a period, on that review's own priority
 * keywords (perf.js priorityKeywordMovements), in words a client can read.
 * Never the site's average: the label says it's the priority list.
 */
export function priorityView(m) {
  if (!m || !m.count) return { count: 0, empty: true }
  const n = m.count
  const listWords = `the ${n === 1 ? 'priority keyword' : `${n} priority keywords`} we're working on`
  let movement = null
  if (!m.hasPrevious) movement = 'First review, so this is where they start'
  else if (m.compared) {
    const avg = m.avgChange === 0 ? 'average unchanged' : `average ${m.avgChange > 0 ? 'up' : 'down'} ${places(Math.abs(m.avgChange))}`
    movement = `${m.improved} of ${m.compared} improved, ${avg}`
  } else movement = 'None to compare with the last review yet'
  const extra = []
  if (m.hasPrevious && m.compared) {
    if (m.held) extra.push(`${m.held} held`)
    if (m.dropped) extra.push(`${m.dropped} dropped`)
  }
  const avgChange = m.hasPrevious && m.compared ? { kind: m.avgChange > 0 ? 'up' : m.avgChange < 0 ? 'down' : 'flat', delta: Math.abs(m.avgChange) } : { kind: 'none', delta: 0 }
  return {
    count: n,
    empty: false,
    clicks: m.hasSearches ? m.clicks : null,
    impressions: m.hasSearches ? m.impressions : null,
    clicksChange: m.clicksChange,
    impressionsChange: m.impressionsChange,
    figures: figuresFor({ clicks: m.clicks, clicksChange: m.clicksChange, impressions: m.impressions, impressionsChange: m.impressionsChange, avgPosition: m.avgPosition, avgPositionChange: avgChange }),
    value: m.avgPosition != null ? String(m.avgPosition) : null,
    label: `average ranking for ${listWords}`,
    movement,
    detail: extra.join(', '),
    improved: m.improved, held: m.held, dropped: m.dropped, compared: m.compared, avgChange: m.avgChange, hasPrevious: m.hasPrevious,
    newToList: m.newToList.map(k => ({ id: k.id, keyword: k.keyword, position: k.position })),
    newRanking: m.newRanking.map(k => ({ id: k.id, keyword: k.keyword, position: k.position })),
    notRanking: m.notRanking.map(k => ({ id: k.id, keyword: k.keyword })),
    keywords: m.keywords.map(k => ({ id: k.id, keyword: k.keyword, page: k.pageName, before: k.before, position: k.position, delta: k.delta, status: k.status, clicks: m.hasSearches ? k.clicks : null, impressions: m.hasSearches ? k.impressions : null })),
  }
}

/** Clicks, times seen and average ranking, each with its change since the last review. */
function figuresFor(a) {
  return [
    { key: 'clicks', label: 'Clicks', value: a.clicks != null ? formatNumber(a.clicks) : null, change: a.clicksChange },
    { key: 'impressions', label: 'Times seen on Google', value: a.impressions != null ? formatNumber(a.impressions) : null, change: a.impressionsChange },
    { key: 'position', label: 'Average ranking', value: a.avgPosition != null ? String(a.avgPosition) : null, change: a.avgPositionChange, lowerIsBetter: true },
  ]
}

/**
 * The same three numbers for the priority pages (every page flagged
 * Priority and every page under a priority hub): their clicks and times
 * seen from Search Console, and the average ranking of their tracked
 * keywords, each against the review before. One row per page.
 */
export function priorityPagesView(sitemap, version) {
  const scope = sitemap ? priorityPageScope(sitemap) : []
  if (!scope.length) return { count: 0, empty: true }
  const all = aggregatePages(sitemap, version, scope)
  const prev = previousReview(sitemap, version)
  const n = scope.length
  return {
    count: n,
    empty: false,
    label: `the ${n === 1 ? 'priority page' : `${n} priority pages`} we're working on`,
    clicks: all.clicks,
    impressions: all.impressions,
    clicksChange: all.clicksChange,
    impressionsChange: all.impressionsChange,
    avgPosition: all.avgPosition,
    avgPositionChange: all.avgPositionChange,
    figures: figuresFor(all),
    pages: scope.map(p => {
      const a = aggregatePages(sitemap, version, [p])
      return { id: p.id, name: p.name, url: p.url, hasPrevious: !!prev, clicks: a.clicks, clicksChange: a.clicksChange, impressions: a.impressions, avgPosition: a.avgPosition, avgPositionChange: a.avgPositionChange, hasPerf: a.hasPerf }
    }).filter(p => p.hasPerf).sort((a, b) => b.clicks - a.clicks),
  }
}


/**
 * SEO's numbers two ways, for the one switch on Results: the priority work
 * (clicks and times seen for the priority pages, ranking for this review's
 * priority keywords) or the whole site. Each is a headline (clicks) and two
 * figures (times seen, average ranking), labelled for what they cover.
 * `priority` is null when no priority pages or keywords are set.
 */
export function seoScopes(all, kw, pg) {
  const hasKw = !!(kw && !kw.empty)
  const hasPg = !!(pg && !pg.empty)
  const site = {
    headline: { value: formatNumber(all.clicks), raw: all.clicks, label: 'clicks from Google, the whole site', change: all.clicksChange },
    figures: [
      { key: 'impressions', label: 'Times seen on Google', value: formatNumber(all.impressions), change: all.impressionsChange },
      { key: 'position', label: 'Average ranking, every tracked keyword', value: all.avgPosition != null ? String(all.avgPosition) : null, change: all.avgPositionChange, lowerIsBetter: true },
    ],
    ranking: all.avgPosition ?? null,
  }
  if (!hasKw && !hasPg) return { site, priority: null }
  // Clicks come from the priority pages; with no pages flagged, from the priority keywords' searches
  const from = hasPg ? pg : (kw.clicks != null ? kw : null)
  const clicksLabel = hasPg ? `clicks to ${pg.label}` : `clicks on ${kw.label.replace(/^average ranking for /, '')}`
  const priority = {
    headline: from ? { value: formatNumber(from.clicks), raw: from.clicks, label: clicksLabel, change: from.clicksChange } : null,
    figures: [
      { key: 'impressions', label: 'Times seen on Google', value: from ? formatNumber(from.impressions) : null, change: from?.impressionsChange },
      hasKw
        ? { key: 'position', label: `Average ranking, ${kw.count === 1 ? 'the priority keyword' : `${kw.count} priority keywords`}`, value: kw.value, change: kw.figures[2].change, lowerIsBetter: true }
        : { key: 'position', label: 'Average ranking, the priority pages\' keywords', value: pg.avgPosition != null ? String(pg.avgPosition) : null, change: pg.avgPositionChange, lowerIsBetter: true },
    ],
    ranking: hasKw ? (kw.value != null ? Number(kw.value) : null) : (pg.avgPosition ?? null),
  }
  return { site, priority }
}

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

const seoSeries = (periods, pick) => periods
  .filter(p => p.reviewed && pick(p) != null)
  .map(p => ({ id: p.id, label: p.label, actual: Number(pick(p)), expected: null }))

/**
 * SEO as one service: each Sitemap review is a period, with the SEO plan's
 * work in those months. OKR periods with no review yet still appear (as
 * work without numbers) so the story has no gaps.
 */
export function buildSeoResults(sitemap, okrPeriods = []) {
  const periods = okrPeriods || []
  const overview = buildClientOverview(sitemap || null, periods)
  const out = []

  for (const r of overview.reviews) {
    const work = summariseOkrPeriods(r.okrPeriods)
    const pk = r.priorityKeywords
    const priority = priorityView(pk)
    const pagesView = priorityPagesView(sitemap, r.version)
    out.push({
      id: r.version.id,
      label: r.label,
      order: r.range ? r.range[0].getTime() : 0,
      reviewed: true,
      goal: r.okrPeriods.map(p => p.goal).filter(Boolean).join(' · ') || '',
      aim: aimFor(r.okrPeriods[0]?.aim, true),
      expectation: r.okrPeriods.map(p => p.expectation).filter(Boolean).join(' ') || '',
      landed: null,
      headline: { value: formatNumber(r.all.clicks), raw: r.all.clicks, label: 'clicks from Google', expected: null },
      // Ranking is reported on this period's priority keywords only
      second: priority.value != null ? { value: priority.value, label: priority.label } : null,
      priority,
      priorityPages: pagesView,
      scopes: seoScopes(r.all, priority, pagesView),
      doing: r.okrPeriods.flatMap(p => (p.objectives || []).filter(o => o.isActioned !== false).map(o => ({ id: o.id, text: o.title, on: true }))),
      result: null,
      planPeriodId: r.okrPeriods[0]?.id || null,
      stats: [
        { key: 'clicks', label: 'Search clicks', value: formatNumber(r.all.clicks), change: r.all.clicksChange, accent: true },
        { key: 'impressions', label: 'Times seen on Google', value: formatNumber(r.all.impressions), change: r.all.impressionsChange },
        { key: 'position', label: 'Priority keyword ranking', value: pk.avgPosition ?? '—', change: pk.hasPrevious && pk.compared ? { kind: pk.avgChange > 0 ? 'up' : pk.avgChange < 0 ? 'down' : 'flat', delta: Math.abs(pk.avgChange) } : { kind: pk.count ? 'new' : 'none', delta: 0 }, sub: pk.count ? plural(pk.count, 'priority keyword') : 'No priority keywords set' },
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
      aim: aimFor(p.aim, true),
      expectation: p.expectation || '',
      landed: null,
      headline: null,
      second: null,
      priority: null,
      priorityPages: null,
      scopes: null,
      doing: (p.objectives || []).filter(o => o.isActioned !== false).map(o => ({ id: o.id, text: o.title, on: true })),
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
    series: out.filter(p => p.headline).map(p => ({ id: p.id, label: p.label, actual: p.headline.raw, expected: null })),
    seriesLabel: 'Clicks from Google',
    lowerIsBetter: false,
    // Second chart: the average position of each period's own priority keywords
    altSeries: out.filter(p => p.priority?.value != null).map(p => ({ id: p.id, label: p.label, actual: Number(p.priority.value), expected: null })),
    altSeriesLabel: 'Average priority keyword ranking',
    altLowerIsBetter: true,
    // The chart on the right follows the Priority / Whole site switch: clicks or ranking for each
    scopeSeries: {
      priority: {
        clicks: seoSeries(out, p => p.scopes?.priority?.headline?.raw),
        ranking: seoSeries(out, p => p.scopes?.priority?.ranking),
        clicksLabel: 'Clicks to the priority pages',
        rankingLabel: 'Average ranking of the priority keywords',
      },
      site: {
        clicks: seoSeries(out, p => p.scopes?.site?.headline?.raw),
        ranking: seoSeries(out, p => p.scopes?.site?.ranking),
        clicksLabel: 'Clicks from Google, the whole site',
        rankingLabel: 'Average ranking of every tracked keyword',
      },
    },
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
    const has = v => v != null && v !== ''
    const head = ordered[0] || null
    const other = ordered[1] || null
    const expectedText = m => (has(m.target) ? `${formatMetric(m.target, m.unit)}${m.lowerIsBetter ? ' or less' : ''}` : null)
    const lower = s => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s)
    return {
      id: p.id,
      label: planPeriodLabel(p),
      order: Date.UTC(p.startYear, p.startMonth - 1, 1),
      reviewed: metrics.some(m => m.actual != null && m.actual !== ''),
      goal: p.goal || '',
      aim: aimFor(p.aim, metrics.some(m => has(m.target))),
      expectation: p.expectation || '',
      landed: head ? landedFor(head) : null,
      headline: head ? { value: has(head.actual) ? formatMetric(head.actual, head.unit) : '—', raw: has(head.actual) ? Number(head.actual) : null, label: lower(head.label), expected: expectedText(head) } : null,
      second: other && has(other.actual) ? { value: formatMetric(other.actual, other.unit), label: `${lower(other.label)}${expectedText(other) ? `, expected ${expectedText(other)}` : ''}` } : null,
      doing: (p.items || []).filter(it => it.status !== 'ended').map(it => ({ id: it.id, text: it.title, on: it.status === 'live' })),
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
  const first = list.map(primaryMetric).find(Boolean)
  return {
    id: serviceId,
    label: service.label,
    kind: 'plan',
    noun: service.periodNoun,
    periods,
    series: periods.filter(p => p.headline && p.headline.raw != null).map(p => {
      const m = p.metrics[0]
      return { id: p.id, label: p.label, actual: p.headline.raw, expected: m && m.target != null && m.target !== '' ? Number(m.target) : null, unit: m?.unit }
    }),
    seriesLabel: first ? first.label : '',
    lowerIsBetter: !!first?.lowerIsBetter,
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
  const seo = buildSeoResults(sitemap, okrPeriods)
  if (seo.periods.length) services.push(seo)
  for (const id of PLAN_SERVICE_IDS) {
    const built = buildPlanResults(id, plansByService?.[id] || [], { clientView })
    if (built && built.periods.length) services.push(built)
  }
  const first = services.flatMap(s => s.periods).sort((a, b) => a.order - b.order)[0] || null
  return {
    services,
    headline: landedHeadline(services.map(s => ({ label: s.label, landed: s.latest?.landed || null }))),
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

// The client Overview: the big picture of one client for the team. Where
// they're at, what they're on and why, what each retainer is worth and the
// hours it buys, what we're doing right now, how the results are going, and
// what we could help with next. Internal: the money and hours never show in
// Client view.
//
// It reads what the other screens already keep (the client's retainers,
// their Blueprint, the SEO plan's periods, the plans and Results) and adds
// nothing to the database. Nothing in here touches React or the DOM.
//
//   lines:     one per piece of ongoing work: SEO (with AI search), then each
//              plan's service. The Blueprint items behind it and their why,
//              its retainer, the period running now and the latest result.
//   projects:  Blueprint items running that have no plan (brand, web …)
//   money:     the retainers, the hours they buy, the year's value, media budgets
//   timeline:  every period of every line on one month axis
//   nextUp:    the next moves, then the items on Later with the most impact

import {
  SERVICES, ACTIVE_STATUSES, STATUS_META, LEVELS,
  plannerLineKey, isNextMove, serviceLine, clientStage, STAGE_META,
} from './blueprint.js'
import { SERVICES as PLAN_SERVICES, SERVICE_IDS as PLAN_SERVICE_IDS, planPeriodLabel } from './servicePlanner.js'
import { SERVICE_LABELS } from './retainers.js'
import { okrPeriodLabel } from './clientOverview.js'
import { HOURLY_RATE } from './constants.js'

export const SEO_LINE = 'seo'

const monthIndex = (year, month) => year * 12 + (month - 1)
const periodStart = p => monthIndex(p.startYear, p.startMonth)
const periodEnd = p => monthIndex(p.endYear, p.endMonth)
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Mar 2026" for a month index. */
export function monthIndexLabel(i) {
  return `${MONTHS_SHORT[((i % 12) + 12) % 12]} ${Math.floor(i / 12)}`
}

/** Hours a monthly amount buys at the platform's rate, to the half hour. */
export function retainerHours(amount) {
  const n = Number(amount) || 0
  return Math.round((n / HOURLY_RATE) * 2) / 2
}

/**
 * The period running in `now`'s month, else the next to start, else the
 * last to finish. { period, when: 'now' | 'next' | 'last', month, months }
 * with `month` the month it's up to (1-based) when running. Null when none.
 */
export function currentPeriod(periods, now = new Date()) {
  const list = (periods || []).filter(p => p && p.startMonth && p.startYear && p.endMonth && p.endYear)
  if (!list.length) return null
  const today = monthIndex(now.getFullYear(), now.getMonth() + 1)
  const running = list
    .filter(p => periodStart(p) <= today && periodEnd(p) >= today)
    .sort((a, b) => periodStart(b) - periodStart(a))[0]
  const months = p => periodEnd(p) - periodStart(p) + 1
  if (running) return { period: running, when: 'now', month: today - periodStart(running) + 1, months: months(running) }
  const next = list.filter(p => periodStart(p) > today).sort((a, b) => periodStart(a) - periodStart(b))[0]
  if (next) return { period: next, when: 'next', month: 0, months: months(next) }
  const last = [...list].sort((a, b) => periodEnd(b) - periodEnd(a))[0]
  return { period: last, when: 'last', month: months(last), months: months(last) }
}

/** The retainer types a line draws on (client_retainers.service_type). */
function lineRetainerKey(line) {
  if (line === SEO_LINE) return 'seo'
  return PLAN_SERVICES[line]?.retainerKey || null
}

/** The label of a line: "SEO", "Google Ads" … */
export function lineLabel(line) {
  if (line === SEO_LINE) return 'SEO'
  return PLAN_SERVICES[line]?.label || SERVICES[line]?.label || line
}

const statusRank = s => (s === 'amber' ? 2 : s === 'green' ? 1 : 0)
const impactRank = i => LEVELS.indexOf(i)

/**
 * Everything the Overview shows for one client.
 *
 *   client:         the clients row (stage, created_at)
 *   retainers:      { [service_type]: monthly amount }
 *   board:          useBlueprint's board ({ blueprint, elements, log, notes }) or null
 *   okrPeriods:     the SEO plan's periods (useOkrData)
 *   plansByService: { [serviceId]: plans[] } (fetchClientPlans)
 *   results:        buildClientResults' output, or null
 */
export function buildClientSummary({ client = null, retainers = {}, board = null, okrPeriods = [], plansByService = {}, results = null } = {}, { now = new Date() } = {}) {
  const elements = board?.elements || []
  const running = elements.filter(e => ACTIVE_STATUSES.includes(e.status))

  // ── Lines: SEO and each plan's service ──
  const lineIds = new Set()
  const byLine = {}
  for (const el of running) {
    const key = plannerLineKey(el)
    if (!key) continue
    lineIds.add(key)
    ;(byLine[key] ||= []).push(el)
  }
  if ((okrPeriods || []).length || Number(retainers?.seo) > 0) lineIds.add(SEO_LINE)
  for (const id of PLAN_SERVICE_IDS) {
    if ((plansByService?.[id] || []).length) lineIds.add(id)
    const rk = PLAN_SERVICES[id]?.retainerKey
    // A shared retainer (social media covers paid and organic) only brings in
    // a line when nothing else names which of the two it pays for.
    const shared = PLAN_SERVICE_IDS.filter(o => PLAN_SERVICES[o]?.retainerKey === rk).length > 1
    if (rk && Number(retainers?.[rk]) > 0 && !shared) lineIds.add(id)
  }
  if (Number(retainers?.social_media) > 0 && !PLAN_SERVICE_IDS.some(id => PLAN_SERVICES[id]?.retainerKey === 'social_media' && lineIds.has(id))) {
    lineIds.add('paid_social')
  }

  const order = [SEO_LINE, ...PLAN_SERVICE_IDS]
  const lines = order.filter(id => lineIds.has(id)).map(id => {
    // Running items first; a line with none running falls back to the items on Later, for their why.
    const els = (byLine[id] || elements.filter(e => plannerLineKey(e) === id)).slice().sort((a, b) => statusRank(b.status) - statusRank(a.status))
    const periods = id === SEO_LINE ? (okrPeriods || []) : (plansByService?.[id] || [])
    const cur = currentPeriod(periods, now)
    const retainerKey = lineRetainerKey(id)
    const clientRetainer = Number(retainers?.[retainerKey]) || 0
    const periodRetainer = cur ? Number(id === SEO_LINE ? cur.period.seoRetainer : cur.period.retainer) || 0 : 0
    const sharedWith = retainerKey
      ? order.filter(o => o !== id && lineIds.has(o) && lineRetainerKey(o) === retainerKey)
      : []
    const svcResults = results?.byId?.[id] || null
    const latest = svcResults?.latest || null
    const status = els.length ? els[0].status : null
    return {
      id,
      label: lineLabel(id),
      onBoard: els.length > 0,
      status,
      statusLabel: status ? STATUS_META[status]?.label : null,
      items: els.map(e => ({ id: e.id, title: e.title, why: (e.why || '').trim(), status: e.status, nextUp: isNextMove(e), services: serviceLine(e) })),
      why: els.map(e => (e.why || '').trim()).find(Boolean) || '',
      retainer: periodRetainer || clientRetainer,
      retainerFromPeriod: !!periodRetainer && periodRetainer !== clientRetainer,
      retainerSharedWith: periodRetainer ? [] : sharedWith,
      hours: retainerHours(periodRetainer || clientRetainer),
      current: cur && {
        id: cur.period.id,
        label: id === SEO_LINE ? okrPeriodLabel(cur.period) : planPeriodLabel(cur.period),
        when: cur.when,
        month: cur.month,
        months: cur.months,
        goal: (cur.period.goal || '').trim(),
        tier: cur.period.tier ?? null,
        mediaSpend: id === SEO_LINE ? null : (PLAN_SERVICES[id]?.budget?.spend ? Number(cur.period.mediaSpend) || 0 : null),
        isPublished: !!cur.period.isPublished,
        objectives: id === SEO_LINE ? (cur.period.objectives || []).filter(o => o.isActioned !== false).map(o => o.title).filter(Boolean) : [],
      },
      latest: latest && {
        label: latest.label,
        result: latest.result || null,
        reviewed: !!latest.reviewed,
        stats: (latest.stats || []).slice(0, 3),
      },
      periodCount: periods.length,
      doc: PLAN_SERVICES[id]?.doc || null,
    }
  })

  // ── Projects: running items with no plan behind them ──
  const projects = running
    .filter(e => !plannerLineKey(e))
    .sort((a, b) => statusRank(b.status) - statusRank(a.status))
    .map(e => ({ id: e.id, title: e.title, why: (e.why || '').trim(), status: e.status, statusLabel: STATUS_META[e.status]?.label, services: serviceLine(e), nextUp: isNextMove(e) }))

  // ── What we could help with next ──
  const later = elements.filter(e => !ACTIVE_STATUSES.includes(e.status))
  const nextUp = [
    ...elements.filter(isNextMove),
    ...later.filter(e => !isNextMove(e)).sort((a, b) => impactRank(b.impact) - impactRank(a.impact) || (a.sort_order ?? 0) - (b.sort_order ?? 0)),
  ].slice(0, 6).map(e => ({ id: e.id, title: e.title, what: (e.what || '').trim(), why: (e.why || '').trim(), services: serviceLine(e), nextUp: isNextMove(e), running: ACTIVE_STATUSES.includes(e.status), impact: e.impact }))

  // ── Money ──
  // What each retainer is now: the client's, unless the lines it pays for
  // set their own on the period running (or the last one), which then win.
  const amounts = Object.fromEntries(Object.entries(retainers || {}).map(([k, v]) => [k, Number(v) || 0]))
  const fromPeriods = {}
  for (const l of lines) {
    const key = lineRetainerKey(l.id)
    if (key && l.retainerFromPeriod) fromPeriods[key] = (fromPeriods[key] || 0) + l.retainer
  }
  Object.assign(amounts, fromPeriods)
  const retainerRows = Object.entries(amounts)
    .map(([key, amount]) => ({ key, label: SERVICE_LABELS[key] || key, amount, fromPeriod: key in fromPeriods }))
    .filter(r => r.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map(r => ({ ...r, hours: retainerHours(r.amount) }))
  const monthly = retainerRows.reduce((n, r) => n + r.amount, 0)
  const mediaRows = lines
    .filter(l => l.current?.mediaSpend && l.current.when !== 'last')
    .map(l => ({ key: l.id, label: l.label, amount: l.current.mediaSpend }))
  const money = {
    rows: retainerRows,
    monthly,
    annual: monthly * 12,
    hours: retainerHours(monthly),
    rate: HOURLY_RATE,
    media: mediaRows,
    mediaMonthly: mediaRows.reduce((n, r) => n + r.amount, 0),
  }

  // ── Timeline: every period of every line on one month axis ──
  const rows = []
  for (const l of lines) {
    const periods = l.id === SEO_LINE ? (okrPeriods || []) : (plansByService?.[l.id] || [])
    const bars = periods
      .filter(p => p.startMonth && p.startYear && p.endMonth && p.endYear)
      .map(p => ({
        id: p.id,
        start: periodStart(p),
        end: periodEnd(p),
        label: l.id === SEO_LINE ? okrPeriodLabel(p) : planPeriodLabel(p),
        goal: (p.goal || '').trim(),
        result: l.id === SEO_LINE ? null : (p.result && p.result !== 'pending' ? p.result : null),
        isCurrent: l.current?.id === p.id && l.current.when === 'now',
      }))
      .sort((a, b) => a.start - b.start)
    if (bars.length) rows.push({ id: l.id, label: l.label, bars })
  }
  const today = monthIndex(now.getFullYear(), now.getMonth() + 1)
  let timeline = null
  if (rows.length) {
    const all = rows.flatMap(r => r.bars)
    const last = Math.max(today, ...all.map(b => b.end))
    // Two years back at most, so the bars stay readable; older periods are counted.
    const first = Math.max(Math.min(...all.map(b => b.start)), last - 23)
    const hidden = all.filter(b => b.end < first).length
    timeline = {
      first,
      last,
      today: today >= first && today <= last ? today : null,
      months: Array.from({ length: last - first + 1 }, (_, i) => first + i),
      hidden,
      rows: rows.map(r => ({ ...r, bars: r.bars.filter(b => b.end >= first).map(b => ({ ...b, start: Math.max(b.start, first) })) })),
    }
  }

  // ── Where they're at ──
  const stage = client ? clientStage(client) : 'active'
  const signedOn = (board?.log || [])
    .filter(e => e.kind === 'stage' && e.to_value === 'active')
    .map(e => e.created_at)
    .sort()[0] || null
  const allStarts = [
    ...(okrPeriods || []).map(periodStart),
    ...PLAN_SERVICE_IDS.flatMap(id => (plansByService?.[id] || []).map(periodStart)),
  ].filter(Number.isFinite)
  const firstWork = allStarts.length ? Math.min(...allStarts) : null
  const notes = (board?.notes || [])
    .filter(n => (n.body || '').trim())
    .slice()
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))

  return {
    stage,
    stageLabel: STAGE_META[stage]?.label || stage,
    since: firstWork != null ? monthIndexLabel(firstWork) : null,
    signedOn,
    goal: (board?.blueprint?.goal || '').trim(),
    summary: (board?.blueprint?.summary || '').trim(),
    hasBoard: elements.length > 0,
    lines,
    projects,
    nextUp,
    money,
    timeline,
    notes: notes.slice(0, 3),
    noteCount: notes.length,
  }
}

/** Services the summary counts as running, for the header: SEO and AI search count once. */
export function runningServiceCount(summary) {
  return (summary?.lines?.length || 0) + (summary?.projects?.length || 0)
}

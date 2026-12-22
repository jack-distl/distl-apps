// A client's tabs: Overview, Blueprint, Customer journey, SEO plan, Sitemap, one tab per plan
// that is running (Google Ads, Paid social, Organic social, Email), then
// Results. Each tab follows its switch in Team access (lib/features.js).
//
// A planner tab shows when the service is running on the Blueprint (green or
// amber), when the client has a retainer for it, or when a plan already
// exists, so the board is a guide and never a lock. Prospects get their
// Blueprint (or their Overview while the Blueprint is switched off) and a
// Customer journey once it's started.

import { SERVICES, SERVICE_LIST, clientStage } from './blueprint.js'
import { PLANNER_APPS, plannerHref } from './servicePlanner.js'
import { clientPath } from './clientRoutes.js'

/** Planner service ids, in tab order: every service a Service Planner covers. */
export const PLANNER_SERVICES = PLANNER_APPS.flatMap(a => a.services)

export const TAB_LABELS = { overview: 'Overview', blueprint: 'Blueprint', journey: 'Customer journey', okr: 'SEO plan', sitemap: 'Sitemap', results: 'Results', support: 'Support' }

export const plannerTabLabel = id => SERVICES[id]?.label || id

/** The Team access switch behind each tab. */
export const TAB_FEATURES = {
  blueprint: 'blueprint', journey: 'customer_journey', okr: 'seo_plan', sitemap: 'sitemap', results: 'results', support: 'client_hub',
  google_ads: 'plan_google_ads', paid_social: 'plan_paid_social', organic_social: 'plan_organic_social', email: 'plan_email',
}

/**
 * The planner services a client has: from the board's running services,
 * the client's retainers ({ retainer type: amount }) and existing plans
 * ({ serviceId: summary }).
 */
export function clientPlanners({ active = [], retainers = {}, plans = {} } = {}) {
  const running = active instanceof Set ? active : new Set(active || [])
  const out = new Set()
  for (const s of SERVICE_LIST) {
    if (s.planner && running.has(s.key)) out.add(s.planner)
  }
  for (const id of PLANNER_SERVICES) {
    const retainerKey = SERVICES[id]?.retainerKey
    if (retainerKey && Number(retainers?.[retainerKey]) > 0) out.add(id)
    if (plans?.[id]) out.add(id)
  }
  return PLANNER_SERVICES.filter(id => out.has(id))
}

/**
 * The tabs the client never gets: the Overview, which carries the retainers,
 * hours and internal notes (in Client view it hands over to the Blueprint).
 * The Sitemap shows in Client view too, read only, without its imports,
 * exports and versions.
 */
export const INTERNAL_TABS = ['overview']

/**
 * Which of a client's tools have something in them, from what
 * useActiveServices gives: a Blueprint with a goal or anything on it, an SEO
 * plan with a period (or an SEO retainer, or SEO running on the Blueprint, so
 * there's a plan to make), a sitemap, and Results once any of those or a plan
 * exists. A Customer journey counts once it has an audience.
 * `sources.tools` is { seo_plan, sitemap, journey } (null while loading).
 */
export function toolsWithContent(sources = {}) {
  const tools = sources.tools || {}
  const running = sources.active instanceof Set ? sources.active : new Set(sources.active || [])
  const has = {
    blueprint: !!sources.hasBoard && (Number(sources.elements) > 0 || !!String(sources.goal || '').trim()),
    okr: !!tools.seo_plan || Number(sources.retainers?.seo) > 0 || running.has('seo'),
    sitemap: !!tools.sitemap,
    journey: !!tools.journey,
  }
  has.results = !!tools.seo_plan || has.sitemap || clientPlanners(sources).length > 0
  return has
}

/** Has the client anything yet (Blueprint, Customer journey, SEO plan, Sitemap or a plan)? Off: the tabs offer Get started. */
export function hasAnyTool(sources = {}) {
  if (sources.tools == null) return true // still loading, or no presence check: don't offer it
  const has = toolsWithContent(sources)
  return has.blueprint || has.journey || has.okr || has.sitemap || clientPlanners(sources).length > 0
}

/**
 * [{ id, label, href }] for a client. `sources` is what useActiveServices
 * gives for the client; `can` is useAccess().can. With `clientView` the
 * internal tabs are left out, which is the row the client sees in the room.
 *
 * Blueprint, Customer journey, SEO plan, Sitemap and Results only show once they have
 * something in them (toolsWithContent), so a new client is Overview and
 * Support plus Get started. The tab of the page you're on always shows.
 * With no `sources.tools` at all (older callers) every tab shows.
 */
export function clientTabs(client, sources = {}, { clientView = false, can = () => true, pathname = null } = {}) {
  if (!client) return []
  const allowed = t => !TAB_FEATURES[t.id] || can(TAB_FEATURES[t.id])
  const overview = { id: 'overview', label: TAB_LABELS.overview, href: clientPath('clients', client) }
  const blueprint = { id: 'blueprint', label: TAB_LABELS.blueprint, href: clientPath('clients', client, 'blueprint') }
  const journey = { id: 'journey', label: TAB_LABELS.journey, href: clientPath('clients', client, 'journey') }
  // A prospect has their Blueprint, and a Customer journey once it's started
  if (clientStage(client) === 'prospect') {
    const started = sources.tools === undefined || (sources.tools && toolsWithContent(sources).journey) || (pathname && activeTab([journey], pathname))
    return [can('blueprint') ? blueprint : overview, ...(can('customer_journey') && started ? [journey] : [])]
  }
  let tabs = [
    overview,
    blueprint,
    journey,
    { id: 'okr', label: TAB_LABELS.okr, href: clientPath('okr', client) },
    { id: 'sitemap', label: TAB_LABELS.sitemap, href: clientPath('sitemap', client) },
    ...clientPlanners(sources).map(id => ({ id, label: plannerTabLabel(id), href: plannerHref(id, client) })),
    { id: 'results', label: TAB_LABELS.results, href: clientPath('clients', client, 'results') },
    { id: 'support', label: TAB_LABELS.support, href: clientPath('clients', client, 'support') },
  ].filter(allowed)
  if (sources.tools !== undefined) {
    const has = sources.tools === null ? {} : toolsWithContent(sources)
    const here = pathname ? activeTab(tabs, pathname) : null
    const optional = ['blueprint', 'journey', 'okr', 'sitemap', 'results']
    tabs = tabs.filter(t => !optional.includes(t.id) || has[t.id] || t.id === here)
  }
  return clientView ? tabs.filter(t => !INTERNAL_TABS.includes(t.id)) : tabs
}

/** The tab a path belongs to, or null. */
export function activeTab(tabs, pathname) {
  const match = tabs
    .filter(t => pathname === t.href || pathname.startsWith(t.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]
  return match?.id || null
}

/**
 * The services a client has running, as labels for their card: services
 * green or amber on the Blueprint, plus the SEO retainer and the plans.
 */
export function clientServiceLabels(sources = {}) {
  const keys = new Set(sources.active instanceof Set ? sources.active : (sources.active || []))
  if (Number(sources.retainers?.seo) > 0) keys.add('seo')
  for (const id of clientPlanners(sources)) keys.add(id)
  return SERVICE_LIST.filter(s => keys.has(s.key)).map(s => s.label || s.key)
}

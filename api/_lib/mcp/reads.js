// What Claude can read through the connector. Each read runs as the person
// (their token, so row rules apply) and follows their Team access switches,
// the same as the screens they can open: what an admin sees when they pick
// that person in Team view. Every answer carries links into the app.

import { db, eq } from './db.js'
import { PLAN_FEATURES, runQuery, readProcess } from '../../assistant/_lib/data.js'
import { findClientByRef, clientSlug } from '../../../src/lib/clientRoutes.js'
import { plannerHref } from '../../../src/lib/servicePlanner.js'
import { currentPeriod, periodLabel, seoPeriodHours } from '../../../src/lib/assistant/scripts.js'

export const PLAN_SERVICES = Object.keys(PLAN_FEATURES)

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The links for one client, only to screens this person can open. */
export function clientLinks(client, ctx) {
  const { access, base } = ctx
  const slug = clientSlug(client)
  const links = { overview: `${base}/clients/${slug}` }
  if (access.can('blueprint')) links.blueprint = `${base}/clients/${slug}/blueprint`
  if (access.can('results')) links.results = `${base}/clients/${slug}/results`
  if (access.can('seo_plan')) links.seo_plan = `${base}/okr/${slug}`
  if (access.can('sitemap')) links.sitemap = `${base}/sitemap/${slug}`
  for (const s of access.planServices) links[`${s}_plan`] = base + plannerHref(s, client)
  return links
}

/** Every client and prospect this person can see (the Example only with its switch). */
export async function loadClients(ctx) {
  if (!ctx.clients) {
    const rows = await db.get('clients?select=id,name,abbreviation,stage,is_active,is_example&order=name.asc', ctx.token)
    ctx.clients = rows.filter(c => !c.is_example || ctx.access.can('example_client'))
  }
  return ctx.clients
}

/** A client by name, slug or id, or a clear error naming the near misses. */
export async function resolveClient(ref, ctx) {
  const clients = await loadClients(ctx)
  const text = String(ref || '').trim()
  let hit = findClientByRef(clients, text)
  if (!hit) {
    const low = text.toLowerCase()
    const near = clients.filter(c => c.name.toLowerCase().includes(low) || (c.abbreviation || '').toLowerCase() === low)
    if (near.length === 1) hit = near[0]
    else if (near.length > 1) throw new Error(`"${text}" could be ${near.map(c => c.name).join(', ')}. Which one?`)
  }
  if (!hit) throw new Error(`No client called "${text}" that this person can see. Use find_clients to look.`)
  return hit
}

export const hiddenClientIds = ctx => new Set(ctx.access.can('example_client') ? [] : (ctx.exampleIds || []))

async function retainersFor(clientId, ctx) {
  const rows = await db.get(`client_retainers?select=service_type,monthly_amount&client_id=${eq(clientId)}`, ctx.token)
  return Object.fromEntries(rows.map(r => [r.service_type, Number(r.monthly_amount) || 0]))
}

const label = p => periodLabel(p)

// ─── The reads ───────────────────────────────────────────────

export async function findClients({ search = '' } = {}, ctx) {
  const clients = await loadClients(ctx)
  const low = search.trim().toLowerCase()
  const hits = clients.filter(c => !low || c.name.toLowerCase().includes(low) || (c.abbreviation || '').toLowerCase() === low)
  const retainers = await db.get('client_retainers?select=client_id,service_type,monthly_amount', ctx.token)
  return hits.map(c => ({
    name: c.name,
    stage: c.stage,
    retainers: Object.fromEntries(retainers.filter(r => r.client_id === c.id && Number(r.monthly_amount)).map(r => [r.service_type, Number(r.monthly_amount)])),
    link: `${ctx.base}/clients/${clientSlug(c)}`,
  }))
}

export async function getClient({ client }, ctx) {
  const c = await resolveClient(client, ctx)
  const { access, token } = ctx
  const out = { name: c.name, stage: c.stage, retainers_monthly: await retainersFor(c.id, ctx), links: clientLinks(c, ctx) }
  if (access.can('blueprint')) {
    const bp = (await db.get(`blueprints?select=goal,summary,blueprint_elements(title,service,kind,status,next_up)&client_id=${eq(c.id)}`, token))[0]
    out.blueprint = bp ? {
      goal: bp.goal,
      running: bp.blueprint_elements.filter(e => e.status !== 'grey').map(e => `${e.title} (${e.status === 'green' ? 'on track' : 'ready for a lift'})`),
      next_up: bp.blueprint_elements.filter(e => e.next_up).map(e => e.title),
      later: bp.blueprint_elements.filter(e => e.status === 'grey' && !e.next_up).map(e => e.title),
    } : null
  }
  if (access.can('seo_plan')) {
    const periods = await db.get(`okr_periods?select=id,start_month,start_year,end_month,end_year,goal&client_id=${eq(c.id)}`, token)
    const cur = currentPeriod(periods)
    out.seo_plan = { periods: periods.map(p => ({ id: p.id, label: label(p) })), current: cur ? { id: cur.period.id, label: label(cur.period), when: cur.when, goal: cur.period.goal } : null }
  }
  if (access.planServices.length) {
    const plans = await db.get(`service_plans?select=id,service,start_month,start_year,end_month,end_year,goal&client_id=${eq(c.id)}`, token)
    out.plans = plans.filter(p => access.planServices.includes(p.service)).map(p => ({ id: p.id, service: p.service, label: label(p), goal: p.goal }))
  }
  return out
}

export async function getSeoPlan({ client, period_id }, ctx) {
  const c = await resolveClient(client, ctx)
  const periods = await db.get(`okr_periods?select=*,okr_objectives(id,title,scope,scope_detail,is_actioned,not_actioned_reason,sort_order,okr_key_results(id,task,description,internal_notes,am_hours,seo_hours,sort_order))&client_id=${eq(c.id)}`, ctx.token)
  if (!periods.length) return { client: c.name, periods: [], note: 'No SEO plan periods yet. A new period is started in the app.', link: `${ctx.base}/okr/${clientSlug(c)}` }
  const chosen = period_id ? periods.find(p => p.id === period_id) : currentPeriod(periods).period
  if (!chosen) throw new Error(`That period isn't one of ${c.name}'s. Periods: ${periods.map(p => `${p.id} (${label(p)})`).join(', ')}`)
  const retainers = await retainersFor(c.id, ctx)
  const hours = seoPeriodHours(chosen, retainers.seo || 0)
  const bySort = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  return {
    client: c.name,
    periods: periods.map(p => ({ id: p.id, label: label(p) })),
    period: {
      id: chosen.id,
      label: label(chosen),
      goal: chosen.goal,
      retainer_monthly: hours.retainer,
      hours: { available: hours.available, planned: hours.planned, left: hours.left },
      objectives: [...chosen.okr_objectives].sort(bySort).map(o => ({
        id: o.id, title: o.title, scope: o.scope, scope_detail: o.scope_detail,
        status: o.is_actioned ? 'Working on it' : 'Parked', parked_reason: o.is_actioned ? undefined : o.not_actioned_reason,
        tasks: [...o.okr_key_results].sort(bySort).map(k => ({ id: k.id, task: k.task, description: k.description, internal_notes: k.internal_notes, am_hours: Number(k.am_hours), seo_hours: Number(k.seo_hours) })),
      })),
    },
    link: `${ctx.base}/okr/${clientSlug(c)}?period=${chosen.id}`,
  }
}

export async function getFutureTasks({ client }, ctx) {
  const c = await resolveClient(client, ctx)
  const rows = await db.get(`okr_future_objectives?select=id,category,title,scope,scope_detail,okr_future_key_results(task,am_hours,seo_hours)&client_id=${eq(c.id)}&order=sort_order.asc`, ctx.token)
  return { client: c.name, future_tasks: rows, link: `${ctx.base}/okr/${clientSlug(c)}` }
}

export async function getBlueprint({ client }, ctx) {
  const c = await resolveClient(client, ctx)
  const { token } = ctx
  const bp = (await db.get(`blueprints?select=id,goal,summary,blueprint_elements(id,domain,kind,service,title,what,why,includes,status,next_up,impact,effort,sort_order)&client_id=${eq(c.id)}`, token))[0]
  const link = `${ctx.base}/clients/${clientSlug(c)}/blueprint`
  if (!bp) return { client: c.name, blueprint: null, note: 'No Blueprint yet. It starts the first time someone adds to it in the app.', link }
  const [notes, log] = await Promise.all([
    db.get(`blueprint_notes?select=body,actor_name,created_at&blueprint_id=${eq(bp.id)}&order=created_at.desc&limit=15`, token),
    db.get(`blueprint_log?select=kind,element_title,from_value,to_value,note,actor_name,created_at&blueprint_id=${eq(bp.id)}&order=created_at.desc&limit=20`, token),
  ])
  return {
    client: c.name,
    blueprint: {
      goal: bp.goal, summary: bp.summary,
      items: bp.blueprint_elements.sort((a, b) => a.domain.localeCompare(b.domain) || a.sort_order - b.sort_order),
      team_notes: notes, journey_log: log,
    },
    link,
  }
}

export async function getPlan({ client, service, plan_id }, ctx) {
  const c = await resolveClient(client, ctx)
  if (!ctx.access.planServices.includes(service)) throw new Error(`The ${service} plan isn't switched on for this person.`)
  const plans = await db.get(`service_plans?select=*,service_plan_items(id,kind,title,description,status,detail,sort_order),service_plan_metrics(label,unit,target,actual,lower_is_better,is_primary,note),service_plan_log(kind,body,is_client,created_at)&client_id=${eq(c.id)}&service=${eq(service)}`, ctx.token)
  const link = ctx.base + plannerHref(service, c)
  if (!plans.length) return { client: c.name, service, plans: [], note: 'No plan for this service yet. It starts in the app.', link }
  const chosen = plan_id ? plans.find(p => p.id === plan_id) : currentPeriod(plans).period
  if (!chosen) throw new Error(`That plan isn't one of ${c.name}'s ${service} plans.`)
  const { service_plan_items: items, service_plan_metrics: metrics, service_plan_log: log, settings, ...plan } = chosen
  return {
    client: c.name, service,
    plans: plans.map(p => ({ id: p.id, label: label(p) })),
    plan: { ...plan, label: label(plan), items: items.sort((a, b) => a.sort_order - b.sort_order), targets: metrics, notes: log },
    link,
  }
}

export async function getSitemap({ client, include = [], url_prefix }, ctx) {
  const c = await resolveClient(client, ctx)
  const want = new Set(include)
  const counts = want.has('versions') ? ',sitemap_version_page_metrics(count),sitemap_version_queries(count),sitemap_version_keyword_positions(count)' : ''
  const map = (await db.get(`sitemaps?select=id,domain,review_cadence,is_foundations,sitemap_versions(id,name,type,sort_order,period_start,period_end${counts})&client_id=${eq(c.id)}`, ctx.token))[0]
  const link = `${ctx.base}/sitemap/${clientSlug(c)}`
  if (!map) return { client: c.name, sitemap: null, note: 'No sitemap yet. It starts in the app.', link }
  const pages = []
  const prefix = url_prefix ? `&url=like.${encodeURIComponent(String(url_prefix).replace(/[%*]/g, '') + '*')}` : ''
  for (let from = 0; ; from += 1000) {
    const rows = await db.get(`sitemap_pages?select=id,name,url,status,is_priority,sitemap_keywords(id,keyword,volume,is_primary,sort_order)&sitemap_id=${eq(map.id)}${prefix}&order=url.asc&offset=${from}&limit=1000`, ctx.token)
    pages.push(...rows)
    if (rows.length < 1000) break
  }
  const n = v => v?.[0]?.count ?? 0
  // Each review's own priority keyword list (what Results reports on)
  const reviewIds = map.sitemap_versions.filter(v => v.type === 'review').map(v => v.id)
  const flagged = reviewIds.length ? await db.get(`sitemap_version_keyword_positions?select=version_id,keyword_id&version_id=in.(${reviewIds.map(encodeURIComponent).join(',')})&is_priority=is.true&limit=10000`, ctx.token) : []
  const versions = [...map.sitemap_versions].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map(v => ({
    id: v.id, name: v.name, type: v.type, period_start: v.period_start, period_end: v.period_end,
    ...(v.type === 'review' ? { priority_keyword_ids: flagged.filter(f => f.version_id === v.id).map(f => f.keyword_id) } : {}),
    ...(want.has('versions') ? { rows: { page_metrics: n(v.sitemap_version_page_metrics), queries: n(v.sitemap_version_queries), keyword_positions: n(v.sitemap_version_keyword_positions) } } : {}),
  }))
  return {
    client: c.name,
    sitemap: {
      sitemap_id: map.id, domain: map.domain, review_cadence: map.review_cadence, seo_foundations: map.is_foundations,
      versions,
      page_count: pages.length,
      pages: pages.map(p => {
        const kws = [...p.sitemap_keywords].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        return {
          id: p.id, name: p.name, url: p.url, status: p.status, priority: p.is_priority || undefined,
          primary_keyword: kws.find(k => k.is_primary)?.keyword,
          ...(want.has('keywords') ? { keywords: kws.map(k => ({ id: k.id, keyword: k.keyword, volume: k.volume, is_primary: k.is_primary })) } : { keyword_count: kws.length }),
        }
      }),
    },
    note: 'For Search Console numbers per page or query, use query on sitemap_version_page_metrics or sitemap_version_queries with a version id. Each review lists its priority_keyword_ids (the keywords Results reports that period\'s ranking on; change them with set_review_priority_keywords). Pass include ["keywords"] for keyword ids, ["versions"] for row counts per review, and url_prefix to look at one section of a big sitemap.',
    link,
  }
}

export async function getProcess({ key }, ctx) {
  const page = await readProcess(key, ctx)
  return { ...page, link: ctx.base + page.link }
}

export async function query(input, ctx) {
  return runQuery(input, { token: ctx.token, access: ctx.access, hiddenClients: hiddenClientIds(ctx) })
}

// Pip's own brain: answers questions about the platform with no AI model.
//
// A question is matched to what it's about (a client, a service, a page)
// and what's being asked (retainers, who's on a service, hours over or left,
// the goal right now, results, the Blueprint, a process), then answered from
// the real data with links. Anything it can't place becomes a search across
// clients, pages and process sections. When an Anthropic key is added on
// Vercel, api/assistant/chat.js takes over free-form questions and this is
// the fallback.
//
// Reads go through a data layer (makeData) built on the person's own
// Supabase session, and every answer checks their Team access switches
// (`can`), so nobody hears about a tool they can't open. No React in here:
// scripts/assistant.test.mjs runs it in Node with made-up data.

import { HOURLY_RATE, DEFAULT_ADHOC_PERCENT, DEFAULT_ACCOUNT_MANAGEMENT_PERCENT, roundToHalf, calculatePeriodMonths, getPeriodLabel } from '../constants.js'
import { clientSlug, slugify } from '../clientRoutes.js'
import { plannerHref } from '../servicePlanner.js'
import { PROCESS_PAGES, mergeProcessPage } from '../processLibrary.js'
import { parseHelpDoc, searchHelp, helpPage, helpText } from './helpDocs.js'

// ─── Words ───────────────────────────────────────────────────

export const norm = s => ` ${String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9$]+/g, ' ').trim()} `
const has = (q, re) => re.test(q)
const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'is', 'are', 'what', 'whats', 'who', 'how', 'do', 'we', 'i', 'me', 'my', 'our', 'it', 'this', 'that', 'with', 'about', 'can', 'you', 'show', 'tell', 'take', 'go', 'open', 'please', 'pip', 'at', 'be', 'does', 'did', 'have', 'has', 'any', 'there', 'their', 'they', 'from', 'up', 'get', 'give', 'which', 'client', 'clients', 'page'])
const words = q => norm(q).trim().split(' ').filter(w => w.length > 1 && !STOP.has(w))

const money = n => `$${Math.round(Number(n) || 0).toLocaleString('en-AU')}`
const hrs = n => `${roundToHalf(Number(n) || 0)}h`
const pct = n => `${n > 0 ? '+' : ''}${Math.round(n)}%`
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// ─── Services ────────────────────────────────────────────────

// key: retainer type (client_retainers.service_type), planner service id,
// Blueprint service keys, the words people use for it, process page key
export const SERVICE_WORDS = [
  { key: 'seo', label: 'SEO', retainer: 'seo', planner: null, blueprint: ['seo', 'ai_seo'], process: 'seo', re: /\b(seo|search engine|organic search|ai search|geo)\b/ },
  { key: 'google_ads', label: 'Google Ads', retainer: 'google_ads', planner: 'google_ads', blueprint: ['google_ads'], process: 'google_ads', re: /\b(google ads?|adwords|ppc|sem|search ads|pmax|performance max)\b/ },
  { key: 'paid_social', label: 'Paid social', retainer: 'social_media', planner: 'paid_social', blueprint: ['paid_social', 'linkedin_ads'], process: 'paid_social', re: /\b(paid social|meta ads?|facebook ads?|instagram ads?|linkedin ads?|social ads?)\b/ },
  { key: 'organic_social', label: 'Organic social', retainer: 'social_media', planner: 'organic_social', blueprint: ['organic_social'], process: 'organic_social', re: /\b(organic social|social media|social posts?|socials|social)\b/ },
  { key: 'email', label: 'Email', retainer: 'email', planner: 'email', blueprint: ['email'], process: 'email', re: /\b(email|emails|edm|edms|newsletters?|klaviyo|mailchimp)\b/ },
  { key: 'branding', label: 'Branding', retainer: 'branding', planner: null, blueprint: ['brand', 'design', 'photo_video'], process: null, re: /\b(brand|branding|design|logo)\b/ },
  { key: 'web', label: 'Web', retainer: 'web', planner: null, blueprint: ['web'], process: null, re: /\b(web|website|wordpress|shopify|hosting)\b/ },
]

/** The service a question is about, or null. Paid social wins over organic when both match ("paid social"). */
export function findService(question) {
  const q = norm(question)
  return SERVICE_WORDS.find(s => s.re.test(q)) || null
}

const PLAN_FEATURE = { google_ads: 'plan_google_ads', paid_social: 'plan_paid_social', organic_social: 'plan_organic_social', email: 'plan_email' }

// ─── Clients ─────────────────────────────────────────────────

const PATH_CLIENT = /^\/(?:clients|okr|sitemap|social|email|paid-media|blueprint)\/([^/?#]+)/

/** The client a path is about (/okr/amped-digital), from the list. */
export function clientFromPath(path, clients) {
  const m = PATH_CLIENT.exec(path || '')
  if (!m || m[1] === 'templates' || m[1] === 'library') return null
  const ref = decodeURIComponent(m[1]).toLowerCase()
  return clients.find(c => clientSlug(c) === ref) || clients.find(c => c.id === ref) || null
}

/**
 * The client a question names: the whole name, its slug words, the
 * abbreviation as a word, or a distinctive word of the name. "This client"
 * or no name at all falls back to the client on screen.
 */
export function findClient(question, clients, path = '') {
  const q = norm(question)
  let best = null
  for (const c of clients) {
    const name = norm(c.name).trim()
    if (!name) continue
    let score = 0
    if (q.includes(` ${name} `)) score = 100 + name.length
    else {
      const parts = name.split(' ').filter(w => w.length > 2 && !STOP.has(w) && !['pty', 'ltd', 'group', 'co', 'the', 'and', 'company', 'australia', 'perth', 'wa'].includes(w))
      const hits = parts.filter(w => q.includes(` ${w} `) || (w.length > 4 && q.includes(` ${w}s `)))
      if (parts.length && hits.length === parts.length) score = 60 + hits.join('').length
      else if (hits.length) score = 20 + hits.join('').length
      const abbr = String(c.abbreviation || '').toLowerCase()
      if (abbr.length >= 2 && q.includes(` ${abbr} `)) score = Math.max(score, 50)
    }
    if (score && (!best || score > best.score)) best = { client: c, score }
  }
  if (best) return best.client
  return clientFromPath(path, clients)
}

// ─── Pages ───────────────────────────────────────────────────

/** The app's own pages that aren't a client's, with the words that find them. */
export const APP_PAGES = [
  { label: 'Clients', path: '/clients', re: /\b(clients list|all clients|client list|home)\b/ },
  { label: 'Retainers and processes', path: '/processes', feature: 'processes', re: /\b(processes|retainers and processes)\b/ },
  { label: 'Objective templates', path: '/okr/templates', feature: 'objective_templates', re: /\b(objective templates?|okr templates?)\b/ },
  { label: 'Blueprint library', path: '/blueprint/library', feature: 'blueprint_library', re: /\b(blueprint library|library)\b/ },
  { label: 'Sitemap home', path: '/sitemap', feature: 'sitemap', re: /\b(sitemap home|all sitemaps)\b/ },
  { label: 'Settings', path: '/settings', feature: 'settings', re: /\b(settings|lists and wording)\b/ },
  { label: 'Team access', path: '/admin/access', admin: true, re: /\b(team access|permissions|who can see|switch (it|this) on)\b/ },
]

/** Which of a client's pages a question points at: { id, label, path } or null. */
export function clientPage(question, client, can, service) {
  const q = norm(question)
  const pages = [
    { id: 'blueprint', feature: 'blueprint', label: 'Blueprint', path: `/clients/${clientSlug(client)}/blueprint`, re: /\b(blueprint|strategy|board|next up|next moves?)\b/ },
    { id: 'journey', feature: 'customer_journey', label: 'Customer journey', path: `/clients/${clientSlug(client)}/journey`, re: /\b(customer journey|messag(e|es|ing)|audiences?)\b/ },
    { id: 'results', feature: 'results', label: 'Results', path: `/clients/${clientSlug(client)}/results`, re: /\b(results|performance|how .* going|reporting)\b/ },
    { id: 'sitemap', feature: 'sitemap', label: 'Sitemap', path: `/sitemap/${clientSlug(client)}`, re: /\b(sitemap|pages|keywords?|rankings?|search console|copywriting|templates?|url)\b/ },
    { id: 'okr', feature: 'seo_plan', label: 'SEO plan', path: `/okr/${clientSlug(client)}`, re: /\b(seo plan|okrs?|objectives?|tasks?|future tasks)\b/ },
    { id: 'overview', feature: null, label: 'Overview', path: `/clients/${clientSlug(client)}`, re: /\b(overview|summary|big picture|timeline|notes|checklists?|onboarding)\b/ },
  ]
  const hit = pages.find(p => p.re.test(q) && (!p.feature || can(p.feature)))
  if (hit) return hit
  if (service?.planner && can(PLAN_FEATURE[service.planner])) {
    return { id: service.planner, label: `${service.label} plan`, path: plannerHref(service.planner, client) }
  }
  if (service?.key === 'seo' && can('seo_plan') && /\bplan\b/.test(q)) return pages.find(p => p.id === 'okr')
  return null
}

const clientLink = (c, path = `/clients/${clientSlug(c)}`) => `[${c.name}](${path})`

// ─── Periods and hours ───────────────────────────────────────

const mIndex = (y, m) => y * 12 + (m - 1)

/** The period running now, else the next, else the last (like the client Overview). */
export function currentPeriod(periods, now = new Date()) {
  const list = (periods || []).filter(p => p.start_month && p.start_year && p.end_month && p.end_year)
  if (!list.length) return null
  const today = mIndex(now.getFullYear(), now.getMonth() + 1)
  const start = p => mIndex(p.start_year, p.start_month)
  const end = p => mIndex(p.end_year, p.end_month)
  const running = list.filter(p => start(p) <= today && end(p) >= today).sort((a, b) => start(b) - start(a))[0]
  if (running) return { period: running, when: 'now', month: today - start(running) + 1, months: end(running) - start(running) + 1 }
  const next = list.filter(p => start(p) > today).sort((a, b) => start(a) - start(b))[0]
  if (next) return { period: next, when: 'next', month: 0, months: end(next) - start(next) + 1 }
  const last = [...list].sort((a, b) => end(b) - end(a))[0]
  return { period: last, when: 'last', month: end(last) - start(last) + 1, months: end(last) - start(last) + 1 }
}

export const periodLabel = p => getPeriodLabel(p.start_month, p.start_year, p.end_month, p.end_year)

/**
 * An SEO plan period's hours, the same maths as the SEO plan's summary line
 * (features/okr/OkrPlanner.jsx calc): retainer × months, less offsite, at
 * $180, less ad hoc, less account management, against the tasks planned.
 */
export function seoPeriodHours(period, clientSeoRetainer = 0) {
  const retainer = Number(period.seo_retainer ?? clientSeoRetainer) || 0
  const months = calculatePeriodMonths(period.start_month, period.start_year, period.end_month, period.end_year)
  const gross = retainer * months
  const net = gross - gross * ((Number(period.offsite_allowance_percent) || 0) / 100)
  const base = roundToHalf(net / HOURLY_RATE)
  const adHoc = roundToHalf(base * ((period.adhoc_percent ?? DEFAULT_ADHOC_PERCENT) / 100))
  const pool = roundToHalf(base - adHoc)
  const am = roundToHalf(base * ((period.account_management_percent ?? DEFAULT_ACCOUNT_MANAGEMENT_PERCENT) / 100))
  const available = roundToHalf(pool - am)
  let planned = 0
  for (const o of period.okr_objectives || []) for (const k of o.okr_key_results || []) planned += (Number(k.am_hours) || 0) + (Number(k.seo_hours) || 0)
  planned = roundToHalf(planned)
  return { retainer, months, available, planned, left: roundToHalf(available - planned) }
}

// ─── Data ────────────────────────────────────────────────────

/**
 * The reads the scripts need, through a Supabase client (the person's own
 * session, so row rules apply). Cached for a minute so a conversation
 * doesn't keep fetching the same lists.
 */
export function makeData(db, { can = () => true, loadDocs = null } = {}) {
  const cache = new Map()
  const once = (key, fn) => {
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < 60000) return hit.value
    const value = fn().catch(err => { cache.delete(key); throw err })
    cache.set(key, { at: Date.now(), value })
    return value
  }
  const rows = async q => {
    const { data, error } = await q
    if (error) throw new Error(error.message)
    return data || []
  }
  return {
    clients: () => once('clients', async () => (await rows(db.from('clients').select('id,name,abbreviation,stage,is_active,is_example,monthly_retainer').order('name')))
      .filter(c => !c.is_example || can('example_client'))),
    retainers: () => once('retainers', () => rows(db.from('client_retainers').select('client_id,service_type,monthly_amount'))),
    okrPeriods: () => once('okr', () => rows(db.from('okr_periods').select('id,client_id,start_month,start_year,end_month,end_year,goal,seo_retainer,offsite_allowance_percent,adhoc_percent,account_management_percent,okr_objectives(id,title,is_actioned,not_actioned_reason,sort_order,okr_key_results(task,am_hours,seo_hours))'))),
    servicePlans: () => once('plans', () => rows(db.from('service_plans').select('id,client_id,service,start_month,start_year,end_month,end_year,goal,strategy,result,retainer,media_spend,tier'))),
    blueprint: clientId => once(`bp:${clientId}`, async () => (await rows(db.from('blueprints').select('id,goal,summary,blueprint_elements(title,service,status,next_up,why,impact)').eq('client_id', clientId)))[0] || null),
    blueprintServices: () => once('bpservices', () => rows(db.from('blueprints').select('client_id,blueprint_elements(service,status)'))),
    reviews: clientId => once(`rv:${clientId}`, async () => {
      const maps = await rows(db.from('sitemaps').select('id,sitemap_versions(id,name,type,period_start,period_end,sitemap_version_page_metrics(clicks,impressions,position))').eq('client_id', clientId))
      return maps[0] || null
    }),
    // The help docs (docs/pip), through the signed-in API; none offline
    helpDocs: () => once('help', async () => {
      if (!loadDocs) return []
      try { return (await loadDocs()).map(d => parseHelpDoc(d.key, d.text)) } catch { return [] }
    }),
    processPages: () => once('process', async () => {
      let saved = []
      try { saved = await rows(db.from('process_pages').select('*')) } catch { /* shipped pages stand */ }
      const byKey = Object.fromEntries(saved.map(r => [r.key, r]))
      return PROCESS_PAGES.map(p => mergeProcessPage(p, byKey[p.key]))
    }),
  }
}

// ─── Answers ─────────────────────────────────────────────────

const NAV = /\b(go to|goto|take me|open|bring up|jump to|navigate|show me|where is|wheres|link to|load)\b/

function retainerMap(retainers, clientId) {
  const out = {}
  for (const r of retainers) if (r.client_id === clientId && Number(r.monthly_amount) > 0) out[r.service_type] = Number(r.monthly_amount)
  return out
}

const RETAINER_LABELS = { seo: 'SEO', google_ads: 'Google Ads', social_media: 'Social media', email: 'Email', branding: 'Branding', web: 'Web', programmatic: 'Programmatic' }

async function answerRetainer({ client, service, data }) {
  const [clients, retainers] = await Promise.all([data.clients(), data.retainers()])
  if (client) {
    const map = retainerMap(retainers, client.id)
    const total = Object.values(map).reduce((a, b) => a + b, 0) || Number(client.monthly_retainer) || 0
    if (service?.retainer) {
      const amount = map[service.retainer] || 0
      if (!amount) return { text: `${clientLink(client)} doesn't have a ${service.label} retainer on file.${total ? ` Their total is ${money(total)} a month.` : ''}` }
      return { text: `${clientLink(client)}'s ${RETAINER_LABELS[service.retainer] || service.label} retainer is **${money(amount)} a month**, about ${hrs(amount / HOURLY_RATE)} at $${HOURLY_RATE}/hr.` }
    }
    if (!total) return { text: `There's no retainer on file for ${clientLink(client)} yet. You can add one from Edit client on their [Overview](/clients/${clientSlug(client)}).` }
    const lines = Object.entries(map).map(([k, v]) => `- ${RETAINER_LABELS[k] || k}: ${money(v)} (${hrs(v / HOURLY_RATE)})`)
    return { text: `${clientLink(client)} is on **${money(total)} a month**, about ${hrs(total / HOURLY_RATE)} at $${HOURLY_RATE}/hr.${lines.length ? `\n${lines.join('\n')}` : ''}` }
  }
  const active = clients.filter(c => (c.stage || (c.is_active ? 'active' : 'past')) === 'active')
  if (service?.retainer) {
    const list = active.map(c => ({ c, amount: retainerMap(retainers, c.id)[service.retainer] || 0 })).filter(x => x.amount).sort((a, b) => b.amount - a.amount)
    if (!list.length) return { text: `No active client has a ${service.label} retainer on file.` }
    const sum = list.reduce((a, x) => a + x.amount, 0)
    return { text: `${plural(list.length, 'client')} on a ${RETAINER_LABELS[service.retainer] || service.label} retainer, **${money(sum)} a month** all up:\n${list.slice(0, 12).map(x => `- ${clientLink(x.c)}: ${money(x.amount)}`).join('\n')}${list.length > 12 ? `\n- and ${list.length - 12} more` : ''}` }
  }
  const totals = active.map(c => {
    const map = retainerMap(retainers, c.id)
    return { c, total: Object.values(map).reduce((a, b) => a + b, 0) || Number(c.monthly_retainer) || 0 }
  }).filter(x => x.total).sort((a, b) => b.total - a.total)
  const sum = totals.reduce((a, x) => a + x.total, 0)
  return { text: `Across ${plural(totals.length, 'active client')} that's **${money(sum)} a month** in retainers (about ${hrs(sum / HOURLY_RATE)}). The biggest:\n${totals.slice(0, 5).map(x => `- ${clientLink(x.c)}: ${money(x.total)}`).join('\n')}` }
}

async function answerWhoIsOn({ service, data, can }) {
  const [clients, retainers] = await Promise.all([data.clients(), data.retainers()])
  const reasons = new Map()
  const add = (id, why) => { if (!reasons.has(id)) reasons.set(id, new Set()); reasons.get(id).add(why) }
  for (const r of retainers) if (r.service_type === service.retainer && Number(r.monthly_amount) > 0) add(r.client_id, `${money(r.monthly_amount)} retainer`)
  if (service.planner && can(PLAN_FEATURE[service.planner])) {
    for (const p of await data.servicePlans()) if (p.service === service.planner) add(p.client_id, 'has a plan')
  }
  if (can('blueprint')) {
    for (const b of await data.blueprintServices()) {
      if ((b.blueprint_elements || []).some(e => service.blueprint.includes(e.service) && ['green', 'amber'].includes(e.status))) add(b.client_id, 'running on the Blueprint')
    }
  }
  const list = clients.filter(c => reasons.has(c.id) && (c.stage || 'active') !== 'past')
  if (!list.length) return { text: `I can't see anyone on ${service.label} right now (no retainer, plan or running Blueprint item).` }
  const page = c => (service.planner && can(PLAN_FEATURE[service.planner]) ? plannerHref(service.planner, c) : service.key === 'seo' && can('seo_plan') ? `/okr/${clientSlug(c)}` : `/clients/${clientSlug(c)}`)
  return { text: `${plural(list.length, 'client')} on ${service.label}:\n${list.map(c => `- ${clientLink(c, page(c))}${c.stage === 'prospect' ? ' (prospect)' : ''}: ${[...reasons.get(c.id)].join(', ')}`).join('\n')}` }
}

async function answerHours({ client, data, now, wantsOver }) {
  const [clients, retainers, periods] = await Promise.all([data.clients(), data.retainers(), data.okrPeriods()])
  const forClient = c => {
    const cur = currentPeriod(periods.filter(p => p.client_id === c.id), now)
    if (!cur) return null
    const seo = retainerMap(retainers, c.id).seo || 0
    return { c, cur, h: seoPeriodHours(cur.period, seo) }
  }
  if (client) {
    const x = forClient(client)
    if (!x) return { text: `${clientLink(client)} has no SEO plan periods yet.`, link: `/okr/${clientSlug(client)}` }
    const link = `/okr/${clientSlug(client)}?period=${x.cur.period.id}`
    const state = x.h.left < 0 ? `**${hrs(-x.h.left)} over** the hours available` : x.h.left === 0 ? 'planned to the hour' : `**${hrs(x.h.left)} left** to plan`
    return { text: `${clientLink(client, link)}, ${periodLabel(x.cur.period)}: ${hrs(x.h.planned)} planned of ${hrs(x.h.available)} available, so ${state}.${x.h.retainer ? ` That's on ${money(x.h.retainer)} a month for ${plural(x.h.months, 'month')}.` : ' There\'s no SEO retainer on it, so no hours are available.'}`, link }
  }
  const all = clients.filter(c => (c.stage || 'active') === 'active').map(forClient).filter(x => x && x.cur.when === 'now')
  const over = all.filter(x => x.h.left < 0).sort((a, b) => a.h.left - b.h.left)
  const under = all.filter(x => x.h.left > 0 && x.h.available > 0).sort((a, b) => b.h.left - a.h.left)
  const line = x => `- ${clientLink(x.c, `/okr/${clientSlug(x.c)}?period=${x.cur.period.id}`)}: ${hrs(x.h.planned)} of ${hrs(x.h.available)} (${x.h.left < 0 ? `${hrs(-x.h.left)} over` : `${hrs(x.h.left)} left`})`
  if (!all.length) return { text: 'No client has an SEO plan period running this month.' }
  const parts = []
  parts.push(over.length ? `**Over the hours** in the SEO plan running now:\n${over.map(line).join('\n')}` : 'Nobody is over their SEO hours in the period running now. Nice.')
  if (!wantsOver || !over.length) {
    if (under.length) parts.push(`**Still to plan:**\n${under.slice(0, 8).map(line).join('\n')}`)
  }
  return { text: parts.join('\n\n') }
}

async function answerNow({ client, service, data, can, now }) {
  if (service?.planner && can(PLAN_FEATURE[service.planner])) {
    const plans = (await data.servicePlans()).filter(p => p.client_id === client.id && p.service === service.planner)
    const cur = currentPeriod(plans, now)
    const link = plannerHref(service.planner, client)
    if (!cur) return { text: `${clientLink(client)} has no ${service.label} plan yet. [Start one](${link}).`, link }
    const p = cur.period
    const bits = [`${clientLink(client, link)}'s ${service.label} plan, ${periodLabel(p)}${cur.when === 'now' ? ` (month ${cur.month} of ${cur.months})` : cur.when === 'next' ? ' (starts soon)' : ' (the last one)'}:`]
    if (p.goal) bits.push(`**Goal:** ${p.goal}`)
    if (p.strategy) bits.push(`**Strategy:** ${p.strategy.slice(0, 280)}${p.strategy.length > 280 ? '…' : ''}`)
    const nums = [p.retainer ? `${money(p.retainer)} a month retainer` : '', p.media_spend ? `${money(p.media_spend)} media budget` : ''].filter(Boolean)
    if (nums.length) bits.push(nums.join(', '))
    return { text: bits.join('\n'), link }
  }
  if (!can('seo_plan')) return null
  const periods = (await data.okrPeriods()).filter(p => p.client_id === client.id)
  const cur = currentPeriod(periods, now)
  if (!cur) return { text: `${clientLink(client)} has no SEO plan periods yet.`, link: `/okr/${clientSlug(client)}` }
  const p = cur.period
  const link = `/okr/${clientSlug(client)}?period=${p.id}`
  const objs = [...(p.okr_objectives || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const working = objs.filter(o => o.is_actioned !== false)
  const parked = objs.filter(o => o.is_actioned === false)
  const lines = [`${clientLink(client, link)}'s SEO plan, ${periodLabel(p)}${cur.when === 'now' ? ` (month ${cur.month} of ${cur.months})` : cur.when === 'next' ? ' (starts soon)' : ' (the last one)'}:`]
  if (p.goal) lines.push(`**Goal:** ${p.goal}`)
  if (working.length) lines.push(`**Working on:**\n${working.map(o => `- ${o.title} (${plural((o.okr_key_results || []).length, 'task')})`).join('\n')}`)
  if (parked.length) lines.push(`**Parked:** ${parked.map(o => o.title).join(', ')}`)
  if (!objs.length) lines.push('No objectives planned yet.')
  return { text: lines.join('\n'), link }
}

async function answerResults({ client, data, can }) {
  if (!can('sitemap')) return null
  const map = await data.reviews(client.id)
  const versions = (map?.sitemap_versions || []).filter(v => v.type !== 'planning' && (v.sitemap_version_page_metrics || []).length)
    .sort((a, b) => String(b.period_end || b.period_start || '').localeCompare(String(a.period_end || a.period_start || '')))
  const link = `/sitemap/${clientSlug(client)}`
  const resultsLink = can('results') ? ` Every service's numbers are on [Results](/clients/${clientSlug(client)}/results).` : ''
  if (!versions.length) return { text: `${clientLink(client)} has no Search Console reviews loaded in their [Sitemap](${link}) yet.${resultsLink}`, link }
  const sum = v => {
    const rows = v.sitemap_version_page_metrics || []
    const clicks = rows.reduce((a, r) => a + (Number(r.clicks) || 0), 0)
    const impressions = rows.reduce((a, r) => a + (Number(r.impressions) || 0), 0)
    const ranked = rows.filter(r => Number(r.position) > 0)
    const position = ranked.length ? ranked.reduce((a, r) => a + Number(r.position), 0) / ranked.length : null
    return { clicks, impressions, position }
  }
  const [a, b] = versions
  const now = sum(a)
  const lines = [`${clientLink(client, link)}, latest review **${a.name}**:`, `- ${now.clicks.toLocaleString('en-AU')} clicks from Google`, `- ${now.impressions.toLocaleString('en-AU')} times seen on Google`]
  if (now.position) lines.push(`- average ranking ${now.position.toFixed(1)}`)
  if (b) {
    const was = sum(b)
    const ch = (x, y) => (y ? pct(((x - y) / y) * 100) : 'new')
    lines.push(`Against ${b.name}: clicks ${ch(now.clicks, was.clicks)}, impressions ${ch(now.impressions, was.impressions)}${now.position && was.position ? `, ranking ${now.position < was.position ? 'up' : now.position > was.position ? 'down' : 'flat'} (${was.position.toFixed(1)} to ${now.position.toFixed(1)})` : ''}.`)
  }
  return { text: lines.join('\n') + resultsLink, link }
}

async function answerBlueprint({ client, data, can }) {
  if (!can('blueprint')) return null
  const link = `/clients/${clientSlug(client)}/blueprint`
  const bp = await data.blueprint(client.id)
  if (!bp) return { text: `${clientLink(client)} doesn't have a [Blueprint](${link}) yet.`, link }
  const els = bp.blueprint_elements || []
  const running = els.filter(e => ['green', 'amber'].includes(e.status))
  const next = els.filter(e => e.next_up)
  const lines = [`${clientLink(client, link)}'s Blueprint:`]
  if (bp.goal) lines.push(`**Goal:** ${bp.goal}`)
  if (bp.summary) lines.push(bp.summary.slice(0, 300) + (bp.summary.length > 300 ? '…' : ''))
  if (running.length) lines.push(`**Running:** ${running.map(e => e.title).join(', ')}`)
  if (next.length) lines.push(`**Next up:**\n${next.map(e => `- ${e.title}${e.why ? `: ${e.why.slice(0, 120)}` : ''}`).join('\n')}`)
  return { text: lines.join('\n'), link }
}

// Pipe tables become one line per row ("Retainer: Tier 1 from $2,000, Tier 2 …")
function tablesToText(text) {
  const out = []
  let head = null
  for (const line of String(text || '').split('\n')) {
    if (!/^\s*\|/.test(line)) { head = null; out.push(line); continue }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
    if (cells.every(c => /^:?-{2,}:?$/.test(c) || !c)) continue
    if (!head) { head = cells; continue }
    const [label, ...rest] = cells
    out.push(`- ${label}: ${rest.map((c, i) => (head[i + 1] ? `${head[i + 1]} ${c}` : c)).join(', ')}`)
  }
  return out.join('\n')
}

const stripMd = s => tablesToText(s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^\[split\].*$/gm, '').replace(/\n{2,}/g, '\n').trim()

// Cut long text at a line or sentence end near max, never mid-word
function cutAt(text, max) {
  if (text.length <= max) return text
  const slice = text.slice(0, max)
  const end = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf('. '))
  return `${slice.slice(0, end > max * 0.5 ? end + 1 : slice.lastIndexOf(' ')).trim()}…`
}

async function answerProcess({ question, service, data }) {
  const pages = await data.processPages()
  const q = norm(question)
  // "check-in email" is a kind of email, not the Email service
  if (service?.key === 'email' && /\b(check ?in|reporting|report|welcome|onboarding|offboarding|template|quarterly|monthly) emails?\b/.test(q) && !/\b(edm|edms|newsletter|klaviyo|mailchimp)\b/.test(q)) service = null
  const asked = words(question)
  const page = (service?.process && pages.find(p => p.key === service.process)) || null
  const pool = page ? [page, ...pages.filter(p => p.key === 'general')] : pages
  let best = null
  for (const p of pool) {
    for (const s of p.sections || []) {
      const hay = norm(`${s.title} ${s.title} ${s.subject || ''} ${s.body}`)
      const title = norm(s.title)
      let score = 0
      for (const w of asked) {
        if (title.includes(` ${w}`)) score += 4
        else if (hay.includes(` ${w}`)) score += 1
      }
      if (/\b(onboard|new client|starting)\b/.test(q) && /onboard/.test(title)) score += 6
      if (/\b(offboard|leaving|cancel)\b/.test(q) && /off ?board/.test(title)) score += 6
      if (/\bemail\b/.test(q) && s.email) score += 2
      if (p === page) score += 1
      if (score > 0 && (!best || score > best.score)) best = { page: p, section: s, score }
    }
  }
  const target = best?.page || page || pages.find(p => p.key === 'general')
  const link = `/processes/${target.key}`
  if (!best || best.score < 3) {
    return { score: best?.score || 0, text: `That'll be on the [${target.title}](${link}) process page. It covers: ${(target.sections || []).map(s => s.title).slice(0, 10).join(', ')}.`, link }
  }
  const body = stripMd(best.section.body)
  return {
    score: best.score,
    text: `From [${best.page.title}](${link}), **${best.section.title}**${best.section.email ? ' (a client email you can copy from the page)' : ''}:\n${cutAt(body, 600)}\n\n[${body.length > 600 ? 'Read the rest on the process page' : 'Take me to the process'}](${link})`,
    link,
  }
}

async function answerClientCounts({ data }) {
  const clients = await data.clients()
  const by = { active: [], prospect: [], past: [] }
  for (const c of clients) (by[c.stage || (c.is_active ? 'active' : 'past')] || by.active).push(c)
  return { text: `${plural(by.active.length, 'active client')}, ${plural(by.prospect.length, 'prospect')} and ${plural(by.past.length, 'past client')}. They're all on the [Clients](/clients) page.${by.prospect.length ? `\nProspects: ${by.prospect.map(c => clientLink(c)).join(', ')}` : ''}`, link: '/clients' }
}

/** The clients, pages and process sections closest to the words asked, as Markdown links, best first. */
async function nearby({ question, data, can, isAdmin }) {
  const asked = words(question)
  if (!asked.length) return []
  const hits = []
  const score = text => {
    const hay = norm(text)
    return asked.reduce((a, w) => a + (hay.includes(` ${w} `) ? 3 : w.length > 3 && hay.includes(` ${w.slice(0, Math.max(4, w.length - 2))}`) ? 1 : 0), 0)
  }
  for (const c of await data.clients()) {
    const s = score(c.name)
    if (s) hits.push({ s: s + 1, md: clientLink(c) })
  }
  for (const p of APP_PAGES) {
    if ((p.feature && !can(p.feature)) || (p.admin && !isAdmin)) continue
    const s = score(p.label)
    if (s) hits.push({ s, md: `[${p.label}](${p.path})` })
  }
  if (can('processes')) {
    for (const p of await data.processPages()) {
      for (const sec of p.sections || []) {
        const s = score(`${sec.title} ${sec.title}`) + Math.min(2, score(sec.body))
        if (s >= 3) hits.push({ s, md: `[${sec.title}](/processes/${p.key}) on ${p.title}` })
      }
    }
  }
  return hits.sort((a, b) => b.s - a.s).map(h => h.md)
}

// ─── Help docs ───────────────────────────────────────────────

// Questions about using the app rather than about a client's numbers
const HOW_TO = /\b(can i|can we|can you|could i|how do|how can|how to|how does|how would|where do|where can|where is|wheres|is there|is it possible|what is|whats|what are|what does|why cant|why can i not|why is|do i|should i|claude|connector)\b/

/** A section as a short answer, with its page when there is one. */
function helpAnswer(hit, client) {
  const page = helpPage(hit.section, client ? clientSlug(client) : null)
  const body = cutAt(helpText(hit.section).replace(/\n{2,}/g, '\n'), 650)
  const where = page ? `\n\n[${client && hit.section.page.includes(':client') ? `Open ${client.name}'s ${hit.doc.title}` : `Open ${hit.doc.title}`}](${page})` : ''
  return { text: `**${hit.section.title}**\n${body}${where}`, link: page }
}

/** A section as a suggestion line: a link when it has a page, else its title to ask about. */
function helpSuggestion(hit, client) {
  const page = helpPage(hit.section, client ? clientSlug(client) : null)
  return page ? `[${hit.section.title}](${page})` : `${hit.section.title} (ask me that)`
}

/**
 * Not sure: say so, don't guess, and offer what looks close (help docs
 * first, then clients, pages and process sections).
 */
async function unsure({ question, data, can, isAdmin, client, helpHits }) {
  const lines = [
    ...helpHits.slice(0, 3).map(h => helpSuggestion(h, client)),
    ...(await nearby({ question, data, can, isAdmin })),
  ]
  const seen = new Set()
  const list = lines.filter(l => (seen.has(l) ? false : seen.add(l))).slice(0, 5)
  if (list.length) return { text: `I'm not sure about that one, so I won't guess. These might be what you're after:\n${list.map(l => `- ${l}`).join('\n')}` }
  return { text: `I'm not sure about that one, and I'd rather not guess. Try asking it another way, or ask Jack.\n\n${help(can).text}` }
}

export const SUGGESTIONS = [
  'How do we onboard a new client?',
  'What are the SEO retainer tiers?',
  'What goes in the quarter check-in email?',
  'What are our retainers worth a month?',
  'Who are we running Google Ads for?',
  "What's the retainer for …?",
]

function help(can) {
  const lines = [
    "I can dig through the platform for you. Try things like:",
  ]
  if (can('processes')) lines.push('- "How do we onboard a new client?" or "What are the Google Ads tiers?"', '- "What goes in the quarterly reporting email?"')
  lines.push('- "What\'s [client]\'s retainer?" or "What are our retainers worth?"', '- "Who\'s on Google Ads?" (or SEO, paid social, email…)')
  if (can('seo_plan')) lines.push('- "What are we working on for [client]?"')
  if (can('sitemap')) lines.push('- "How is [client] going?" for their latest Search Console review')
  if (can('blueprint')) lines.push('- "What\'s next for [client]?" for their Blueprint')
  lines.push('- "Take me to [client] sitemap" and I\'ll jump you there')
  return { text: lines.join('\n') }
}

/**
 * Answer one question. ctx: { data (makeData), can, isAdmin, path, now }.
 * Returns { text (Markdown with app links), navigate: { path, label } | null }.
 *
 * Pip answers only when he's sure what's being asked. Anything else gets
 * "I'm not sure" and a few links that look close, never a best guess.
 */
export async function answer(question, ctx) {
  const { data, can = () => true, isAdmin = false, path = '', now = new Date() } = ctx
  const q = norm(question)
  const out = (r, nav) => ({ text: r.text, navigate: nav || null })

  if (!q.trim() || has(q, /^\s*(hi|hey|hello|gday|g day|yo|help|what can you do|what do you do)\b/) && q.trim().split(' ').length <= 4) return out(help(can))

  const clients = await data.clients()
  // A client the question names, else the one on screen ("this client")
  const named = findClient(question, clients)
  const client = named || clientFromPath(path, clients)
  const service = findService(question)
  const wantsNav = has(q, NAV)
  const howTo = has(q, HOW_TO)

  const docs = data.helpDocs ? await data.helpDocs() : []
  const helpHits = searchHelp(question, docs)
  const helpSure = helpHits[0]?.confident ? helpHits[0] : null
  const fromHelp = () => {
    const r = helpAnswer(helpSure, client)
    return out(r, wantsNav && r.link ? { path: r.link, label: helpSure.doc.title } : null)
  }

  // Pages that aren't a client's
  const appPage = APP_PAGES.find(p => p.re.test(q) && (!p.feature || can(p.feature)) && (!p.admin || isAdmin))
  if (appPage && (wantsNav || q.trim().split(' ').length <= 3)) return out({ text: `Taking you to [${appPage.label}](${appPage.path}).` }, { path: appPage.path, label: appPage.label })

  // Hours over / left (SEO plan)
  if (can('seo_plan') && !howTo && has(q, /\b(over hours|over (their|the|our)? ?hours|over ?servic|over budget|overs|hours left|left to plan|under ?planned|hours planned|how many hours|hours available|over allocated|overallocated)\b/)) {
    const r = await answerHours({ client: has(q, /\b(who|which|anyone|everyone|all)\b/) ? null : client, data, now, wantsOver: has(q, /\bover/) })
    return out(r, wantsNav && r.link ? { path: r.link, label: 'SEO plan' } : null)
  }

  // Who's on a service
  if (service && has(q, /\b(who|which|list|how many|anyone|everyone|running|doing)\b/) && !(client && !has(q, /\b(who|which|list|how many)\b/)) && !(howTo && helpSure)) {
    return out(await answerWhoIsOn({ service, data, can }))
  }

  const processWords = can('processes') && has(q, /\b(process|processes|how do (we|i|you)|how to|onboard|onboarding|offboard|offboarding|steps|checklist|template email|email template|reporting email|report email|check in|checkin|inception|tier|tiers|pricing|price|included|includes|inclusions|whats in|what goes in|worked out|split)\b/)

  // How to do something in the app, when the help docs know for sure
  if (helpSure && howTo && !processWords) return fromHelp()

  // Retainers and money (unless it's about how a retainer works: that's the process pages)
  const aboutProcess = can('processes') && has(q, /\b(tier|tiers|included|inclusions|includes|whats in|what is in|what goes in|process|how do|how does|how are|worked out|split)\b/)
  if (!aboutProcess && !(howTo && helpSure) && has(q, /\b(retainer|retainers|how much|worth|per month|a month|monthly|fee|fees|billing|revenue|budget|spend|paying|pay)\b/)) {
    if (client || service || has(q, /\b(total|all|everyone|overall|altogether)\b/) || !wantsNav) return out(await answerRetainer({ client, service, data }))
  }

  // Processes, unless the help docs answer it better
  if (processWords && !(client && has(q, /\b(checklist|onboarding)\b/) && wantsNav)) {
    const r = await answerProcess({ question, service, data })
    if (helpSure && helpSure.score > (r.score || 0)) return fromHelp()
    if ((r.score || 0) >= 3 || !helpHits.length) return out(r, wantsNav ? { path: r.link, label: 'the process page' } : null)
    return out(await unsure({ question, data, can, isAdmin, client, helpHits }))
  }

  // Client counts and lists
  if (!named && has(q, /\b(how many clients|list (of )?clients|all (the )?clients|prospects|past clients|our clients)\b/)) return out(await answerClientCounts({ data }))

  // Anything else the help docs are sure about, unless it's about a named client's numbers
  if (helpSure && (!named || howTo)) return fromHelp()

  if (client) {
    const page = clientPage(question, client, can, service)
    // Straight there
    if (wantsNav && (named || page)) {
      const target = page || { label: 'Overview', path: `/clients/${clientSlug(client)}` }
      return out({ text: `Taking you to ${clientLink(client, target.path)} ${target.label}.` }, { path: target.path, label: `${client.name} ${target.label}` })
    }
    if (has(q, /\b(results|clicks|impressions|traffic|rank|ranking|rankings|position|search console|how (is|are) .* (going|tracking|performing)|performing|going)\b/)) {
      const r = await answerResults({ client, data, can })
      if (r) return out(r)
    }
    if (has(q, /\b(strategy|blueprint|why|next up|next move|next moves|whats next|what next|could we|opportunit)/)) {
      const r = await answerBlueprint({ client, data, can })
      if (r) return out(r)
    }
    if (has(q, /\b(goal|goals|objective|objectives|tasks?|working on|doing|plan|quarter|period|focus|current|now)\b/)) {
      const r = await answerNow({ client, service, data, can, now })
      if (r) return out(r)
    }
    if (page && (named || wantsNav)) return out({ text: `Here's ${clientLink(client, page.path)} ${page.label}. Taking you there.` }, { path: page.path, label: `${client.name} ${page.label}` })
    // Only a client's name, and nothing else asked: the big picture
    if (named && words(question).every(w => norm(named.name).includes(` ${w}`) || w === String(named.abbreviation || '').toLowerCase())) {
      const r = await answerRetainer({ client: named, service: null, data })
      return out({ text: `${r.text}\n\nTheir [Overview](/clients/${clientSlug(named)}) has the big picture.` })
    }
  }

  if (service && can('processes') && service.process && has(q, /\b(work|works|run|how)\b/)) {
    const r = await answerProcess({ question, service, data })
    if ((r.score || 0) >= 3) return out(r)
  }

  return out(await unsure({ question, data, can, isAdmin, client, helpHits }))
}

export { slugify }

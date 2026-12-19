// The Blueprint: constants and pure helpers.
//
// One board per client (or prospect). Five fixed outcome columns; a backend
// library of everything Distl sells, worded as outcomes; each client's board
// shows only the items we recommend for them, with a status (On track,
// Ready for a lift, Later), a "Next move" flag, an optional internal impact, the
// client-facing copy, attachments, an automatic change log, notes and named
// snapshots. Whether an item is ongoing work or a project is derived from its
// services (isOngoing), never asked for.
//
// Nothing in here touches React or the DOM (the platform bootstrap is read
// through getPlatform, which is safe in Node), so scripts/blueprint.test.mjs
// can import it directly. The PHP side mirrors the enums in
// Distl_Platform_Schema::BLUEPRINT_*; keep them in step.

import { getService, getPlannerApp, plannerHref } from './servicePlanner.js'
import { getPlatform } from './platform.js'
import { generateId } from './constants.js'
import { clientPath } from './clientRoutes.js'
import { resolveList } from './optionLists.js'

// ─── The five columns ────────────────────────────────────────
// Keys are fixed (Distl_Platform_Schema::BLUEPRINT_DOMAINS); names and lines
// can be changed in Settings.

export const DOMAINS = resolveList('blueprint.domains', [
  { key: 'be_findable', name: 'Be Findable', line: 'People searching for what you sell find you, not a competitor.' },
  { key: 'be_there', name: 'Be There When Intent Is High', line: 'When someone is ready to buy, you are in front of them.' },
  { key: 'be_known', name: 'Be Known and Trusted', line: 'People can see what makes you different, everywhere they meet you.' },
  { key: 'be_worth_choosing', name: 'Be Worth Choosing', line: 'When people look you up, what they find makes you the obvious choice.' },
  { key: 'be_remembered', name: 'Be Remembered', line: 'You stay front of mind until people are ready, and after they buy.' },
]).map(({ key, name, line }) => ({ id: key, name, line }))
export const DOMAIN_IDS = DOMAINS.map(d => d.id)
export const domainById = id => DOMAINS.find(d => d.id === id) || null
const domainIndex = id => Math.max(0, DOMAIN_IDS.indexOf(id))

/** The line under the board, straight from the positioning deck. */
export const STRAPLINE = 'We do not sell you services. We map what your business needs to be unstoppable, show you where you sit, and build the next part.'
export const GLUE_LINE = 'Held together by strategy: deciding which move to make next.'

// ─── Status and impact ───────────────────────────────────────

export const STATUSES = ['green', 'amber', 'grey']

/** Statuses that mean the work is running (or started) for the client. */
export const ACTIVE_STATUSES = ['green', 'amber']

// Styling and the journey sentence stay in code; the words come from
// Settings. The journey reads "X is on track.", "X is ready for a
// lift.", "X moved to later." Nothing ongoing is ever "done", and amber
// is an opportunity, never a shortfall.
const STATUS_STYLE = {
  green: { journey: 'is on track', dot: 'bg-green-500', chip: 'bg-green-50 text-green-700 border-green-200', card: 'border-green-200' },
  amber: { journey: 'is ready for a lift', dot: 'bg-amber-400', chip: 'bg-amber-50 text-amber-700 border-amber-200', card: 'border-amber-200' },
  grey: { journey: 'moved to later', dot: 'bg-sage-line', chip: 'bg-sage text-ink-soft border-sage-line', card: 'border-sage-line' },
}

/**
 * One vocabulary everywhere: `label` is the word on every card, internal and
 * client, and in the PDF; `legend` is the client's key, the same word with a
 * short plain explanation; `help` is the hover text on the status buttons.
 */
export const STATUS_META = Object.fromEntries(resolveList('blueprint.statuses', [
  { key: 'green', label: 'On track', legend: 'On track: working as it should', help: 'Doing what it should. Ongoing work keeps going to plan; a finished project needs nothing for now.' },
  { key: 'amber', label: 'Ready for a lift', legend: 'Ready for a lift: worth more effort, a fresh approach or something new', help: 'Important right now. It wants more effort, a change of approach or an addition. Nothing has gone wrong.' },
  { key: 'grey', label: 'Later', legend: 'Later: worth doing, when the time is right', help: 'Not started yet. Worth doing later, in order.' },
]).map(({ key, label, legend, help }) => [key, { label, legend, help, ...STATUS_STYLE[key] }]))

/** The one word for a status. An unknown status reads as grey. */
export function statusLabel(status) {
  return (STATUS_META[status] || STATUS_META.grey).label
}

export const LEVELS = ['low', 'medium', 'high']
const LEVEL_DOTS = { low: 1, medium: 2, high: 3 }
export const LEVEL_META = Object.fromEntries(resolveList('blueprint.levels', [
  { key: 'low', label: 'Low' },
  { key: 'medium', label: 'Medium' },
  { key: 'high', label: 'High' },
]).map(({ key, label }) => [key, { label, dots: LEVEL_DOTS[key] }]))

// The `kind` column (Distl_Platform_Schema::BLUEPRINT_KINDS). Never asked
// for: elementKind() derives it from the services and every insert and
// service change writes it.
export const KINDS = ['retainer', 'project']
export const KIND_META = {
  retainer: { label: 'Ongoing', help: 'Work that keeps running month to month, with a plan behind it.' },
  project: { label: 'Project', help: 'A piece of work done once and revisited when needed.' },
}

// ─── Services ────────────────────────────────────────────────
// The one service vocabulary the platform uses: the pink line under each
// card, the picker, zoom-ins, the client's plan tabs and the service line
// on their card. Editable in Settings (add, rename, reorder, hide). An element holds one key or several, comma-separated in its
// `service` column ('seo,ai_seo'). `planner` is the Service Planner the
// service lives in; `retainer` matches client_retainers.service_type.

export const SERVICE_LIST = resolveList('blueprint.services', [
  { key: 'seo', label: 'SEO', department: 'Marketing', planner: '', retainer: 'seo' },
  { key: 'ai_seo', label: 'AI search', department: 'Marketing', planner: '', retainer: 'seo' },
  { key: 'google_ads', label: 'Google Ads', department: 'Marketing', planner: 'google_ads', retainer: 'google_ads' },
  { key: 'paid_social', label: 'Paid social', department: 'Marketing', planner: 'paid_social', retainer: 'social_media' },
  { key: 'linkedin_ads', label: 'LinkedIn Ads', department: 'Marketing', planner: 'paid_social', retainer: 'social_media' },
  { key: 'programmatic', label: 'Programmatic', department: 'Marketing', planner: '', retainer: 'programmatic', hidden: true },
  { key: 'spotify', label: 'Spotify ads', department: 'Marketing', planner: '', retainer: '', hidden: true },
  { key: 'chatgpt_ads', label: 'ChatGPT Ads', department: 'Marketing', planner: '', retainer: '', hidden: true },
  { key: 'organic_social', label: 'Organic social', department: 'Marketing', planner: 'organic_social', retainer: 'social_media' },
  { key: 'email', label: 'Email', department: 'Marketing', planner: 'email', retainer: 'email' },
  { key: 'content', label: 'Content', department: 'Marketing', planner: '', retainer: '' },
  { key: 'brand', label: 'Brand', department: 'Brand', planner: '', retainer: 'branding' },
  { key: 'design', label: 'Design and copy', department: 'Brand', planner: '', retainer: 'branding' },
  { key: 'photo_video', label: 'Photography and video', department: 'Brand', planner: '', retainer: 'branding' },
  { key: 'web', label: 'Web', department: 'Web', planner: '', retainer: 'web' },
])

export const SERVICES = Object.fromEntries(SERVICE_LIST.map(s => [s.key, {
  label: s.label || s.key,
  department: s.department || '',
  planner: s.planner || null,
  retainerKey: s.retainer || null,
  hidden: !!s.hidden,
}]))
/** Services offered in the pickers, in settings order. Hidden ones still label old records. */
export const SERVICE_IDS = SERVICE_LIST.filter(s => !s.hidden).map(s => s.key)
export const serviceLabel = key => SERVICES[key]?.label || (key ? String(key) : '')

/** The service keys an element or library row carries, in the order stored. */
export function elementServices(el) {
  const raw = el?.service
  if (!raw) return []
  return [...new Set(String(raw).split(',').map(s => s.trim()).filter(Boolean))]
}

/** The stored form of a list of keys: null when empty. */
export function serviceValue(keys) {
  const list = [...new Set((keys || []).filter(Boolean))]
  return list.length ? list.join(',') : null
}

/** "SEO · AI search": the pink line under a card. */
export function serviceLine(el) {
  return elementServices(el).map(serviceLabel).join(' · ')
}

/** Services covered by the SEO tools (SEO plan, Sitemap). */
export const SEO_SERVICES = ['seo', 'ai_seo']

/**
 * Ongoing work (a retainer) versus a project, derived from the services: an
 * item is ongoing when any of its services is an SEO service or has a
 * Service Planner. Ongoing cards show their plan's latest period.
 */
export function isOngoing(el) {
  return elementServices(el).some(k => SEO_SERVICES.includes(k) || !!SERVICES[k]?.planner)
}

/** The `kind` column's value for an element or library row. */
export function elementKind(el) {
  return isOngoing(el) ? 'retainer' : 'project'
}

/** The first of an element's services that has a Service Planner, or null. */
export function plannerService(el) {
  return elementServices(el).find(s => SERVICES[s]?.planner) || null
}

/**
 * Which planner summary a card shows (the `planner` map useBlueprint
 * builds): 'seo' for the SEO tools, else its first planner service.
 */
export function plannerLineKey(el) {
  const keys = elementServices(el)
  if (keys.some(k => SEO_SERVICES.includes(k))) return 'seo'
  return plannerService(el)
}

/** The Service Planner links for one service key. */
function plannerLinkFor(key, client) {
  const svc = SERVICES[key]
  if (!svc?.planner) return null
  const service = getService(svc.planner)
  const app = service ? getPlannerApp(service.app) : null
  if (!service || !app) return null
  // Named by the plan's service ("Google Ads", "Paid social"), not the app.
  return { id: svc.planner, label: SERVICES[svc.planner]?.label || service.label, href: plannerHref(svc.planner, client) }
}

/**
 * Where an item zooms into: the SEO plan, Sitemap and Results for SEO and
 * AI search, each other service's plan, once each.
 */
export function plannerLinks(element, client) {
  if (!client) return []
  const out = []
  const seen = new Set()
  const push = link => { if (link && !seen.has(link.id)) { seen.add(link.id); out.push(link) } }
  for (const key of elementServices(element)) {
    if (SEO_SERVICES.includes(key)) {
      push({ id: 'okr', label: 'SEO plan', href: clientPath('okr', client) })
      push({ id: 'sitemap', label: 'Sitemap', href: clientPath('sitemap', client) })
      push({ id: 'results', label: 'Results', href: clientPath('clients', client, 'results') })
    } else {
      push(plannerLinkFor(key, client))
    }
  }
  return out
}

/** Every service key running (green or amber) on a board. */
export function activeServices(elements) {
  const out = new Set()
  for (const el of elements || []) {
    if (!ACTIVE_STATUSES.includes(el.status)) continue
    for (const key of elementServices(el)) out.add(key)
  }
  return out
}

/** Which service keys a tool covers: the SEO tools, or a Service Planner. */
export function toolServices(tool) {
  if (tool === 'okr' || tool === 'sitemap') return SEO_SERVICES.filter(k => SERVICES[k])
  return SERVICE_LIST.filter(s => s.planner === tool).map(s => s.key)
}

/** "SEO plan (SEO, AI search)": a tool's name with the services it covers. */
export function toolLabel(name, keys) {
  const labels = (keys || []).map(serviceLabel).filter(Boolean)
  return labels.length ? `${name} (${labels.join(', ')})` : name
}

/**
 * The tools a client has running, for the client's list in the sidebar: the
 * SEO tools when SEO or AI search is active, and one plan link per active
 * planner service.
 */
export function activeTools(active, client) {
  if (!client) return []
  const keys = active instanceof Set ? active : new Set(active || [])
  const seo = SEO_SERVICES.filter(k => keys.has(k))
  const out = []
  if (seo.length) {
    out.push({ id: 'okr', tool: 'okr', label: 'SEO plan', services: seo, href: clientPath('okr', client) })
    out.push({ id: 'sitemap', tool: 'sitemap', label: 'Sitemap', services: seo, href: clientPath('sitemap', client) })
  }
  for (const s of SERVICE_LIST) {
    if (!keys.has(s.key) || !s.planner) continue
    const link = plannerLinkFor(s.key, client)
    if (link) out.push({ ...link, id: `planner:${s.planner}`, tool: s.planner, services: [s.key] })
  }
  return out
}

// ─── Client stage ────────────────────────────────────────────

export const STAGES = ['prospect', 'active', 'past']
export const STAGE_META = Object.fromEntries(resolveList('clients.stages', [
  { key: 'prospect', label: 'Prospect', help: 'Being pitched. Not counted as an active client.' },
  { key: 'active', label: 'Active', help: 'A current client.' },
  { key: 'past', label: 'Past', help: 'No longer a client. Kept for the record.' },
]).map(({ key, ...m }) => [key, { ...m, badge: { prospect: 'info', active: 'success', past: 'default' }[key] }]))

/** A client's stage, derived from is_active for rows written before the column existed. */
export function clientStage(client) {
  if (client?.stage && STAGES.includes(client.stage)) return client.stage
  return client?.is_active ? 'active' : 'past'
}

/** Both columns the hub reads, so prospects and past clients stay out of every active list. */
export function stageFields(stage) {
  return { stage, is_active: stage === 'active' }
}

// ─── The Example ─────────────────────────────────────────────

/**
 * The Example is a made-up client (clients.is_example) showing two years of
 * work: every service, the Blueprint's journey, SEO plan periods reviewed in
 * the Sitemap, the plans and Results. It sits above Clients in the sidebar
 * and stays out of every client list and count, and each of its screens says
 * it is an example.
 */
export function isExample(client) {
  const v = client?.is_example
  return v === true || v === 1 || v === '1'
}

export const EXAMPLE_LABEL = 'Example'
export const EXAMPLE_LINE = 'A made-up client, to show what two years of work with Distl looks like. None of it is real.'

// ─── The log ─────────────────────────────────────────────────

// 'effort' is no longer written; old rows stay in the table and read as
// nothing.
export const LOG_KINDS = ['created', 'added', 'removed', 'moved', 'status', 'next_up', 'impact', 'effort', 'note', 'snapshot', 'stage']

/**
 * What the client reads in "the journey so far": what was added, status
 * changes, next moves, signing on, and the notes the team wrote for them.
 * "Blueprint started", snapshots, removals, moves and impact stay internal.
 */
export const JOURNEY_KINDS = ['added', 'status', 'next_up', 'note', 'stage']

/** Who is making the change, from the WordPress bootstrap; the dev user outside WordPress. */
export function actorFields() {
  const user = getPlatform()?.user
  return {
    actor_id: user?.id ?? 0,
    actor_name: user?.name || user?.email || 'Dev User',
  }
}

/** A log row ready to insert. Client-generated id and time so a retry is idempotent. */
export function logEntry(blueprintId, kind, { element = null, from = null, to = null, note = null } = {}) {
  return {
    id: generateId(),
    blueprint_id: blueprintId,
    element_id: element?.id ?? null,
    element_title: element?.title ?? null,
    domain: element?.domain ?? null,
    kind,
    from_value: from === null || from === undefined ? null : String(from),
    to_value: to === null || to === undefined ? null : String(to),
    note: note || null,
    ...actorFields(),
    created_at: new Date().toISOString(),
  }
}

const truthy = v => v === true || v === 1 || v === '1' || v === 'true'

/** One plain sentence per log row. `title` falls back to the item's stored title. */
export function describeLogEntry(entry) {
  const title = entry.element_title || 'An item'
  switch (entry.kind) {
    case 'created': return 'Blueprint started.'
    case 'added': return `${title} added to the plan.`
    case 'removed': return `${title} taken off the plan.`
    case 'moved': return `${title} moved to ${domainById(entry.to_value)?.name || 'another column'}.`
    case 'status': return `${title} ${(STATUS_META[entry.to_value] || STATUS_META.grey).journey}.`
    case 'next_up': return truthy(entry.to_value) ? `${title} is the next move.` : `${title} is no longer the next move.`
    case 'impact': return `${title}: impact set to ${LEVEL_META[entry.to_value]?.label || entry.to_value}.`
    case 'effort': return ''
    case 'note': return entry.note || ''
    case 'snapshot': return `Snapshot saved${entry.to_value ? `: ${entry.to_value}` : ''}.`
    case 'stage': return entry.to_value === 'active' ? 'Signed on as a client.' : `Client stage changed to ${STAGE_META[entry.to_value]?.label?.toLowerCase() || entry.to_value}.`
    default: return ''
  }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "March 2026" for a log row's created_at. */
export function monthLabel(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** The local calendar day of a timestamp, or null. */
function dayKey(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/**
 * Consecutive "added to the plan" rows on the same day become one line,
 * "12 items added to the plan.", carrying the titles it stands for. A
 * starting point or a busy afternoon then reads as one step.
 */
function batchAdded(rows) {
  const out = []
  for (const e of rows) {
    const prev = out[out.length - 1]
    if (e.kind === 'added' && prev?.kind === 'added' && dayKey(prev.created_at) && dayKey(prev.created_at) === dayKey(e.created_at)) {
      const titles = [...(prev.titles || [prev.element_title || 'An item']), e.element_title || 'An item']
      out[out.length - 1] = { ...prev, element_id: null, element_title: null, titles, count: titles.length, text: `${titles.length} items added to the plan.` }
    } else {
      out.push(e)
    }
  }
  return out
}

/**
 * The log grouped by month, oldest first, each entry with its sentence.
 * `clientOnly` keeps the kinds a client should see (and not a next move
 * being cleared); empty notes are dropped; same-day additions are batched.
 */
export function buildJourney(log, { clientOnly = false, batch = true } = {}) {
  let rows = (log || [])
    .filter(e => !clientOnly || (JOURNEY_KINDS.includes(e.kind) && !(e.kind === 'next_up' && !truthy(e.to_value))))
    .map(e => ({ ...e, text: describeLogEntry(e) }))
    .filter(e => e.text)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  if (batch) rows = batchAdded(rows)
  const groups = []
  for (const e of rows) {
    const d = new Date(e.created_at)
    const key = Number.isNaN(d.getTime()) ? 'unknown' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    let g = groups[groups.length - 1]
    if (!g || g.key !== key) {
      g = { key, label: monthLabel(e.created_at) || 'Undated', entries: [] }
      groups.push(g)
    }
    g.entries.push(e)
  }
  return groups
}

// ─── Board helpers ───────────────────────────────────────────

const bySort = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)

/** { [domainId]: elements sorted by sort_order }, every column present. */
export function groupByDomain(elements) {
  const out = Object.fromEntries(DOMAIN_IDS.map(id => [id, []]))
  for (const el of elements || []) (out[el.domain] ||= []).push(el)
  for (const id of Object.keys(out)) out[id].sort(bySort)
  return out
}

/** Whether an item carries the Next move flag, however the boolean was stored. */
export const isNextMove = el => truthy(el?.next_up)

/** The items flagged as the next move, in board order. */
export function nextMoves(elements) {
  return (elements || [])
    .filter(e => truthy(e.next_up))
    .sort((a, b) => domainIndex(a.domain) - domainIndex(b.domain) || bySort(a, b))
}

/** Counts for a card or a home tile. */
export function boardSummary(elements) {
  const list = elements || []
  const count = status => list.filter(e => e.status === status).length
  return {
    total: list.length,
    green: count('green'),
    amber: count('amber'),
    grey: count('grey'),
    nextUp: list.filter(e => truthy(e.next_up)).length,
    highImpact: list.filter(e => e.impact === 'high').length,
    byDomain: Object.fromEntries(DOMAIN_IDS.map(id => [id, list.filter(e => e.domain === id).map(e => e.status)])),
  }
}

/** The sort_order a new element takes at the end of a column. */
export function nextSortOrder(elements, domain) {
  const inDomain = (elements || []).filter(e => e.domain === domain)
  return inDomain.length ? Math.max(...inDomain.map(e => e.sort_order ?? 0)) + 1 : 0
}

/**
 * Copy a library item onto a board. Every row this produces has the same
 * keys. `kind` is derived from the services; effort is left to the column
 * default.
 */
export function newElementFromLibrary(lib, blueprintId, sortOrder, { status = 'grey', next_up = false } = {}) {
  return {
    id: generateId(),
    blueprint_id: blueprintId,
    library_id: lib.id ?? null,
    domain: lib.domain,
    kind: elementKind(lib),
    service: lib.service || null,
    title: lib.title,
    what: lib.what || '',
    why: lib.why || '',
    includes: lib.includes || '',
    status,
    next_up: !!next_up,
    impact: lib.impact || 'medium',
    sort_order: sortOrder,
  }
}

/** A bespoke item the library does not have. Same shape as a library copy. */
export function newBespokeElement(blueprintId, domain, title, sortOrder, { service = null } = {}) {
  return newElementFromLibrary({ id: null, domain, service, title }, blueprintId, sortOrder)
}

/**
 * A starting point onto an empty board: its template rows, in order, copied
 * from the library with the suggested status and next-move flag. Rows whose
 * library element is gone are skipped.
 */
export function applyTemplate(template, templateElements, library, blueprintId) {
  const rows = (templateElements || [])
    .filter(te => te.template_id === template.id)
    .sort(bySort)
  const perDomain = {}
  const out = []
  for (const te of rows) {
    const lib = (library || []).find(l => l.id === te.library_id)
    if (!lib) continue
    const n = perDomain[lib.domain] || 0
    perDomain[lib.domain] = n + 1
    out.push(newElementFromLibrary(lib, blueprintId, n, { status: te.default_status || 'grey', next_up: truthy(te.default_next_up) }))
  }
  return out
}

/** Everything a snapshot needs to render the board later, exactly as it was. */
export function snapshotFromBoard(blueprint, elements, attachments = []) {
  return {
    version: 1,
    taken_at: new Date().toISOString(),
    goal: blueprint?.goal || '',
    summary: blueprint?.summary || '',
    elements: [...(elements || [])].sort((a, b) => domainIndex(a.domain) - domainIndex(b.domain) || bySort(a, b)).map(el => ({
      ...el,
      attachments: (attachments || []).filter(a => a.element_id === el.id).sort(bySort),
    })),
  }
}

/** The label the Save snapshot dialog suggests: "Proposal, Sep 2026" for a prospect, "Review, Sep 2026" otherwise. */
export function suggestedSnapshotLabel(prospect, date = new Date()) {
  return `${prospect ? 'Proposal' : 'Review'}, ${MONTHS[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`
}

/** Human date, Australian style: 12 Mar 2026. */
export function shortDate(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
}

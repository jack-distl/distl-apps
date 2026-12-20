// Changes through the connector, workshop-first. Claude proposes a change,
// which writes nothing: it checks the person may make it, reads what's there
// now and hands back the before and after with a signed change code. Only
// apply_change writes, only with a code this server signed for this person,
// and only if nothing it touches has moved since the proposal.
//
// Version one is add and edit only, on things that are easy to put back:
// no deletes, no retainers, no new clients, no Monday push.

import { createHmac, timingSafeEqual, createHash } from 'node:crypto'
import { db, eq } from './db.js'
import { resolveClient } from './reads.js'
import { PLAN_FEATURES } from '../../assistant/_lib/data.js'
import { PROCESS_PAGES, mergeProcessPage } from '../../../src/lib/processLibrary.js'
import { logEntry } from '../../../src/lib/blueprint.js'
import { clientSlug } from '../../../src/lib/clientRoutes.js'
import { plannerHref } from '../../../src/lib/servicePlanner.js'
import { SITEMAP_ACTIONS } from './sitemap.js'

const PROPOSAL_MINUTES = 120

// ─── Field rules ─────────────────────────────────────────────

const text = (max = 4000) => v => {
  if (typeof v !== 'string') throw new Error('should be text')
  if (v.length > max) throw new Error(`is too long (${max} characters at most)`)
  return v
}
const oneOf = list => v => {
  if (!list.includes(v)) throw new Error(`should be one of ${list.join(', ')}`)
  return v
}
const bool = v => {
  if (typeof v !== 'boolean') throw new Error('should be true or false')
  return v
}
const hours = v => {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || n > 500) throw new Error('should be hours, 0 to 500')
  return Math.round(n * 2) / 2
}

const SCOPES = ['sitewide', 'specific-pages', 'keyword-group']
const OBJECTIVE = { title: text(300), scope: oneOf(SCOPES), scope_detail: text(1000), is_actioned: bool, not_actioned_reason: text(1000) }
const TASK = { task: text(300), description: text(4000), internal_notes: text(4000), am_hours: hours, seo_hours: hours }
const DOMAINS = ['be_findable', 'be_there', 'be_known', 'be_worth_choosing', 'be_remembered']
const LEVELS = ['low', 'medium', 'high']
const BLUEPRINT_ITEM = {
  domain: oneOf(DOMAINS), kind: oneOf(['retainer', 'project']), service: text(60), title: text(200), what: text(2000), why: text(2000),
  includes: text(2000), status: oneOf(['green', 'amber', 'grey']), next_up: bool, impact: oneOf(LEVELS), effort: oneOf(LEVELS),
}
const LOGGED_FIELDS = ['status', 'next_up', 'impact']
const PLAN = { goal: text(2000), strategy: text(4000), summary: text(4000) }
const PLAN_ITEM = { kind: text(40), title: text(200), description: text(4000), status: text(40) }

// ─── Who may touch what ──────────────────────────────────────

async function one(path, token, what) {
  const row = (await db.get(path, token))[0]
  if (!row) throw new Error(`Couldn't find that ${what}, or this person can't see it. Read it first to get its id.`)
  return row
}

function checkClient(clientId, ctx) {
  if (!ctx.access.can('example_client') && (ctx.exampleIds || []).includes(clientId)) throw new Error("That's the Example client, which isn't switched on for this person.")
}

function need(ctx, ...keys) {
  for (const k of keys) if (!ctx.access.can(k)) throw new Error(`This person doesn't have ${k.replace(/_/g, ' ')} switched on, so Claude can't change it. Jack can turn it on in Team access.`)
}

const periodOf = (id, ctx) => one(`okr_periods?select=id,client_id,start_month,start_year,end_month,end_year,goal&id=${eq(id)}`, ctx.token, 'SEO plan period')
const objectiveOf = (id, ctx) => one(`okr_objectives?select=*,okr_periods(client_id)&id=${eq(id)}`, ctx.token, 'objective')
const taskOf = (id, ctx) => one(`okr_key_results?select=*,okr_objectives(period_id,title,okr_periods(client_id))&id=${eq(id)}`, ctx.token, 'task')
const blueprintFor = async (clientRef, ctx) => {
  const c = await resolveClient(clientRef, ctx)
  const bp = (await db.get(`blueprints?select=id,client_id,goal,summary&client_id=${eq(c.id)}`, ctx.token))[0]
  if (!bp) throw new Error(`${c.name} has no Blueprint yet. Start it in the app first, then Claude can add to it.`)
  return { c, bp }
}
const elementOf = (id, ctx) => one(`blueprint_elements?select=*,blueprints(client_id)&id=${eq(id)}`, ctx.token, 'Blueprint item')
const planOf = (id, ctx) => one(`service_plans?select=id,client_id,service,start_month,start_year,end_month,end_year,goal,strategy,summary&id=${eq(id)}`, ctx.token, 'plan')
const planItemOf = (id, ctx) => one(`service_plan_items?select=*,service_plans(client_id,service)&id=${eq(id)}`, ctx.token, 'plan item')

function checkPlanService(service, ctx) {
  if (!ctx.access.planServices.includes(service)) throw new Error(`The ${service.replace(/_/g, ' ')} plan isn't switched on for this person.`)
}

async function nextSort(path, token) {
  const rows = await db.get(`${path}&select=sort_order&order=sort_order.desc&limit=1`, token)
  return rows.length ? (Number(rows[0].sort_order) || 0) + 1 : 0
}

const clientById = async (id, ctx) => (await db.get(`clients?select=id,name&id=${eq(id)}`, ctx.token))[0] || { id, name: '' }
const okrLink = async (clientId, periodId, ctx) => `${ctx.base}/okr/${clientSlug(await clientById(clientId, ctx))}?period=${periodId}`
const bpLink = async (clientId, ctx) => `${ctx.base}/clients/${clientSlug(await clientById(clientId, ctx))}/blueprint`
const planLink = async (clientId, service, ctx) => ctx.base + plannerHref(service, await clientById(clientId, ctx))

// ─── The changes ─────────────────────────────────────────────
//
// Each action: what it needs (`target`), its fields, and `load`, which checks
// access and returns { table, op, id?, row? (for an add), before (for an
// edit), where (a line saying what it changes), link, after() side effects }.

export const ACTIONS = {
  add_objective: {
    describe: 'Add an objective to an SEO plan period. target: the period id (from get_seo_plan).',
    fields: OBJECTIVE, required: ['title'],
    async load(target, fields, ctx) {
      need(ctx, 'seo_plan')
      const p = await periodOf(target, ctx)
      checkClient(p.client_id, ctx)
      return {
        table: 'okr_objectives', op: 'insert',
        row: { period_id: p.id, scope: 'sitewide', is_actioned: true, ...fields, sort_order: await nextSort(`okr_objectives?period_id=${eq(p.id)}`, ctx.token) },
        where: 'New objective in the SEO plan',
        link: await okrLink(p.client_id, p.id, ctx),
      }
    },
  },
  edit_objective: {
    describe: 'Change an SEO plan objective: title, scope, Working on it (is_actioned true) or Parked (false, with not_actioned_reason, which the client sees). target: the objective id.',
    fields: OBJECTIVE,
    async load(target, fields, ctx) {
      need(ctx, 'seo_plan')
      const o = await objectiveOf(target, ctx)
      checkClient(o.okr_periods.client_id, ctx)
      return { table: 'okr_objectives', op: 'update', id: o.id, before: o, where: `Objective "${o.title}"`, link: await okrLink(o.okr_periods.client_id, o.period_id, ctx) }
    },
  },
  add_task: {
    describe: 'Add a task under an SEO plan objective, with AM and SEO hours. target: the objective id.',
    fields: TASK, required: ['task'],
    async load(target, fields, ctx) {
      need(ctx, 'seo_plan')
      const o = await objectiveOf(target, ctx)
      checkClient(o.okr_periods.client_id, ctx)
      return {
        table: 'okr_key_results', op: 'insert',
        row: { objective_id: o.id, ...fields, sort_order: await nextSort(`okr_key_results?objective_id=${eq(o.id)}`, ctx.token) },
        where: `New task under "${o.title}"`,
        link: await okrLink(o.okr_periods.client_id, o.period_id, ctx),
      }
    },
  },
  edit_task: {
    describe: 'Change an SEO plan task: wording, description, internal notes or hours. target: the task id.',
    fields: TASK,
    async load(target, fields, ctx) {
      need(ctx, 'seo_plan')
      const k = await taskOf(target, ctx)
      checkClient(k.okr_objectives.okr_periods.client_id, ctx)
      return { table: 'okr_key_results', op: 'update', id: k.id, before: k, where: `Task "${k.task}" under "${k.okr_objectives.title}"`, link: await okrLink(k.okr_objectives.okr_periods.client_id, k.okr_objectives.period_id, ctx) }
    },
  },
  edit_seo_period: {
    describe: "Change an SEO plan period's goal. target: the period id. (Retainers and dates stay in the app.)",
    fields: { goal: text(2000) },
    async load(target, fields, ctx) {
      need(ctx, 'seo_plan')
      const p = await periodOf(target, ctx)
      checkClient(p.client_id, ctx)
      return { table: 'okr_periods', op: 'update', id: p.id, before: p, where: 'The SEO plan period', link: await okrLink(p.client_id, p.id, ctx) }
    },
  },
  add_future_task: {
    describe: "Add an objective to a client's Future tasks (things we might do later). target: the client's name.",
    fields: { category: text(120), title: text(300), scope: oneOf(SCOPES), scope_detail: text(1000) }, required: ['title'],
    async load(target, fields, ctx) {
      need(ctx, 'seo_plan', 'future_tasks')
      const c = await resolveClient(target, ctx)
      return {
        table: 'okr_future_objectives', op: 'insert',
        row: { client_id: c.id, scope: 'sitewide', ...fields, sort_order: await nextSort(`okr_future_objectives?client_id=${eq(c.id)}`, ctx.token) },
        where: `New future task for ${c.name}`,
        link: `${ctx.base}/okr/${clientSlug(c)}`,
      }
    },
  },
  edit_blueprint: {
    describe: "Change a Blueprint's goal or summary. target: the client's name.",
    fields: { goal: text(1000), summary: text(4000) },
    async load(target, fields, ctx) {
      need(ctx, 'blueprint')
      const { c, bp } = await blueprintFor(target, ctx)
      return { table: 'blueprints', op: 'update', id: bp.id, before: bp, where: `${c.name}'s Blueprint`, link: await bpLink(c.id, ctx) }
    },
  },
  add_blueprint_item: {
    describe: 'Add an item to a Blueprint. target: the client\'s name. domain is the column (be_findable, be_there, be_known, be_worth_choosing, be_remembered); status green (on track), amber (ready for a lift) or grey (later); kind retainer (ongoing) or project.',
    fields: BLUEPRINT_ITEM, required: ['title', 'domain'],
    async load(target, fields, ctx) {
      need(ctx, 'blueprint')
      const { c, bp } = await blueprintFor(target, ctx)
      const row = { blueprint_id: bp.id, kind: fields.service ? 'retainer' : 'project', status: 'grey', ...fields, sort_order: await nextSort(`blueprint_elements?blueprint_id=${eq(bp.id)}&domain=${eq(fields.domain)}`, ctx.token) }
      return {
        table: 'blueprint_elements', op: 'insert', row,
        where: `New item on ${c.name}'s Blueprint`,
        link: await bpLink(c.id, ctx),
        log: saved => [logEntry(bp.id, 'added', { element: saved })],
      }
    },
  },
  edit_blueprint_item: {
    describe: 'Change a Blueprint item: wording, status, next up, impact, effort or column. target: the item id (from get_blueprint).',
    fields: BLUEPRINT_ITEM,
    async load(target, fields, ctx) {
      need(ctx, 'blueprint')
      const e = await elementOf(target, ctx)
      checkClient(e.blueprints.client_id, ctx)
      return {
        table: 'blueprint_elements', op: 'update', id: e.id, before: e,
        where: `Blueprint item "${e.title}"`,
        link: await bpLink(e.blueprints.client_id, ctx),
        log: saved => [
          ...LOGGED_FIELDS.filter(k => k in fields && String(fields[k]) !== String(e[k])).map(k => logEntry(e.blueprint_id, k, {
            element: saved, from: k === 'next_up' ? (e[k] ? 1 : 0) : e[k], to: k === 'next_up' ? (fields[k] ? 1 : 0) : fields[k],
          })),
          ...('domain' in fields && fields.domain !== e.domain ? [logEntry(e.blueprint_id, 'moved', { element: saved, from: e.domain, to: fields.domain })] : []),
        ],
      }
    },
  },
  add_blueprint_note: {
    describe: "Add an internal team note to a Blueprint (never shown to the client). target: the client's name.",
    fields: { body: text(4000) }, required: ['body'],
    async load(target, fields, ctx) {
      need(ctx, 'blueprint')
      const { c, bp } = await blueprintFor(target, ctx)
      return { table: 'blueprint_notes', op: 'insert', row: { blueprint_id: bp.id, ...fields, actor_id: ctx.user.id, actor_name: ctx.actorName }, where: `New team note on ${c.name}'s Blueprint`, link: await bpLink(c.id, ctx) }
    },
  },
  edit_plan: {
    describe: "Change a plan's goal, strategy or summary (Google Ads, Paid social, Organic social, Email). target: the plan id (from get_plan). Retainer, media budget and dates stay in the app.",
    fields: PLAN,
    async load(target, fields, ctx) {
      const p = await planOf(target, ctx)
      checkPlanService(p.service, ctx)
      checkClient(p.client_id, ctx)
      return { table: 'service_plans', op: 'update', id: p.id, before: p, where: `The ${p.service.replace(/_/g, ' ')} plan`, link: await planLink(p.client_id, p.service, ctx) }
    },
  },
  add_plan_item: {
    describe: 'Add an item (campaign, channel, pillar, flow, theme) to a plan. target: the plan id. kind is what get_plan shows on the existing items.',
    fields: PLAN_ITEM, required: ['kind', 'title'],
    async load(target, fields, ctx) {
      const p = await planOf(target, ctx)
      checkPlanService(p.service, ctx)
      checkClient(p.client_id, ctx)
      return {
        table: 'service_plan_items', op: 'insert',
        row: { plan_id: p.id, status: 'planned', ...fields, sort_order: await nextSort(`service_plan_items?plan_id=${eq(p.id)}`, ctx.token) },
        where: `New item on the ${p.service.replace(/_/g, ' ')} plan`,
        link: await planLink(p.client_id, p.service, ctx),
      }
    },
  },
  edit_plan_item: {
    describe: 'Change a plan item\'s title, description or status. target: the item id.',
    fields: { title: PLAN_ITEM.title, description: PLAN_ITEM.description, status: PLAN_ITEM.status },
    async load(target, fields, ctx) {
      const it = await planItemOf(target, ctx)
      checkPlanService(it.service_plans.service, ctx)
      checkClient(it.service_plans.client_id, ctx)
      return { table: 'service_plan_items', op: 'update', id: it.id, before: it, where: `Plan item "${it.title}"`, link: await planLink(it.service_plans.client_id, it.service_plans.service, ctx) }
    },
  },
  edit_process_section: {
    describe: 'Admins only: rewrite one section of a Retainers and processes page, in the page\'s small Markdown. target: "<page key>/<section id>" (from get_process).',
    fields: { title: text(200), body: text(20000) },
    async load(target, fields, ctx) {
      need(ctx, 'processes')
      if (!ctx.access.isAdmin) throw new Error('Only admins edit the process pages.')
      const [key, sectionId] = String(target).split('/')
      const base = PROCESS_PAGES.find(p => p.key === key)
      if (!base) throw new Error(`No process page ${key}.`)
      const saved = (await db.get(`process_pages?select=*&key=${eq(key)}`, ctx.token))[0] || null
      const page = mergeProcessPage(base, saved)
      const section = page.sections.find(s => s.id === sectionId)
      if (!section) throw new Error(`No section ${sectionId} on ${key}. Sections: ${page.sections.map(s => s.id).join(', ')}`)
      return {
        table: 'process_pages', op: 'upsert', id: key,
        before: { title: section.title, body: section.body },
        row: { key, title: page.title, sections: page.sections.map(s => (s.id === sectionId ? { ...s, ...fields } : s)), updated_by_name: ctx.actorName, updated_at: new Date().toISOString() },
        where: `"${section.title}" on the ${page.title} process page`,
        link: `${ctx.base}/processes/${key}`,
      }
    },
  },
  // Sitemap: domain and cadence, reviews, review numbers, keywords (./sitemap.js)
  ...SITEMAP_ACTIONS,
}

// Plan features in one place for the tests
export const PLAN_FEATURE_KEYS = Object.values(PLAN_FEATURES)

/** Check the fields against the action's rules. Throws one plain error. */
export function cleanFields(action, fields) {
  const def = ACTIONS[action]
  if (!def) throw new Error(`No change called ${action}. Changes: ${Object.keys(ACTIONS).join(', ')}`)
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw new Error('fields should be an object of the fields to set.')
  const out = {}
  for (const [k, v] of Object.entries(fields)) {
    const rule = def.fields[k]
    if (!rule) throw new Error(`${action} can't set ${k}. It can set: ${Object.keys(def.fields).join(', ')}`)
    try { out[k] = rule(v) } catch (err) { throw new Error(`${k} ${err.message}`) }
  }
  for (const k of def.required || []) if (!(k in out) || out[k] === '') throw new Error(`${action} needs ${k}.`)
  if (!Object.keys(out).length) throw new Error('Nothing to change: fields is empty.')
  return def.clean ? def.clean(out) : out
}

// ─── Signing ─────────────────────────────────────────────────

const secret = () => process.env.MCP_CHANGE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const b64 = s => Buffer.from(s).toString('base64url')
const mac = body => createHmac('sha256', secret()).update(body).digest('base64url')
export const fingerprint = obj => createHash('sha256').update(JSON.stringify(obj ?? null)).digest('base64url').slice(0, 22)

export function signChange(payload) {
  if (!secret()) throw new Error('The server has no signing secret set.')
  const body = b64(JSON.stringify(payload))
  return `${body}.${mac(body)}`
}

export function readChange(code, { userId, now = Date.now() } = {}) {
  const [body, sig] = String(code || '').split('.')
  if (!body || !sig) throw new Error("That isn't a change code from propose_change.")
  const a = Buffer.from(mac(body)), b = Buffer.from(sig)
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("That change code wasn't issued by this server. Propose the change again.")
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
  if (payload.u !== userId) throw new Error('That change was proposed for someone else. Propose it again.')
  if (payload.exp < now) throw new Error('That proposal has expired. Propose it again and check it with the person.')
  return payload
}

// The bits of the "before" row that this change would touch
const touched = (before, fields) => (before ? Object.fromEntries(Object.keys(fields).map(k => [k, before[k] ?? null])) : null)
// What apply checks hasn't moved: the action's own state (imports, keywords) or the touched fields
const stateOf = (plan, fields) => (plan.state !== undefined ? plan.state : touched(plan.before, fields))

// Big changes (an import's rows) wait on the server, so the change code stays
// short and apply_change doesn't need the rows again. Only the person who
// proposed it can read them back (assistant_proposals, migration 034).
const INLINE_LIMIT = 2000

async function holdFields(fields, ctx, exp) {
  const json = JSON.stringify(fields)
  if (json.length <= INLINE_LIMIT) return { f: fields }
  await db.delete(`assistant_proposals?actor_email=${eq(ctx.user.email)}&expires_at=lt.${encodeURIComponent(new Date().toISOString())}`, ctx.token).catch(() => {})
  const row = (await db.insert('assistant_proposals', { actor_email: ctx.user.email, fields, expires_at: new Date(exp).toISOString() }, ctx.token))[0]
  if (!row) throw new Error("Couldn't hold the proposal on the server. Nothing is saved.")
  return { p: row.id, h: fingerprint(fields) }
}

async function heldFields(payload, ctx) {
  if (!payload.p) return payload.f
  const row = (await db.get(`assistant_proposals?select=fields&id=${eq(payload.p)}`, ctx.token))[0]
  if (!row || fingerprint(row.fields) !== payload.h) throw new Error("That proposal's rows aren't on the server any more. Propose it again.")
  return row.fields
}

// A short line for the change log instead of a thousand rows
const loggable = fields => (Array.isArray(fields.rows) ? { ...fields, rows: `${fields.rows.length} rows` } : fields)

// ─── Propose and apply ───────────────────────────────────────

export async function proposeChange({ action, target, fields }, ctx) {
  const clean = cleanFields(action, fields)
  const plan = await ACTIONS[action].load(target, clean, ctx)
  const before = touched(plan.before, clean)
  const exp = Date.now() + PROPOSAL_MINUTES * 60000
  const held = await holdFields(clean, ctx, exp)
  const code = signChange({ a: action, t: target, ...held, b: fingerprint(stateOf(plan, clean)), u: ctx.user.id, exp })
  const out = {
    change: code,
    what: plan.where,
    action: plan.op === 'insert' || (!plan.op && !plan.before) ? 'add' : 'edit',
  }
  if (plan.op || plan.before) out.changes = Object.keys(clean).map(k => ({ field: k, before: before ? before[k] : undefined, after: clean[k] }))
  if (plan.preview) out.preview = plan.preview
  return {
    ...out,
    link: plan.link,
    next: 'Show the person this change in plain words (before and after). Only call apply_change with this change code once they have said yes to it. Nothing is saved yet.',
  }
}

export async function applyChange({ change }, ctx) {
  const p = readChange(change, { userId: ctx.user.id })
  const fields = await heldFields(p, ctx)
  const plan = await ACTIONS[p.a].load(p.t, fields, ctx)
  if (fingerprint(stateOf(plan, fields)) !== p.b) throw new Error('Someone has changed this since it was proposed. Read it again, propose the change again and check it with the person.')

  let saved
  if (plan.run) saved = await plan.run()
  else if (plan.op === 'insert') saved = (await db.insert(plan.table, plan.row, ctx.token))[0]
  else if (plan.op === 'upsert') saved = (await db.upsert(plan.table, plan.row, ctx.token))[0]
  else {
    const f = plan.table === 'blueprint_elements' && 'service' in fields && !('kind' in fields) ? { ...fields, kind: fields.service ? 'retainer' : 'project' } : fields
    saved = (await db.update(plan.table, plan.id, { ...f, ...(plan.stamp || ['blueprints', 'blueprint_elements', 'service_plans', 'okr_periods', 'okr_future_objectives'].includes(plan.table) ? { updated_at: new Date().toISOString() } : {}) }, ctx.token))[0]
  }
  if (!saved) throw new Error("The database didn't save it (this person may not be allowed to change it). Nothing changed.")

  if (plan.log) {
    const entries = plan.log(saved).map(e => ({ ...e, actor_id: ctx.user.id, actor_name: ctx.actorName }))
    if (entries.length) await db.insert('blueprint_log', entries, ctx.token).catch(() => {})
  }
  await db.insert('assistant_changes', {
    actor_email: ctx.user.email, actor_name: ctx.actorName, action: p.a, target_table: plan.table,
    target_id: String(saved.id ?? saved.key ?? plan.id ?? p.t ?? ''), fields: loggable(fields), before: touched(plan.before, fields),
  }, ctx.token).catch(() => {})
  if (p.p) await db.delete(`assistant_proposals?id=${eq(p.p)}`, ctx.token).catch(() => {})

  const { id, ...result } = plan.run ? saved : {}
  return { saved: true, what: plan.where, link: plan.link, id: saved.id ?? saved.key, ...result }
}

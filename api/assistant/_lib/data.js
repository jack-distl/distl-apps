// What Pip (the space penguin, components/assistant) can read, and how.
//
// Every read goes to Supabase with the signed-in person's own session, so the
// database's row rules apply exactly as they do in the app. On top of that
// each table follows the same Team access switch as the screen that shows it
// (lib/features.js), so Pip never answers from a tool the person can't open:
// no Blueprint switch, no Blueprint answers. The made-up Example client is
// left out unless the person has its switch, as it is everywhere else.

import { memberHas } from '../../../src/lib/features.js'
import { PROCESS_PAGES, mergeProcessPage } from '../../../src/lib/processLibrary.js'
import { SUPABASE_URL, supabaseAdminHeaders } from '../../_lib/auth.js'

const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

// Plan services and the switch behind each (lib/clientTools.js TAB_FEATURES)
export const PLAN_FEATURES = {
  google_ads: 'plan_google_ads', paid_social: 'plan_paid_social', organic_social: 'plan_organic_social', email: 'plan_email',
}

// table: { feature (null = everyone signed in), cols, note }
// `features` (any of) is used where more than one switch opens a table.
export const TABLES = {
  clients: { feature: null, cols: 'id, name, abbreviation, monthly_retainer (dollars a month, total), is_active, stage (prospect | active | past), is_example, created_at', note: 'Every client and prospect.' },
  client_retainers: { feature: null, cols: 'id, client_id, service_type (seo, google_ads, social_media, email, branding, web, programmatic …), monthly_amount (dollars a month)', note: 'Retainer per service per client.' },

  okr_periods: { feature: 'seo_plan', cols: 'id, client_id, start_month, start_year, end_month, end_year, goal, seo_retainer (overrides the client retainer when set), adhoc_percent, account_management_percent, offsite_allowance_percent, created_at', note: 'SEO plan periods (usually quarters).' },
  okr_objectives: { feature: 'seo_plan', cols: 'id, period_id, title, scope, scope_detail, is_actioned (true = Working on it, false = Parked), not_actioned_reason, sort_order', note: 'Objectives in an SEO plan period.' },
  okr_key_results: { feature: 'seo_plan', cols: 'id, objective_id, task, description, internal_notes, am_hours, seo_hours, sort_order', note: 'Tasks under an objective.' },
  okr_objective_pages: { feature: 'seo_plan', cols: 'objective_id, page_id', note: 'Links objectives to sitemap pages.' },
  okr_future_objectives: { feature: 'seo_plan', cols: 'id, client_id, category, title, scope, scope_detail', note: 'Future tasks (things we might do for the client).' },
  okr_future_key_results: { feature: 'seo_plan', cols: 'id, objective_id, task, description, internal_notes, am_hours, seo_hours', note: 'Tasks under a future objective.' },
  objective_templates: { feature: 'seo_plan', cols: 'id, title, category, default_scope, is_active', note: 'Objective templates.' },
  objective_template_tasks: { feature: 'seo_plan', cols: 'template_id, task_id, sort_order', note: '' },
  task_library: { feature: 'seo_plan', cols: 'id, name, default_am_hours, default_seo_hours, is_active', note: 'The SEO task library.' },

  sitemaps: { feature: 'sitemap', cols: 'id, client_id, domain, review_cadence', note: 'One sitemap per client.' },
  sitemap_pages: { feature: 'sitemap', cols: 'id, sitemap_id, name, url, status (keep | add | opportunity | functional), template_id, title_tag, meta_description, h1, is_priority, copy_confirmed', note: 'Pages in the sitemap tree.' },
  sitemap_keywords: { feature: 'sitemap', cols: 'id, page_id, keyword, volume, is_primary', note: 'Keyword cluster per page.' },
  sitemap_page_templates: { feature: 'sitemap', cols: 'id, sitemap_id, code, name, description', note: 'Page templates.' },
  sitemap_page_copy: { feature: 'sitemap', cols: 'page_id, section_id, body, updated_at', note: 'Copywriting per page section.' },
  sitemap_versions: { feature: 'sitemap', cols: 'id, sitemap_id, name, type (planning | review), period_start, period_end', note: 'Planning version plus review versions (Search Console data per period).' },
  sitemap_version_page_metrics: { feature: 'sitemap', cols: 'version_id, page_id, clicks, impressions, position', note: 'Search Console numbers per page per review.' },
  sitemap_version_keyword_positions: { feature: 'sitemap', cols: 'version_id, keyword_id, position, ranking_url, is_priority', note: 'Rank tracking per keyword per review. is_priority marks that review\'s priority keywords, the list Results reports the ranking on.' },
  sitemap_version_queries: { feature: 'sitemap', cols: 'version_id, page_id, query, clicks, impressions, position', note: 'Search Console queries per page per review.' },

  blueprints: { feature: 'blueprint', cols: 'id, client_id, goal, summary, updated_at', note: 'One strategy board per client.' },
  blueprint_elements: { feature: 'blueprint', cols: 'id, blueprint_id, domain, kind (retainer | project), service, title, what, why, includes, status (green = on track, amber = ready for a lift, grey = later), next_up, impact, effort', note: 'What is on the Blueprint and why.' },
  blueprint_log: { feature: 'blueprint', cols: 'blueprint_id, element_title, from_value, to_value, note, actor_name, created_at', note: 'Journey log.' },
  blueprint_notes: { feature: 'blueprint', cols: 'blueprint_id, body, actor_name, created_at', note: 'Notes on a Blueprint.' },
  blueprint_snapshots: { feature: 'blueprint', cols: 'blueprint_id, label, element_count, created_at', note: '' },
  blueprint_library: { features: ['blueprint', 'blueprint_library'], cols: 'id, domain, kind, service, title, what, why, includes, impact, effort, is_active', note: 'What Distl can put on a Blueprint.' },
  blueprint_templates: { features: ['blueprint', 'blueprint_library'], cols: 'id, name, description, is_active', note: 'Blueprint starting points.' },

  service_plans: { plans: true, cols: 'id, client_id, service (google_ads | paid_social | organic_social | email), start_month, start_year, end_month, end_year, tier, goal, strategy, summary, result, retainer, media_spend, settings', note: 'Non-SEO plans, one per service per period. Embed the children below through this table.' },
  service_plan_items: { plans: true, child: true, cols: 'plan_id, kind, title, description, detail, status', note: 'Campaigns and other plan items.' },
  service_plan_metrics: { plans: true, child: true, cols: 'plan_id, label, unit, target, actual, lower_is_better, is_primary, note', note: 'Targets and results.' },
  service_plan_log: { plans: true, child: true, cols: 'plan_id, kind, body, is_client, created_at', note: '' },

  journey_audiences: { feature: 'customer_journey', cols: 'id, client_id, name, who, moments (what sets them off, one per line), stages (jsonb keyed awareness = Get known, consideration = Get considered, conversion = Get chosen, retention = Get passed on; each thinking, hold_back, signal, next_step), sort_order', note: 'Customer journey: who the client is talking to.' },
  journey_messages: { feature: 'customer_journey', cols: 'id, audience_id, stage, message, proof, places, element_ids (Blueprint items carrying it), sort_order', note: 'Messages per audience and stage. Plan items carry them through service_plan_items.detail.messages.' },

  client_checklists: { feature: 'onboarding', cols: 'client_id, kind, services, groups, ticks, completed_at', note: 'Onboarding checklists.' },
  team_members: { feature: null, cols: 'email, name, role, last_seen_at', note: 'Only admins see everyone.' },
}

// Names a select may call that aren't tables (PostgREST aggregates)
const AGGREGATES = new Set(['count', 'sum', 'avg', 'min', 'max'])
const OPS = new Set(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in'])

/** Everything Pip needs to know about who is asking. */
export async function loadAccess(user) {
  const headers = supabaseAdminHeaders()
  const [m, f] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/team_members?select=role,features,name&email=ilike.${encodeURIComponent(user.email)}`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/platform_features?select=key,everyone`, { headers }),
  ])
  const member = m.ok ? (await m.json())[0] || null : null
  const everyone = f.ok ? Object.fromEntries((await f.json()).map(r => [r.key, r.everyone])) : {}
  const can = key => memberHas(member, key, everyone)
  const planServices = Object.entries(PLAN_FEATURES).filter(([, key]) => can(key)).map(([s]) => s)
  return { member, can, isAdmin: member?.role === 'admin', planServices }
}

export function tableAllowed(table, access) {
  const t = TABLES[table]
  if (!t) return false
  if (t.plans) return t.child ? access.planServices.length === Object.keys(PLAN_FEATURES).length : access.planServices.length > 0
  if (t.features) return t.features.some(access.can)
  return !t.feature || access.can(t.feature)
}

/** The tables this person can ask about, for the prompt. */
export function schemaFor(access) {
  return Object.entries(TABLES)
    .filter(([name]) => tableAllowed(name, access))
    .map(([name, t]) => `- ${name}: ${t.cols}${t.note ? `. ${t.note}` : ''}`)
    .join('\n')
}

/** Reads through the person's own session (row rules apply). */
async function rest(path, token) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}`, Accept: 'application/json' },
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`Database said ${r.status}: ${text.slice(0, 300)}`)
  return JSON.parse(text || '[]')
}

/** The clients this person can see, for the prompt and for links. */
export async function visibleClients(token, access) {
  const rows = await rest('clients?select=id,name,abbreviation,stage,is_active,is_example,monthly_retainer&order=name.asc', token)
  return rows.filter(c => !c.is_example || access.can('example_client'))
}

const quote = v => {
  const s = String(v)
  return /[,()".:\s]/.test(s) ? `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : s
}

function filterParam({ column, op, value }) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(column || '')) throw new Error(`Bad column name: ${column}`)
  if (!OPS.has(op)) throw new Error(`Unknown operator: ${op}`)
  if (op === 'in') {
    const list = Array.isArray(value) ? value : String(value).split(',')
    return `${column}=in.(${list.map(v => quote(String(v).trim())).join(',')})`
  }
  if (op === 'is') return `${column}=is.${['null', 'true', 'false'].includes(String(value)) ? value : 'null'}`
  const v = op === 'like' || op === 'ilike' ? String(value).replace(/%/g, '*') : value
  return `${column}=${op}.${encodeURIComponent(String(v))}`
}

/**
 * Strip what this person shouldn't see from rows (and rows embedded in
 * them): the Example client unless switched on, plans for services whose
 * switch is off.
 */
function clean(table, rows, ctx) {
  if (!Array.isArray(rows)) rows = rows ? [rows] : []
  return rows
    .filter(row => {
      if (!row || typeof row !== 'object') return true
      if (row.client_id && ctx.hiddenClients.has(row.client_id)) return false
      if (table === 'clients' && ctx.hiddenClients.has(row.id)) return false
      if (table === 'service_plans' && row.service && !ctx.access.planServices.includes(row.service)) return false
      return true
    })
    .map(row => {
      if (!row || typeof row !== 'object') return row
      const out = { ...row }
      for (const [key, value] of Object.entries(out)) {
        if (TABLES[key] && value && typeof value === 'object') {
          const kept = clean(key, value, ctx)
          out[key] = Array.isArray(value) ? kept : kept[0] || null
        }
      }
      return out
    })
}

/**
 * One read for Pip's query tool: { table, select, filters, order, limit }.
 * Returns the rows, or throws with a message Pip can act on.
 */
export async function runQuery(input, { token, access, hiddenClients }) {
  const { table, select = '*', filters = [], order = '', limit = 50 } = input || {}
  if (!TABLES[table]) throw new Error(`There is no table called ${table}. Pick one from the list in your instructions.`)
  if (!tableAllowed(table, access)) {
    if (TABLES[table].child) throw new Error(`Read ${table} by embedding it in service_plans, e.g. select "*, ${table}(*)".`)
    throw new Error(`This person doesn't have access to ${table}. Tell them it isn't switched on for them (Jack can turn it on in Team access).`)
  }
  if (/:(?!:)/.test(select)) throw new Error('Leave aliases (name:…) out of select.')
  for (const m of String(select).matchAll(/([A-Za-z_]\w*)(?:![\w]+)?\s*\(/g)) {
    const name = m[1]
    if (AGGREGATES.has(name)) continue
    if (!tableAllowed(name, access)) throw new Error(`Can't embed ${name}: it isn't a table this person can read.`)
  }

  const params = [`select=${encodeURIComponent(String(select).replace(/\s+/g, ''))}`]
  for (const f of filters || []) params.push(filterParam(f))
  if (order) {
    if (!/^[a-z_][a-z0-9_]*(\.(asc|desc))?(\.nulls(first|last))?(,[a-z_][a-z0-9_]*(\.(asc|desc))?)*$/i.test(order)) throw new Error('order looks like "column.desc" or "a.asc,b.desc".')
    params.push(`order=${order}`)
  }
  params.push(`limit=${Math.max(1, Math.min(Number(limit) || 50, 300))}`)

  const rows = await rest(`${table}?${params.join('&')}`, token)
  return clean(table, rows, { access, hiddenClients })
}

/** A process page as the app shows it (shipped text with any saved edits). */
export async function readProcess(key, { token, access }) {
  if (!access.can('processes')) throw new Error("Retainers and processes isn't switched on for this person.")
  const base = PROCESS_PAGES.find(p => p.key === key)
  if (!base) throw new Error(`No process page ${key}. Pages: ${PROCESS_PAGES.map(p => p.key).join(', ')}`)
  let saved = null
  try {
    saved = (await rest(`process_pages?select=*&key=eq.${encodeURIComponent(key)}`, token))[0] || null
  } catch { /* the shipped page stands */ }
  const page = mergeProcessPage(base, saved)
  return {
    key: page.key,
    title: page.title,
    link: `/processes/${page.key}`,
    sections: page.sections.map(s => ({ id: s.id, title: s.title, ...(s.email ? { email: true, subject: s.subject } : {}), body: s.body })),
  }
}

export const PROCESS_KEYS = PROCESS_PAGES.map(p => `${p.key} (${p.title})`).join(', ')

// Settings: every list of options the platform pulls from, in one
// place, with the changes admins make on /settings.
//
// Each module keeps its own defaults and passes them through resolveList(),
// which lays the saved overrides on top. Overrides come from Supabase's
// platform_settings table, loaded in main.jsx before the app is imported
// (lib/platformSettings.js), so the lists are plain constants by the time any
// component imports them, and saving reloads the page. With no Supabase
// (local dev on mock data) overrides live in localStorage.
//
// Two modes:
//   full    free-text keys underneath: add, rename, reorder, hide
//   labels  keys fixed by a database enum: rename only, so no saved record
//           ever points at a key that has gone
//
// Nothing here touches React, so the Node tests import it directly.

import { getPlatform, platformLists, hasBackend } from './platform.js'

const DEV_KEY = 'distl.dev.lists'

const text = (key, label, extra = {}) => ({ key, label, type: 'text', ...extra })
const long = (key, label, extra = {}) => ({ key, label, type: 'long', ...extra })

/**
 * What the settings page shows. `fields` are the editable parts of each
 * entry; `choices` fields pick from a fixed set. Lists marked `editor` link
 * to the screen that already edits them.
 */
export const LIST_GROUPS = [
  { id: 'blueprint', title: 'Blueprint' },
  { id: 'clients', title: 'Clients' },
  { id: 'okr', title: 'SEO plan' },
  { id: 'sitemap', title: 'Sitemap' },
  { id: 'planner', title: 'Plans' },
]

export const PLANNER_CHOICES = [
  { value: '', label: 'No plan' },
  { value: 'google_ads', label: 'Plan: Google Ads' },
  { value: 'paid_social', label: 'Plan: Paid social' },
  { value: 'organic_social', label: 'Plan: Organic social' },
  { value: 'email', label: 'Plan: Email' },
]

export const RETAINER_CHOICES = [
  { value: '', label: 'No retainer' },
  { value: 'seo', label: 'SEO' },
  { value: 'google_ads', label: 'Google Ads' },
  { value: 'social_media', label: 'Social media' },
  { value: 'programmatic', label: 'Programmatic' },
  { value: 'email', label: 'Email' },
  { value: 'branding', label: 'Branding' },
  { value: 'web', label: 'Web' },
]

// Lists in mode `labels` show on the settings page as one compact
// "Wording" table: the fixed sets the platform is built around, renamed in
// place. `full` lists get their own card; `editor` entries link to the
// screen that edits them.
export const LISTS = [
  {
    id: 'blueprint.services', group: 'blueprint', mode: 'full', title: 'Services',
    description: 'What Distl sells. The pink line under every Blueprint item, the service picker, and which plan tab a client gets all read from this list.',
    fields: [text('label', 'Name'), text('department', 'Department'), { key: 'planner', label: 'Plan', type: 'choice', choices: PLANNER_CHOICES }, { key: 'retainer', label: 'Retainer', type: 'choice', choices: RETAINER_CHOICES }],
  },
  {
    id: 'blueprint.domains', group: 'blueprint', mode: 'labels', title: 'Blueprint columns',
    fields: [text('name', 'Name'), long('line', 'Line under the name')],
  },
  {
    id: 'blueprint.statuses', group: 'blueprint', mode: 'labels', title: 'Blueprint statuses',
    description: 'The word on every item, and the line the client reads in the legend.',
    fields: [text('label', 'Name'), text('legend', 'Client legend'), long('help', 'Help text')],
  },
  {
    id: 'blueprint.levels', group: 'blueprint', mode: 'labels', title: 'Impact levels',
    fields: [text('label', 'Name')],
  },
  { id: 'blueprint.library', group: 'blueprint', mode: 'editor', title: 'Blueprint library and starting points', description: 'Everything Distl can put on a Blueprint, and the four starting points.', href: '/blueprint/library' },
  {
    id: 'clients.stages', group: 'clients', mode: 'labels', title: 'Client stages',
    fields: [text('label', 'Name'), long('help', 'Help text')],
  },
  {
    id: 'okr.template_categories', group: 'okr', mode: 'full', title: 'Template categories',
    description: 'The groups objective templates sit in. Renaming a category here does not move templates already filed under the old name; they show under it until edited.',
    fields: [text('label', 'Name')],
  },
  {
    id: 'okr.scopes', group: 'okr', mode: 'labels', title: 'Objective scopes',
    fields: [text('label', 'Name')],
  },
  { id: 'okr.templates', group: 'okr', mode: 'editor', title: 'Objective templates and tasks', description: 'The templates and task library objectives start from.', href: '/okr/templates' },
  {
    id: 'sitemap.statuses', group: 'sitemap', mode: 'labels', title: 'Page statuses',
    fields: [text('label', 'Name'), long('description', 'Description')],
  },
  {
    id: 'sitemap.review_cadences', group: 'sitemap', mode: 'labels', title: 'Review cadences',
    fields: [text('label', 'Name')],
  },
  {
    id: 'planner.funnel_stages', group: 'planner', mode: 'labels', title: 'Customer journey stages',
    fields: [text('label', 'Name'), long('hint', 'Hint')],
  },
  {
    id: 'planner.item_statuses', group: 'planner', mode: 'labels', title: 'Campaign and channel statuses',
    fields: [text('label', 'Name')],
  },
  {
    id: 'planner.results', group: 'planner', mode: 'labels', title: 'How a period landed',
    fields: [text('label', 'Team sees'), text('client', 'Client sees')],
  },
]

export const listById = id => LISTS.find(l => l.id === id) || null

// Defaults as each module registered them, for the settings page.
const DEFAULTS = {}

let devOverrides = null
function readDev() {
  if (devOverrides) return devOverrides
  try { devOverrides = JSON.parse(globalThis.localStorage?.getItem(DEV_KEY) || '{}') || {} } catch { devOverrides = {} }
  return devOverrides
}

/** Every saved override, keyed by list id. */
export function overrides() {
  const lists = platformLists()
  if (lists && Object.keys(lists).length) return lists
  return readDev()
}

/**
 * Lay a list's overrides over its defaults. `defaults` is an array of
 * { key, ...fields }. Returns the same shape, in order, with `hidden` set on
 * entries admins hid (kept, so saved records still get their label).
 * Labels lists ignore unknown keys and order; empty strings never replace a
 * default.
 */
export function mergeList(defaults, override, mode = 'labels', fields = null) {
  const items = override?.items && typeof override.items === 'object' ? override.items : {}
  // An empty text never blanks a default; an empty choice ("No planner") is a real answer.
  const choice = new Set((fields || []).filter(f => f.type === 'choice').map(f => f.key))
  const byKey = new Map(defaults.map(d => [d.key, { ...d }]))
  for (const [key, fields] of Object.entries(items)) {
    if (!fields || typeof fields !== 'object') continue
    const base = byKey.get(key)
    if (!base && mode !== 'full') continue
    const next = base ? { ...base } : { key }
    for (const [f, v] of Object.entries(fields)) {
      if (v == null || (v === '' && !choice.has(f))) continue
      next[f] = v
    }
    byKey.set(key, next)
  }
  let keys = [...byKey.keys()]
  if (mode === 'full' && Array.isArray(override?.order)) {
    const ordered = override.order.filter(k => byKey.has(k))
    keys = [...new Set([...ordered, ...keys])]
  }
  return keys.map(k => byKey.get(k))
}

/** mergeList with this page's overrides; records the defaults for /settings. */
export function resolveList(id, defaults) {
  DEFAULTS[id] = defaults
  const list = listById(id)
  return mergeList(defaults, overrides()[id], list?.mode || 'labels', list?.fields)
}

export const listDefaults = id => DEFAULTS[id] || null

/**
 * The overrides to save for a list: only what differs from the defaults,
 * every field of an added entry, and the order for full lists.
 */
export function buildOverride(list, defaults, draft) {
  const byKey = new Map(defaults.map(d => [d.key, d]))
  const items = {}
  for (const row of draft) {
    const base = byKey.get(row.key)
    const fields = {}
    for (const f of list.fields) {
      const v = row[f.key] ?? ''
      if (!base || v !== (base[f.key] ?? '')) fields[f.key] = v
    }
    if (list.mode === 'full' && !!row.hidden !== !!base?.hidden) fields.hidden = !!row.hidden
    if (Object.keys(fields).length) items[row.key] = fields
  }
  const value = { items }
  if (list.mode === 'full') {
    const order = draft.map(r => r.key)
    if (Object.keys(items).length || order.join() !== defaults.map(d => d.key).join()) value.order = order
  }
  return Object.keys(items).length || value.order ? value : null
}

/** Can this user change settings? Admins (Team access); everyone on local mock data. */
export function canEditSettings() {
  const platform = getPlatform()
  if (!platform) return !hasBackend()
  return !!platform.user?.canManageClients
}

/**
 * Save one list's overrides (null resets it) and reload so every app picks
 * the change up. Throws with the server's message when refused.
 */
export async function saveList(id, value) {
  if (hasBackend()) {
    const { savePlatformList } = await import('./platformSettings.js')
    await savePlatformList(id, value, getPlatform()?.user)
  } else {
    const next = { ...readDev() }
    if (value == null) delete next[id]
    else next[id] = value
    try { globalThis.localStorage?.setItem(DEV_KEY, JSON.stringify(next)) } catch { /* private mode */ }
    devOverrides = next
  }
}

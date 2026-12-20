// Onboarding checklists: a simple list of what to do, ticked off as you go.
//
// Two kinds, both built from the process pages (lib/processLibrary.js), so
// a step edited on a page shows up in the next checklist:
//   - 'onboarding': a new client. The General page's onboarding steps, then
//     the set-up steps of each service they're starting on.
//   - 'service': a service added to a client we already have. The General
//     page's "Adding a service" steps, then that service's set-up steps.
//
// A checklist is stored (client_checklists, migration 029) with its kind,
// its services and the items as they were when it started, so editing a
// page later never changes a checklist that's under way. Ticks are kept by
// item id with who ticked it and when.

import { stepsOf } from './miniMarkdown.js'
import { processKeyForService } from './processLibrary.js'

/** The services a checklist can be started for, in the order they're offered. */
export const CHECKLIST_SERVICES = [
  { id: 'seo', label: 'SEO' },
  { id: 'google_ads', label: 'Google Ads' },
  { id: 'paid_social', label: 'Paid social' },
  { id: 'organic_social', label: 'Organic social' },
  { id: 'email', label: 'Email' },
]

export const serviceLabel = id => CHECKLIST_SERVICES.find(s => s.id === id)?.label || id

const sectionBody = (page, id) => page?.sections?.find(s => s.id === id)?.body || ''

/**
 * The groups of steps for a checklist. `pages` is every process page as the
 * app shows it (shipped, with saved edits laid over). Item ids carry their
 * group so the same step in two services stays two ticks.
 */
export function buildChecklistGroups(kind, services = [], pages = []) {
  const byKey = Object.fromEntries(pages.map(p => [p.key, p]))
  const general = byKey.general
  const groups = []
  const add = (prefix, list) => {
    for (const g of list) groups.push({ title: g.title, items: g.items.map(it => ({ id: `${prefix}:${it.id}`, text: it.text })) })
  }

  if (kind === 'onboarding') add('general', stepsOf(sectionBody(general, 'onboarding'), 'Getting started'))
  else add('general', stepsOf(sectionBody(general, 'adding-service'), 'Before you start'))

  for (const id of services) {
    const page = byKey[processKeyForService(id)]
    if (!page) continue
    const steps = stepsOf(sectionBody(page, 'setup'), '')
    // One group per service; a page with its own ### headings keeps them under the service name
    add(id, steps.map(g => ({ ...g, title: g.title ? `${serviceLabel(id)}: ${g.title}` : `${serviceLabel(id)} set-up` })))
  }
  return groups.filter(g => g.items.length)
}

export function checklistTitle(row) {
  if (row.kind === 'onboarding') {
    const list = (row.services || []).map(serviceLabel)
    return list.length ? `New client onboarding: ${list.join(', ')}` : 'New client onboarding'
  }
  return `Adding ${(row.services || []).map(serviceLabel).join(', ') || 'a service'}`
}

/** { done, total, complete } for a stored checklist. */
export function checklistProgress(row) {
  const ids = (row.groups || []).flatMap(g => g.items.map(i => i.id))
  const ticks = row.ticks || {}
  const done = ids.filter(id => ticks[id]).length
  return { done, total: ids.length, complete: ids.length > 0 && done === ids.length }
}

/** A new client_checklists row (not yet saved). */
export function newChecklistRow({ id, clientId, kind, services, pages, actor }) {
  return {
    id,
    client_id: clientId,
    kind,
    services,
    groups: buildChecklistGroups(kind, services, pages),
    ticks: {},
    started_by: actor?.name || null,
  }
}

/**
 * A checklist drawn as lines of stages, one line per service (plus the
 * getting started line): each group is a stage, grouped by the service in
 * its item ids. A stage carries its done count; a line carries the stage
 * it's up to (the first not finished) and the next step to tick.
 */
export function checklistLines(row) {
  const ticks = row.ticks || {}
  const lines = []
  for (const g of row.groups || []) {
    const key = g.items[0]?.id.split(':')[0] || 'general'
    let line = lines.find(l => l.key === key)
    if (!line) {
      line = { key, label: key === 'general' ? (row.kind === 'onboarding' ? 'Getting started' : 'Before you start') : serviceLabel(key), stages: [] }
      lines.push(line)
    }
    const prefix = `${line.label}: `
    const title = key !== 'general' && g.title.startsWith(prefix) ? g.title.slice(prefix.length) : g.title
    const done = g.items.filter(i => ticks[i.id]).length
    line.stages.push({ title, items: g.items, done, total: g.items.length, complete: done === g.items.length })
  }
  for (const line of lines) {
    line.done = line.stages.reduce((n, s) => n + s.done, 0)
    line.total = line.stages.reduce((n, s) => n + s.total, 0)
    line.current = line.stages.findIndex(s => !s.complete)
    if (line.current < 0) line.current = line.stages.length
    line.next = null
    for (const s of line.stages) {
      const item = s.items.find(i => !ticks[i.id])
      if (item) { line.next = { ...item, stage: s.title }; break }
    }
  }
  return lines
}

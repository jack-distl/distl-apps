// Mock Blueprint data for `pnpm dev` (no WordPress). The library comes
// straight from blueprintLibrary.js with stable ids; two clients and one
// prospect get boards. Every other client has no board until the first
// write, like the real thing. The hooks mutate these objects in place so a
// change survives navigating away and back, the way mockPlans does.

import { LIBRARY, STARTING_POINTS, libraryByKey } from './blueprintLibrary.js'

const iso = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 1, 0, 0)).toISOString()

export const mockLibrary = LIBRARY.map(({ key, ...e }, i) => ({
  id: `lib-${key}`,
  ...e,
  tags: e.tags || [],
  sort_order: i,
  is_active: true,
  created_at: iso(2026, 1, 5),
  updated_at: iso(2026, 1, 5),
}))

export const mockTemplates = STARTING_POINTS.map((t, i) => ({
  id: `tpl-${t.key}`,
  name: t.name,
  description: t.description,
  sort_order: i,
  is_active: true,
  created_at: iso(2026, 1, 5),
}))

export const mockTemplateElements = STARTING_POINTS.flatMap(t =>
  t.elements.map((ref, j) => {
    const r = typeof ref === 'string' ? { key: ref } : ref
    return {
      id: `tpe-${t.key}-${r.key}`,
      template_id: `tpl-${t.key}`,
      library_id: `lib-${r.key}`,
      default_status: r.status || 'grey',
      default_next_up: !!r.next_up,
      sort_order: j,
    }
  })
)

/** A board item copied from the library, with stable ids for the mock store. */
function el(clientId, key, { status = 'grey', next_up = false, impact, sort = 0, why } = {}) {
  const lib = libraryByKey(key)
  return {
    id: `bpe-${clientId}-${key}`,
    blueprint_id: `bp-${clientId}`,
    library_id: `lib-${key}`,
    domain: lib.domain,
    kind: lib.kind,
    service: lib.service,
    title: lib.title,
    what: lib.what,
    why: why || lib.why,
    includes: lib.includes,
    status,
    next_up,
    impact: impact || lib.impact,
    sort_order: sort,
    created_at: iso(2026, 2, 3),
    updated_at: iso(2026, 2, 3),
  }
}

const actor = { actor_id: 1, actor_name: 'Jack Headford' }
function log(clientId, n, kind, at, { element = null, from = null, to = null, note = null } = {}) {
  return {
    id: `log-${clientId}-${n}`,
    blueprint_id: `bp-${clientId}`,
    element_id: element?.id ?? null,
    element_title: element?.title ?? null,
    domain: element?.domain ?? null,
    kind,
    from_value: from,
    to_value: to,
    note,
    ...actor,
    created_at: at,
  }
}

/** An internal note on a board. */
function note(clientId, n, at, body, by = actor) {
  return { id: `note-${clientId}-${n}`, blueprint_id: `bp-${clientId}`, body, ...by, created_at: at, updated_at: at }
}

// Acme Construction: a builder a year in. Brand and site done, SEO the focus,
// social and email sequenced for later.
const acme = (() => {
  const elements = [
    el('1', 'local', { status: 'green', sort: 0 }),
    el('1', 'seo', { status: 'amber', next_up: true, sort: 1, why: 'Acme ranks for its name but not for custom homes or renovations in the northern suburbs, where the margin is. That is the gap the retainer is closing.' }),
    el('1', 'geo', { status: 'amber', sort: 2 }),
    el('1', 'google_ads', { status: 'green', sort: 0 }),
    el('1', 'paid_social', { status: 'grey', sort: 1 }),
    el('1', 'brand_strategy', { status: 'green', sort: 0 }),
    el('1', 'brand_identity', { status: 'green', sort: 1 }),
    el('1', 'modular_site', { status: 'green', sort: 0 }),
    el('1', 'web_support', { status: 'amber', sort: 1 }),
    el('1', 'organic_social', { status: 'grey', next_up: true, sort: 0 }),
    el('1', 'content', { status: 'grey', sort: 1 }),
    el('1', 'email', { status: 'grey', sort: 2, impact: 'low' }),
  ]
  const byKey = k => elements.find(e => e.id === `bpe-1-${k}`)
  const logRows = [
    log('1', 1, 'created', iso(2025, 11, 4)),
    ...elements.map((e, i) => log('1', 10 + i, 'added', iso(2025, 11, 4), { element: e })),
    log('1', 30, 'snapshot', iso(2025, 11, 6), { to: 'Proposal, Nov 2025' }),
    log('1', 31, 'stage', iso(2025, 11, 20), { from: 'prospect', to: 'active' }),
    log('1', 32, 'status', iso(2026, 1, 15), { element: byKey('brand_strategy'), from: 'grey', to: 'amber' }),
    log('1', 33, 'status', iso(2026, 2, 27), { element: byKey('brand_strategy'), from: 'amber', to: 'green' }),
    log('1', 34, 'status', iso(2026, 3, 3), { element: byKey('brand_identity'), from: 'grey', to: 'amber' }),
    log('1', 35, 'status', iso(2026, 4, 22), { element: byKey('brand_identity'), from: 'amber', to: 'green' }),
    log('1', 36, 'status', iso(2026, 5, 6), { element: byKey('modular_site'), from: 'grey', to: 'amber' }),
    log('1', 37, 'status', iso(2026, 7, 1), { element: byKey('modular_site'), from: 'amber', to: 'green' }),
    log('1', 38, 'status', iso(2026, 7, 1), { element: byKey('local'), from: 'grey', to: 'green' }),
    log('1', 39, 'status', iso(2026, 7, 8), { element: byKey('seo'), from: 'grey', to: 'amber' }),
    log('1', 40, 'next_up', iso(2026, 7, 8), { element: byKey('seo'), from: '0', to: '1' }),
    log('1', 41, 'note', iso(2026, 8, 12), { note: 'Quarterly review: the site is live and the brand landed well with the sales team. Search is the focus for the next six months.' }),
    log('1', 42, 'next_up', iso(2026, 9, 1), { element: byKey('organic_social'), from: '0', to: '1' }),
  ]
  const attachments = [
    { id: 'att-1-1', element_id: 'bpe-1-brand_identity', kind: 'link', title: 'Brand style guide (Figma)', url: 'https://www.figma.com/', thumb_url: null, media_id: null, mime: null, size: null, sort_order: 0, created_at: iso(2026, 4, 22) },
    { id: 'att-1-2', element_id: 'bpe-1-modular_site', kind: 'link', title: 'Live site', url: 'https://example.com.au/', thumb_url: null, media_id: null, mime: null, size: null, sort_order: 0, created_at: iso(2026, 7, 1) },
  ]
  const blueprint = { id: 'bp-1', client_id: '1', template_id: 'tpl-builder', goal: 'The go-to custom home builder for Perth’s northern suburbs', summary: 'The brand and website are on track and pulling their weight. The next twelve months are about being found for the searches that bring enquiries, then keeping those people warm.', created_at: iso(2025, 11, 4), updated_at: iso(2026, 9, 1) }
  const proposalElements = elements.map(e => ({ ...e, status: 'grey', next_up: ['brand_strategy', 'brand_identity'].some(k => e.id === `bpe-1-${k}`) }))
  const snapshots = [
    { id: 'snap-1-1', blueprint_id: 'bp-1', label: 'Proposal, Nov 2025', element_count: elements.length, ...actor, created_at: iso(2025, 11, 6) },
  ]
  const snapshotData = {
    'snap-1-1': { version: 1, taken_at: iso(2025, 11, 6), goal: blueprint.goal, summary: 'Everything starts with the brand and the site; search and social follow once there is something worth sending people to.', elements: proposalElements.map(e => ({ ...e, attachments: [] })) },
  }
  const notes = [
    note('1', 1, iso(2026, 9, 2), 'Social needs a content plan before it goes live. Talk to the studio about a shoot day in October.', { actor_id: 2, actor_name: 'Priya Shah' }),
    note('1', 2, iso(2026, 3, 10), 'Owner is time-poor; keep reviews to 45 minutes.'),
  ]
  return { blueprint, elements, attachments, log: logRows, snapshots, snapshotData, notes }
})()

// Swan River Brewing: hospitality, an online store on the way.
const swan = (() => {
  const elements = [
    el('2', 'local', { status: 'green', sort: 0 }),
    el('2', 'seo', { status: 'amber', sort: 1 }),
    el('2', 'paid_social', { status: 'amber', next_up: true, sort: 0 }),
    el('2', 'brand_identity', { status: 'green', sort: 0 }),
    el('2', 'brand_theming', { status: 'amber', sort: 1 }),
    el('2', 'ecommerce', { status: 'grey', next_up: true, sort: 0 }),
    el('2', 'organic_social', { status: 'green', sort: 0 }),
    el('2', 'email', { status: 'grey', sort: 1 }),
  ]
  const byKey = k => elements.find(e => e.id === `bpe-2-${k}`)
  const logRows = [
    log('2', 1, 'created', iso(2026, 2, 10)),
    ...elements.map((e, i) => log('2', 10 + i, 'added', iso(2026, 2, 10), { element: e })),
    log('2', 30, 'status', iso(2026, 3, 2), { element: byKey('organic_social'), from: 'grey', to: 'green' }),
    log('2', 31, 'status', iso(2026, 5, 18), { element: byKey('paid_social'), from: 'grey', to: 'amber' }),
    log('2', 32, 'next_up', iso(2026, 8, 3), { element: byKey('ecommerce'), from: '0', to: '1' }),
    log('2', 33, 'note', iso(2026, 8, 3), { note: 'The online store is next: the range is ready and the brand work carries straight across.' }),
  ]
  const blueprint = { id: 'bp-2', client_id: '2', template_id: 'tpl-hospitality', goal: 'Perth’s best-known independent brewery, in venues and online', summary: '', created_at: iso(2026, 2, 10), updated_at: iso(2026, 8, 3) }
  return { blueprint, elements, attachments: [], log: logRows, snapshots: [], snapshotData: {}, notes: [] }
})()

// Hale & Verge Homes: a prospect. The proposal board, nothing started.
const hale = (() => {
  const elements = [
    el('6', 'seo', { status: 'grey', sort: 0 }),
    el('6', 'local', { status: 'grey', sort: 1 }),
    el('6', 'google_ads', { status: 'grey', sort: 0 }),
    el('6', 'brand_strategy', { status: 'grey', next_up: true, sort: 0 }),
    el('6', 'brand_identity', { status: 'grey', next_up: true, sort: 1 }),
    el('6', 'modular_site', { status: 'grey', next_up: true, sort: 0 }),
    el('6', 'organic_social', { status: 'amber', sort: 0, why: 'Hale & Verge already posts weekly and it looks good. It needs a plan behind it and a reason for people to follow, not more volume.' }),
    el('6', 'email', { status: 'grey', sort: 1 }),
  ]
  const logRows = [
    log('6', 1, 'created', iso(2026, 9, 14)),
    ...elements.map((e, i) => log('6', 10 + i, 'added', iso(2026, 9, 14), { element: e })),
  ]
  const notes = [note('6', 1, iso(2026, 9, 12), 'Met Sam and Priya 12 Sep. Budget conversation still to come.')]
  const blueprint = { id: 'bp-6', client_id: '6', template_id: 'tpl-builder', goal: 'A tier one custom home builder in Perth', summary: 'Three moves first: know why you, look the part, and a site that turns that into enquiries. Search and paid media follow once there is something worth sending people to.', created_at: iso(2026, 9, 14), updated_at: iso(2026, 9, 14) }
  return { blueprint, elements, attachments: [], log: logRows, snapshots: [], snapshotData: {}, notes }
})()

export const mockBlueprints = { '1': acme, '2': swan, '6': hale }

/** The mock board for a client, or null while nobody has written to it. */
export function mockBoardIfAny(clientId) {
  return mockBlueprints[clientId] || null
}

/** The mock board for a client, created empty on its first write like the real thing. */
export function mockBoardFor(clientId, blueprint = null) {
  if (!mockBlueprints[clientId]) {
    const now = new Date().toISOString()
    mockBlueprints[clientId] = {
      blueprint: { id: `bp-${clientId}`, client_id: clientId, template_id: null, goal: '', summary: '', created_at: now, updated_at: now, ...(blueprint || {}) },
      elements: [],
      attachments: [],
      log: [],
      snapshots: [],
      snapshotData: {},
      notes: [],
    }
  }
  return mockBlueprints[clientId]
}

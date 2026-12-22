// The Example: Saltbrook Homes, a made-up Perth custom home builder, two
// years into working with Distl (a proposal in October 2024, signed in
// November, running to September 2026). It exists so anyone can see what the
// platform looks like when the work is going well: every service on the
// Blueprint and its journey, eight SEO plan periods reviewed quarter by
// quarter in the Sitemap, the Google Ads, paid social, organic social and
// email plans, and Results pulling it all together.
//
// Written once, here, as the platform's own table rows. `pnpm build` exports
// it to build/example-client.json (scripts/export-example-client.mjs) and
// Distl_Platform_Example writes it through the same query layer the app uses,
// so it passes the same checks as anything the team types. Ids are fixed
// UUIDs derived from a name, so the file is stable from build to build and
// CI's stale-build check covers it. Library items and the starting point are
// matched by title and name on install, because their ids differ per site.
//
// Numbers are made up but hang together: the SEO clicks and rankings come
// from keyword positions improving review by review, the plans' results
// follow from their targets and actuals, and the Blueprint's statuses follow
// its journey. Change the story here and bump EXAMPLE_VERSION: a site with
// the Example replaces it on the next update.

import { libraryByKey, STARTING_POINTS } from './blueprintLibrary.js'
import { snapshotFromBoard, elementKind } from './blueprint.js'
import { TASK_LIBRARY } from './taskLibrary.js'
import { DEFAULT_PAGE_TEMPLATES, DEFAULT_PLAN_VERSION_NAME, DEFAULT_MENUS } from './sitemap/defaults.js'
import { periodLabel } from './sitemap/perf.js'

export const EXAMPLE_VERSION = 1

export const EXAMPLE_NAME = 'Saltbrook Homes'
const DOMAIN = 'www.saltbrookhomes.example'
const SITE = `https://${DOMAIN}`
const ACTOR = { actor_id: null, actor_name: 'Distl' }

// ─── Ids and dates ───────────────────────────────────────────

// cyrb128: four 32-bit hashes of a string. Enough to make stable,
// well-spread UUIDs for a few thousand rows.
function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i)
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067)
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233)
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213)
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179)
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067)
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233)
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213)
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179)
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0]
}

/** A fixed UUID for a name: the same name always gives the same id. */
export function exampleId(name) {
  const hex = cyrb128(`distl-example:${name}`).map(n => n.toString(16).padStart(8, '0')).join('')
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

export const EXAMPLE_CLIENT_ID = exampleId('client')

const pad = n => String(n).padStart(2, '0')
/** A moment in Perth working hours (UTC+8), written as UTC. */
const at = (y, m, d, hour = 2, minute = 0) => `${y}-${pad(m)}-${pad(d)}T${pad(hour)}:${pad(minute)}:00+00:00`
const firstOfMonth = (y, m) => `${y}-${pad(m)}-01`

/** Small, stable wobble for a name, in [-1, 1]. */
const wobble = name => (cyrb128(`wobble:${name}`)[0] / 0xffffffff) * 2 - 1
const round1 = n => Math.round(n * 10) / 10

// ─── The client ──────────────────────────────────────────────

function clientRows() {
  const client = {
    id: EXAMPLE_CLIENT_ID,
    name: EXAMPLE_NAME,
    abbreviation: 'SBH',
    is_active: true,
    stage: 'active',
    is_example: true,
    created_at: at(2024, 10, 2),
    updated_at: at(2026, 9, 15),
  }
  const retainer = (service_type, monthly_amount, since) => ({
    id: exampleId(`retainer:${service_type}`),
    client_id: EXAMPLE_CLIENT_ID,
    service_type,
    monthly_amount,
    created_at: since,
    updated_at: since,
  })
  return {
    clients: [client],
    client_retainers: [
      retainer('seo', 4500, at(2025, 1, 6)),
      retainer('google_ads', 1800, at(2025, 4, 1)),
      retainer('social_media', 2400, at(2025, 1, 6)),
      retainer('email', 1100, at(2025, 10, 1)),
    ],
  }
}

// ─── The Blueprint ───────────────────────────────────────────

const BLUEPRINT_ID = exampleId('blueprint')

const GOAL = 'Be the builder Perth families choose for a custom home, with the order book full a year ahead.'

const SUMMARY_PROPOSAL = 'A builder with a great name among past clients and almost no presence anywhere else. The homes sell themselves once people see them, but the brand, the website and Google do not show them yet, so new work still depends on referrals and the home show.\n\nFirst: a brand that looks like the homes, and a website that shows them off. Then being found by the families searching for a builder right now.'

const SUMMARY_YEAR_ONE = 'One year in. The brand, the website and the signs on the utes are on track, and Google now brings in more enquiries than referrals do. The ads fill the months search does not.\n\nNext: stay in touch with past clients and the families not ready to build yet, through email and guides worth reading.'

const SUMMARY_NOW = 'Two years in. The brand, the website and the street presence are doing their job, search is the biggest source of enquiries, and the ads keep the quieter months full. The order book runs to the middle of next year.\n\nThe next moves: be the builder AI tools recommend, and a portal so owners can follow their build without chasing the site supervisor.'

// Tailored copy on two cards: the next moves say why for this client.
const TAILORED = {
  app_dev: {
    why: 'Owners told us the thing they wanted most was to see how their build is going without ringing the site supervisor. A portal with the photos, the stage and the next milestone does that, and gives the office back hours every week.',
  },
  geo: {
    why: 'Families now ask ChatGPT and Google’s AI which builder to use before they search. Saltbrook ranks well on Google, but the AI answers still name the volume builders. The reviews, the project pages and the cost guide are already there to change that.',
  },
}

// Every item on the board, where it sits on the proposal, and its journey.
// Events are [date, change]: a status ('green' | 'amber' | 'grey'), or
// 'next' / 'not next' for the Next move flag.
const BOARD = [
  { key: 'seo', status: 'amber', events: [[at(2025, 7, 14), 'green']] },
  { key: 'local', status: 'amber', events: [[at(2025, 9, 8), 'green']] },
  { key: 'geo', added: at(2026, 2, 2), status: 'amber', events: [[at(2026, 2, 2, 3), 'next']] },
  { key: 'google_ads', status: 'grey', events: [[at(2025, 4, 1), 'amber'], [at(2025, 7, 7), 'green'], [at(2026, 4, 13), 'amber'], [at(2026, 6, 1), 'green']] },
  { key: 'paid_social', status: 'grey', events: [[at(2025, 7, 1), 'amber'], [at(2026, 1, 19), 'green']] },
  { key: 'chatgpt_ads', added: at(2026, 7, 6), status: 'grey', events: [] },
  { key: 'brand_strategy', status: 'amber', next: true, events: [[at(2024, 12, 16), 'green'], [at(2024, 12, 16, 3), 'not next']] },
  { key: 'brand_identity', status: 'amber', next: true, events: [[at(2025, 2, 24), 'green'], [at(2025, 2, 24, 3), 'not next']] },
  { key: 'brand_theming', status: 'grey', events: [[at(2025, 2, 24, 4), 'amber'], [at(2025, 3, 17), 'green']] },
  { key: 'design_support', status: 'grey', events: [[at(2025, 11, 3), 'green']] },
  { key: 'physical_brand', status: 'grey', events: [[at(2025, 4, 1, 3), 'amber'], [at(2025, 4, 1, 4), 'next'], [at(2025, 6, 23), 'green'], [at(2025, 6, 23, 3), 'not next']] },
  { key: 'brand_book', status: 'grey', events: [[at(2025, 3, 17, 3), 'amber'], [at(2025, 3, 31), 'green']] },
  { key: 'photo_video', status: 'amber', events: [[at(2025, 3, 10), 'green']] },
  { key: 'showcase_site', status: 'amber', next: true, events: [[at(2025, 4, 8), 'green'], [at(2025, 4, 8, 3), 'not next']] },
  { key: 'web_support', status: 'grey', events: [[at(2025, 4, 8, 4), 'green']] },
  { key: 'app_dev', added: at(2026, 7, 6), status: 'amber', events: [[at(2026, 7, 6, 3), 'next']] },
  { key: 'organic_social', status: 'amber', events: [[at(2025, 8, 4), 'green']] },
  { key: 'email', status: 'grey', events: [[at(2025, 10, 1), 'amber'], [at(2026, 1, 12), 'green']] },
  { key: 'content', status: 'grey', events: [[at(2025, 10, 1, 3), 'amber'], [at(2026, 3, 16), 'green']] },
]

const PROPOSED = at(2024, 10, 2, 1)

// Notes the client reads in the journey (blueprint_log, kind 'note') and
// the team's own notes (blueprint_notes).
const CLIENT_NOTES = [
  [at(2024, 11, 4, 3), 'Welcome aboard. First up is the brand workshop on 14 November, then the new look and the website.'],
  [at(2025, 4, 9), 'The new website is live. Every build has its own page, with the photos from the March shoot.'],
  [at(2025, 6, 23, 4), 'The new signs are on all four utes and every site board, so the brand people see on the street matches the website.'],
  [at(2025, 10, 20, 3), 'One year in: enquiries from Google, search and ads together, are up from about 6 a month to 30, and the order book is full to August next year.'],
  [at(2026, 3, 16, 3), 'The cost guide is now the most visited page on the site after the home page, and the enquiries it brings in are the best qualified we see.'],
  [at(2026, 9, 15, 3), 'Two years in: 41 homes signed since we started, and more than half of those families found Saltbrook on Google first.'],
]

const TEAM_NOTES = [
  [at(2024, 10, 2, 5), 'Referred by their accountant. Two owners: one runs sales, the other runs the sites. They decide together, so book both into every review.'],
  [at(2025, 6, 30), 'Paid social: keep to Facebook and Instagram. They sell to families in their thirties and forties, and a LinkedIn test in May brought nothing worth following up.'],
  [at(2025, 10, 20, 5), 'Annual review went well. They want to hold the ads budget over summer rather than raise it, and put the extra into content instead.'],
  [at(2026, 7, 6, 5), 'Portal: scope it in August with the site supervisor. Budget conversation after the September review.'],
]

const SNAPSHOTS = [
  { at: at(2024, 10, 15), label: 'Proposal, Oct 2024', summary: SUMMARY_PROPOSAL },
  { at: at(2025, 10, 20), label: 'Review, Oct 2025', summary: SUMMARY_YEAR_ONE },
  { at: at(2026, 9, 15), label: 'Review, Sep 2026', summary: SUMMARY_NOW },
]

function elementFor(item, sortOrder) {
  const lib = libraryByKey(item.key)
  if (!lib) throw new Error(`exampleClient: no library item "${item.key}"`)
  const added = item.added || PROPOSED
  return {
    id: exampleId(`element:${item.key}`),
    blueprint_id: BLUEPRINT_ID,
    library_id: null,
    domain: lib.domain,
    kind: elementKind(lib),
    service: lib.service || null,
    title: lib.title,
    what: lib.what || '',
    why: TAILORED[item.key]?.why ?? (lib.why || ''),
    includes: lib.includes || '',
    status: item.status,
    next_up: !!item.next,
    impact: lib.impact || 'medium',
    sort_order: sortOrder,
    created_at: added,
    updated_at: added,
  }
}

/** The board as it stood at a moment: the items added by then, each with its status and flag. */
function boardAt(elements, when) {
  return elements
    .filter(el => el.created_at <= when)
    .map(el => {
      const item = BOARD.find(b => exampleId(`element:${b.key}`) === el.id)
      let status = item.status
      let next = !!item.next
      for (const [date, change] of item.events) {
        if (date > when) break
        if (change === 'next') next = true
        else if (change === 'not next') next = false
        else status = change
      }
      return { ...el, status, next_up: next }
    })
}

function blueprintRows() {
  const perDomain = {}
  const elements = BOARD.map(item => {
    const domain = libraryByKey(item.key).domain
    const n = perDomain[domain] || 0
    perDomain[domain] = n + 1
    return elementFor(item, n)
  })
  const byKey = Object.fromEntries(BOARD.map((b, i) => [b.key, elements[i]]))

  // Today's board: every event applied.
  const final = boardAt(elements, '9999')
  for (const el of final) {
    const item = BOARD.find(b => exampleId(`element:${b.key}`) === el.id)
    const last = item.events.length ? item.events[item.events.length - 1][0] : el.created_at
    Object.assign(el, { updated_at: last > el.updated_at ? last : el.updated_at })
  }

  const log = []
  const push = (kind, created_at, fields = {}) => {
    log.push({
      id: exampleId(`log:${log.length}`),
      blueprint_id: BLUEPRINT_ID,
      element_id: null,
      element_title: null,
      domain: null,
      kind,
      from_value: null,
      to_value: null,
      note: null,
      ...ACTOR,
      created_at,
      ...fields,
    })
  }
  const about = el => ({ element_id: el.id, element_title: el.title, domain: el.domain })

  push('created', at(2024, 10, 2, 0, 55))
  BOARD.forEach((item, i) => {
    const el = byKey[item.key]
    const added = item.added || at(2024, 10, 2, 1, i)
    push('added', added, about(el))
    if (item.next) push('next_up', at(2024, 10, 2, 2, i), { ...about(el), from_value: '0', to_value: '1' })
    let status = item.status
    for (const [date, change] of item.events) {
      if (change === 'next') push('next_up', date, { ...about(el), from_value: '0', to_value: '1' })
      else if (change === 'not next') push('next_up', date, { ...about(el), from_value: '1', to_value: '0' })
      else { push('status', date, { ...about(el), from_value: status, to_value: change }); status = change }
    }
  })
  push('stage', at(2024, 11, 4, 2), { from_value: 'prospect', to_value: 'active' })
  for (const [date, body] of CLIENT_NOTES) push('note', date, { note: body })

  const snapshots = SNAPSHOTS.map((s, i) => {
    const els = boardAt(elements, s.at).map(el => ({ ...el, updated_at: el.updated_at > s.at ? s.at : el.updated_at }))
    const snap = snapshotFromBoard({ goal: GOAL, summary: s.summary }, els, [])
    snap.taken_at = s.at
    push('snapshot', s.at, { to_value: s.label })
    return {
      id: exampleId(`snapshot:${i}`),
      blueprint_id: BLUEPRINT_ID,
      label: s.label,
      element_count: els.length,
      snapshot: snap,
      ...ACTOR,
      created_at: s.at,
    }
  })

  log.sort((a, b) => a.created_at.localeCompare(b.created_at))
  log.forEach((row, i) => { row.id = exampleId(`log:${i}`) })

  const notes = TEAM_NOTES.map(([date, body], i) => ({
    id: exampleId(`note:${i}`),
    blueprint_id: BLUEPRINT_ID,
    body,
    ...ACTOR,
    created_at: date,
    updated_at: date,
  }))

  return {
    blueprints: [{ id: BLUEPRINT_ID, client_id: EXAMPLE_CLIENT_ID, template_id: null, goal: GOAL, summary: SUMMARY_NOW, created_at: at(2024, 10, 2, 0, 55), updated_at: at(2026, 9, 15) }],
    blueprint_elements: final,
    blueprint_log: log,
    blueprint_snapshots: snapshots,
    blueprint_notes: notes,
    // Matched on install: each element's library item by its title, the
    // board's starting point by name.
    libraryTitles: Object.fromEntries(final.map(el => [el.id, el.title])),
    startingPoint: STARTING_POINTS.find(s => s.key === 'builder')?.name || null,
  }
}

// ─── The Sitemap ─────────────────────────────────────────────

const SITEMAP_ID = exampleId('sitemap')

// Quarterly reviews in the Sitemap, one per SEO plan period that has closed
// and been reported. July to September 2026 is still running, so its
// numbers are still to come.
const REVIEWS = [
  [2025, 1], [2025, 4], [2025, 7], [2025, 10], [2026, 1], [2026, 4],
].map(([y, m], i) => ({
  index: i,
  id: exampleId(`review:${i}`),
  start: firstOfMonth(y, m),
  end: firstOfMonth(y, m + 2),
  name: periodLabel(firstOfMonth(y, m), firstOfMonth(y, m + 2)),
  // Reported a fortnight after the quarter closes.
  created_at: at(m + 3 > 12 ? y + 1 : y, ((m + 2) % 12) + 1, 14),
}))

// The site Distl built, as the Sitemap holds it: [url, name, status,
// template, options]. `from` is the first review with numbers for the page
// (the old site's pages from the first, the new site's from its launch in
// April 2025, later pages from the quarter they went live). Keywords are
// [keyword, monthly searches, position in its first review, where it
// settles]; the first is the page's primary keyword.
const T7 = {
  code: 'T7', name: 'Project',
  description: 'One build, told through its photos. The brief, the block, what we built and what the owners said.',
  blocks: [
    [{ t: 'Full-width gallery', c: 'hero' }],
    [{ t: 'The brief' }, { t: 'The block' }],
    [{ t: 'Photo grid', c: 'tall' }],
    [{ t: 'Owners’ words' }],
    [{ t: 'Start your build CTA', c: 'cta' }],
  ],
}

const PAGES = [
  ['/', 'Home', 'keep', 'T1', { from: 0, h1: 'Custom homes, built around the way you live', meta: 'Perth custom home builder. Single and double storey homes, knockdown rebuilds and renovations, designed around your family and your block.', kws: [['home builders perth', 2900, 38, 6], ['custom home builders perth', 1300, 24, 2], ['saltbrook homes', 90, 1, 1]] }],
  ['/custom-homes/', 'Custom homes', 'keep', 'T2', { from: 0, priority: true, h1: 'Custom homes in Perth', meta: 'A home designed for your family and built on your block. See our single storey, double storey and narrow-lot homes.', kws: [['custom home builder perth', 1600, 31, 2], ['custom homes perth', 880, 27, 3]] }],
  ['/custom-homes/single-storey/', 'Single-storey homes', 'add', 'T3', { from: 1, h1: 'Single-storey custom homes', kws: [['single storey home designs perth', 720, 44, 5], ['single storey homes perth', 590, 39, 4]] }],
  ['/custom-homes/double-storey/', 'Double-storey homes', 'keep', 'T3', { from: 0, h1: 'Double-storey custom homes', kws: [['double storey home builders perth', 880, 29, 3], ['double storey homes perth', 720, 33, 5]] }],
  ['/custom-homes/narrow-lot/', 'Narrow-lot homes', 'add', 'T3', { from: 1, h1: 'Homes for narrow blocks', kws: [['narrow lot home designs perth', 590, 41, 3], ['narrow block homes perth', 260, 36, 2]] }],
  ['/custom-homes/sloping-blocks/', 'Homes for sloping blocks', 'add', 'T3', { from: 3, h1: 'Homes for sloping blocks', kws: [['sloping block builders perth', 320, 34, 2], ['split level homes perth', 210, 40, 6]] }],
  ['/knockdown-rebuild/', 'Knockdown rebuild', 'add', 'T2', { from: 1, priority: true, h1: 'Knockdown rebuild in Perth', meta: 'Love the street, not the house? We take care of the demolition, the design and the build, with one fixed price.', kws: [['knockdown rebuild perth', 1900, 47, 2], ['knock down rebuild perth', 880, 45, 3], ['demolish and rebuild perth', 170, 38, 4]] }],
  ['/renovations-extensions/', 'Renovations and extensions', 'keep', 'T2', { from: 0, h1: 'Renovations and extensions', kws: [['home extensions perth', 1300, 26, 7], ['renovation builders perth', 480, 22, 6]] }],
  ['/renovations-extensions/second-storey-additions/', 'Second-storey additions', 'opportunity', 'T3', { kws: [['second storey additions perth', 390]] }],
  ['/our-work/', 'Our work', 'keep', 'T2', { from: 0, priority: true, h1: 'Homes we have built', kws: [['luxury home builders perth', 1000, 36, 5]] }],
  ['/our-work/cottesloe-coastal-home/', 'Cottesloe coastal home', 'add', 'T7', { from: 1, kws: [['coastal home design perth', 170, 30, 3]] }],
  ['/our-work/mount-lawley-character-rebuild/', 'Mount Lawley character rebuild', 'add', 'T7', { from: 1, kws: [['character home rebuild perth', 90, 22, 2]] }],
  ['/our-work/applecross-family-home/', 'Applecross family home', 'add', 'T7', { from: 1, kws: [['family home builders perth', 320, 35, 4]] }],
  ['/our-work/scarborough-narrow-lot-home/', 'Scarborough narrow-lot home', 'add', 'T7', { from: 4 }],
  ['/areas/', 'Where we build', 'add', 'T2', { from: 2 }],
  ['/areas/western-suburbs/', 'Western suburbs', 'add', 'T3', { from: 2, kws: [['home builders western suburbs perth', 260, 28, 2], ['custom home builder cottesloe', 110, 19, 1]] }],
  ['/areas/northern-beaches/', 'Northern beaches', 'add', 'T3', { from: 2, kws: [['home builders northern suburbs perth', 390, 33, 4], ['custom home builder scarborough', 90, 21, 2]] }],
  ['/areas/riverside-suburbs/', 'Riverside suburbs', 'add', 'T3', { from: 2, kws: [['home builders applecross', 140, 24, 2], ['custom home builder south perth', 110, 27, 3]] }],
  ['/areas/perth-hills/', 'Perth Hills', 'add', 'T3', { from: 4, kws: [['home builders perth hills', 320, 31, 5]] }],
  ['/how-we-build/', 'How we build', 'keep', 'T4', { from: 0, h1: 'How we build: from the first coffee to the keys', kws: [['custom home building process', 210, 27, 3]] }],
  ['/building-costs/', 'What it costs to build', 'add', 'T4', { from: 3, h1: 'What it costs to build a custom home in Perth', kws: [['cost to build a house perth', 1600, 29, 3], ['custom home cost perth', 320, 25, 2]] }],
  ['/display-home/', 'Display home', 'add', 'T4', { kws: [['display homes perth', 2400]] }],
  ['/reviews/', 'Reviews', 'add', 'T4', { from: 1, kws: [['saltbrook homes reviews', 50, 3, 1]] }],
  ['/team/', 'Our team', 'add', 'T5', { from: 3 }],
  ['/about/', 'About us', 'functional', 'T4', { from: 0 }],
  ['/contact/', 'Contact', 'functional', 'T6', { from: 0 }],
  ['/client-portal/', 'Client portal', 'opportunity', 'T4', {}],
  ['/blog/', 'News and guides', 'keep', 'T2', { from: 0 }],
  ['/blog/knockdown-rebuild-costs-perth/', 'What a knockdown rebuild costs in Perth', 'add', 'T4', { from: 3, post: true, kws: [['knockdown rebuild cost perth', 720, 26, 2]] }],
  ['/blog/choosing-a-custom-home-builder/', 'How to choose a custom home builder', 'add', 'T4', { from: 5, post: true, kws: [['how to choose a home builder', 260, 18, 4]] }],
  ['/blog/building-on-a-sloping-block/', 'Building on a sloping block', 'add', 'T4', { from: 5, post: true, kws: [['building on a sloping block perth', 140, 15, 3]] }],
  ['/blog/single-vs-double-storey/', 'Single or double storey?', 'add', 'T4', { from: 5, post: true, kws: [['single vs double storey', 210, 21, 6]] }],
  ['/privacy-policy/', 'Privacy policy', 'functional', 'T4', { from: 0 }],
]

// Clicks per 100 searches by ranking, and the share of searches a page is
// shown for. Rough, but the shape real Search Console exports have.
const ctr = pos => pos <= 1 ? 0.25 : pos <= 2 ? 0.14 : pos <= 3 ? 0.09 : pos <= 5 ? 0.06 : pos <= 10 ? 0.03 : pos <= 20 ? 0.008 : 0.002
const shown = pos => pos <= 3 ? 0.95 : pos <= 10 ? 0.85 : pos <= 20 ? 0.45 : pos <= 30 ? 0.2 : pos <= 50 ? 0.08 : 0.02
// Pages without a tracked keyword (contact, about, the blog index) grow with the site.
const SITE_GROWTH = [1, 1.3, 1.7, 2.1, 2.5, 2.9]
const PLAIN_CLICKS = { '/about/': 22, '/contact/': 48, '/blog/': 14, '/privacy-policy/': 2, '/areas/': 9, '/team/': 12, '/our-work/scarborough-narrow-lot-home/': 11 }

/** Where a keyword ranks in review `r`: settling from its first position towards where it ends up. */
function keywordPosition(keyword, start, end, from, r) {
  const steps = r - from
  const settle = end + (start - end) * Math.pow(0.5, steps)
  const jitter = steps > 0 ? wobble(`${keyword}:${r}`) * Math.min(3, settle * 0.35) : 0
  return Math.max(1, Math.round(settle + jitter))
}

function sitemapRows() {
  const templates = [...DEFAULT_PAGE_TEMPLATES, T7].map((t, i) => ({
    id: exampleId(`template:${t.code}`),
    sitemap_id: SITEMAP_ID,
    code: t.code,
    name: t.name,
    description: t.description,
    blocks: t.blocks,
    sort_order: i,
    created_at: at(2024, 12, 2),
  }))
  const templateId = code => templates.find(t => t.code === code).id

  const pages = []
  const keywords = []
  PAGES.forEach(([url, name, status, template, o], i) => {
    const id = exampleId(`page:${url}`)
    pages.push({
      id,
      sitemap_id: SITEMAP_ID,
      name,
      url,
      status,
      template_id: templateId(template),
      title_tag: url === '/' ? 'Saltbrook Homes | Custom Home Builders Perth' : `${name} | Saltbrook Homes`,
      meta_description: o.meta || '',
      h1: o.h1 || name,
      post_type: o.post ? 'post' : 'page',
      menu_names: null,
      sort_order: i,
      group_parent_id: null,
      is_priority: !!o.priority,
      created_at: at(2024, 12, 2, 3, i),
      updated_at: at(2024, 12, 2, 3, i),
    })
    ;(o.kws || []).forEach(([keyword, volume], k) => {
      keywords.push({
        id: exampleId(`keyword:${url}:${keyword}`),
        page_id: id,
        keyword,
        volume,
        is_primary: k === 0,
        sort_order: k,
        created_at: at(2024, 12, 2, 4, i),
      })
    })
  })

  const versions = [{
    id: exampleId('plan-version'),
    sitemap_id: SITEMAP_ID,
    name: DEFAULT_PLAN_VERSION_NAME,
    type: 'plan',
    sort_order: 0,
    period_start: null,
    period_end: null,
    created_at: at(2024, 12, 2),
  }]
  const uploads = []
  const pageMetrics = []
  const positions = []
  const queries = []

  for (const review of REVIEWS) {
    const r = review.index
    versions.push({ id: review.id, sitemap_id: SITEMAP_ID, name: review.name, type: 'review', sort_order: r + 1, period_start: review.start, period_end: review.end, created_at: review.created_at })
    let pagesWithData = 0
    let queryCount = 0
    let ranked = 0
    PAGES.forEach(([url, , , , o]) => {
      if (o.from === undefined || o.from > r) return
      const pageId = exampleId(`page:${url}`)
      let clicks = 0
      let impressions = 0
      let weighted = 0
      const pageQueries = []
      // Priority keywords for each review: the primary keyword of every
      // priority page and every page under one (the default list)
      const priorityPage = PAGES.some(([hub, , , , ho]) => ho.priority && url.startsWith(hub))
      for (const [ki, [keyword, volume, start, end]] of (o.kws || []).entries()) {
        const pos = keywordPosition(keyword, start, end, o.from, r)
        const kwClicks = Math.round(volume * 3 * ctr(pos))
        const kwImpressions = Math.round(volume * 3 * shown(pos))
        clicks += kwClicks
        impressions += kwImpressions
        weighted += kwImpressions * pos
        ranked++
        positions.push({
          id: exampleId(`position:${r}:${url}:${keyword}`),
          version_id: review.id,
          keyword_id: exampleId(`keyword:${url}:${keyword}`),
          position: pos,
          ranking_url: `${SITE}${url}`,
          is_priority: priorityPage && ki === 0,
        })
        if (kwClicks > 0) pageQueries.push({ query: keyword, clicks: kwClicks, impressions: kwImpressions, position: round1(pos + 0.4) })
      }
      const tracked = (o.kws || []).length > 0
      // The searches nobody tracks: variations, suburbs, questions.
      const pageClicks = tracked ? Math.round(clicks * 1.35 + 3 * SITE_GROWTH[r]) : Math.round((PLAIN_CLICKS[url] || 5) * SITE_GROWTH[r] * 3)
      const pageImpressions = tracked ? Math.round(impressions * 3.2) : pageClicks * 18
      const pagePosition = tracked && impressions ? round1(weighted / impressions + 2.5) : round1(9 + wobble(`plain:${url}:${r}`) * 3)
      pageMetrics.push({
        id: exampleId(`metric:${r}:${url}`),
        version_id: review.id,
        page_id: pageId,
        clicks: pageClicks,
        impressions: pageImpressions,
        position: pagePosition,
      })
      pagesWithData++
      pageQueries.sort((a, b) => b.clicks - a.clicks).forEach((q, n) => {
        queries.push({
          id: exampleId(`query:${r}:${url}:${q.query}`),
          version_id: review.id,
          page_id: pageId,
          query: q.query,
          clicks: q.clicks,
          impressions: q.impressions,
          position: q.position,
          sort_order: n,
          attribution: 'exact',
        })
        queryCount++
      })
    })
    const [ry, rm] = [Number(review.created_at.slice(0, 4)), Number(review.created_at.slice(5, 7))]
    const upload = (kind, filename, rowCount, matched, hour) => ({
      id: exampleId(`upload:${r}:${kind}`),
      version_id: review.id,
      kind,
      filename,
      uploaded_at: at(ry, rm, 13, hour),
      uploaded_by: 'Distl',
      row_count: rowCount,
      matched_count: matched,
      unmatched: [],
    })
    uploads.push(
      upload('gsc_pages', `saltbrookhomes-pages-${review.start.slice(0, 7)}.csv`, pagesWithData, pagesWithData, 2),
      upload('gsc_queries', `saltbrookhomes-queries-${review.start.slice(0, 7)}.csv`, queryCount, queryCount, 3),
      upload('rankings', `saltbrookhomes-rankings-${review.end.slice(0, 7)}.csv`, ranked, ranked, 4),
    )
  }

  return {
    sitemaps: [{ id: SITEMAP_ID, client_id: EXAMPLE_CLIENT_ID, domain: DOMAIN, review_cadence: 'quarterly', menus: DEFAULT_MENUS, created_at: at(2024, 12, 2), updated_at: REVIEWS[REVIEWS.length - 1].created_at }],
    sitemap_page_templates: templates,
    sitemap_pages: pages,
    sitemap_keywords: keywords,
    sitemap_versions: versions,
    sitemap_version_uploads: uploads,
    sitemap_version_page_metrics: pageMetrics,
    sitemap_version_keyword_positions: positions,
    sitemap_version_queries: queries,
  }
}

// ─── The SEO plan ────────────────────────────────────────────

const task = (prefix, over = {}) => {
  const t = TASK_LIBRARY.find(x => x.id.startsWith(`task-${prefix}-`))
  if (!t) throw new Error(`exampleClient: no task "${prefix}"`)
  return { task: t.name, am: over.am ?? t.defaultAmHours, seo: over.seo ?? t.defaultSeoHours, description: over.description || '', notes: over.notes || '' }
}
const REPORTING = { title: 'Quarterly SEO plan report', scope: 'sitewide', tasks: [task('68', { am: 2.5, seo: 2.5 }), task('66'), task('67')] }

// [start year, start month, goal, shared?, objectives]. Each objective is
// { title, scope, detail, pages (urls), parked (the reason), tasks }.
const SEO_PERIODS = [
  [2025, 1, 'Build the new website for search from day one, and set the baseline to measure against.', true, [
    { title: 'Setting up your SEO', scope: 'sitewide', tasks: [task('54'), task('56'), task('57'), task('58'), task('59'), task('60'), task('61', { description: 'The searches families make before they choose a builder, suburb by suburb.' }), task('65')] },
    { title: 'Plan the new site around what families search for', scope: 'sitewide', tasks: [task('62', { description: 'One page for every kind of home Saltbrook builds, and one for every build worth showing.' }), task('63'), task('64'), task('06'), task('02')] },
    { title: 'Keep the rankings the old site already has', scope: 'specific-pages', pages: ['/', '/custom-homes/', '/custom-homes/double-storey/', '/renovations-extensions/'], tasks: [task('23'), task('25', { seo: 2, description: 'Every old address points to its new page, so nothing Google ranked or people bookmarked is lost.' }), task('18')] },
    { title: 'Show up on Google Maps in the suburbs Saltbrook builds in', scope: 'keyword-group', detail: 'home builder + Cottesloe, Applecross, Scarborough, Mount Lawley', tasks: [task('29'), task('33'), task('55'), task('39')] },
    REPORTING,
  ]],
  [2025, 4, 'Launch the new website without losing ground, and get the new build pages found.', true, [
    { title: 'Launch the new website without losing ground', scope: 'sitewide', tasks: [task('25', { seo: 1.5 }), task('26'), task('05'), task('24'), task('50')] },
    { title: 'Make the custom homes pages the best answer in Perth', scope: 'specific-pages', pages: ['/custom-homes/', '/custom-homes/single-storey/', '/custom-homes/double-storey/', '/custom-homes/narrow-lot/'], tasks: [task('01'), task('02'), task('03'), task('04'), task('07', { description: 'A new page for narrow-lot homes, the fastest-growing search in the brief.' }), task('08')] },
    { title: 'Get every project page found', scope: 'specific-pages', pages: ['/our-work/', '/our-work/cottesloe-coastal-home/', '/our-work/mount-lawley-character-rebuild/', '/our-work/applecross-family-home/'], tasks: [task('27'), task('63'), task('17')] },
    { title: 'Rank the new knockdown rebuild page', scope: 'specific-pages', pages: ['/knockdown-rebuild/'], tasks: [task('07'), task('08'), task('09'), task('05')] },
    REPORTING,
  ]],
  [2025, 7, 'Rank for custom home builder Perth, and in the suburbs Saltbrook builds in most.', true, [
    { title: 'Pages for the suburbs Saltbrook builds in', scope: 'specific-pages', pages: ['/areas/', '/areas/western-suburbs/', '/areas/northern-beaches/', '/areas/riverside-suburbs/'], tasks: [task('06'), task('07', { seo: 9, description: 'Three suburb pages, each with the builds nearby and what building there involves.' }), task('08'), task('09', { seo: 2 })] },
    { title: 'Turn five-star reviews into rankings', scope: 'sitewide', tasks: [task('21'), task('32'), task('31')] },
    { title: 'Earn links from Perth sites people trust', scope: 'sitewide', tasks: [task('34'), task('35'), task('36'), task('37'), task('38')] },
    { title: 'Lift the home page for custom home builder Perth', scope: 'specific-pages', pages: ['/'], tasks: [task('01'), task('02'), task('03')] },
    REPORTING,
  ]],
  [2025, 10, 'More enquiries from knockdown rebuild searches before summer.', true, [
    { title: 'Make the knockdown rebuild page the best answer in Perth', scope: 'specific-pages', pages: ['/knockdown-rebuild/'], tasks: [task('01'), task('02'), task('03')] },
    { title: 'Answer the cost questions families ask before they call', scope: 'keyword-group', detail: 'knockdown rebuild cost perth, cost to build a house perth', pages: ['/building-costs/', '/blog/knockdown-rebuild-costs-perth/'], tasks: [task('07', { description: 'A cost guide with real price ranges, written with Saltbrook’s estimator.' }), task('08'), task('10'), task('11'), task('12'), task('13'), task('14')] },
    { title: 'Show your expertise and trustworthiness', scope: 'sitewide', pages: ['/team/'], tasks: [task('19'), task('20')] },
    { title: 'A page for building on sloping blocks', scope: 'specific-pages', pages: ['/custom-homes/sloping-blocks/'], tasks: [task('07'), task('08'), task('09')] },
    REPORTING,
  ]],
  [2026, 1, 'Win the searches that come just before a build: costs, process and suburbs.', true, [
    { title: 'Stop your own pages competing', scope: 'keyword-group', detail: 'custom homes, double storey homes', tasks: [task('15'), task('16'), task('17')] },
    { title: 'Reach families in the Perth Hills', scope: 'specific-pages', pages: ['/areas/perth-hills/'], tasks: [task('06'), task('07'), task('08'), task('09')] },
    { title: 'Make enquiring easier', scope: 'specific-pages', pages: ['/contact/'], tasks: [task('47'), task('48'), task('49'), task('50'), task('51', { description: 'Every form and every call from the site is counted, so we know which pages bring in work.' })] },
    { title: 'Keep the cost guide current', scope: 'specific-pages', pages: ['/building-costs/'], tasks: [task('28', { notes: 'Prices from the estimator every January and July.' }), task('01'), task('02')] },
    { title: 'A guide to choosing a builder', scope: 'specific-pages', pages: ['/blog/choosing-a-custom-home-builder/'], tasks: [task('11'), task('12'), task('13'), task('14')] },
    REPORTING,
  ]],
  [2026, 4, 'Be recommended in AI answers, as well as ranked on Google.', true, [
    { title: 'Get recommended in AI answers', scope: 'sitewide', tasks: [task('52'), task('53'), task('27')] },
    { title: 'Guides that answer the big questions', scope: 'keyword-group', detail: 'building on a sloping block, single vs double storey', pages: ['/blog/building-on-a-sloping-block/', '/blog/single-vs-double-storey/'], tasks: [task('10'), task('11', { am: 1, seo: 4 }), task('12', { seo: 5 }), task('13', { am: 2 }), task('14', { seo: 3 })] },
    { title: 'Earn coverage in the local press', scope: 'sitewide', tasks: [task('40'), task('41'), task('43'), task('45')] },
    { title: 'A page for second-storey additions', scope: 'specific-pages', pages: ['/renovations-extensions/second-storey-additions/'], parked: 'Parked for now: the renovations team is booked out until next year, so Saltbrook would rather not bring in more second-storey work yet.', tasks: [task('07'), task('08'), task('09')] },
    REPORTING,
  ]],
  [2026, 7, 'Hold the top spots through spring, and get named in more AI answers.', true, [
    { title: 'Get recommended in AI answers', scope: 'sitewide', tasks: [task('53'), task('28'), task('21')] },
    { title: 'Refresh the pages that bring in the most enquiries', scope: 'specific-pages', pages: ['/', '/custom-homes/', '/knockdown-rebuild/', '/building-costs/'], tasks: [task('01', { seo: 9 }), task('02'), task('03', { seo: 2 })] },
    { title: 'A page for the new display home', scope: 'specific-pages', pages: ['/display-home/'], tasks: [task('06'), task('07'), task('08'), task('09'), task('05')] },
    { title: 'Earn links from Perth sites people trust', scope: 'sitewide', tasks: [task('34'), task('35'), task('36'), task('37'), task('38')] },
    REPORTING,
  ]],
  [2026, 10, 'Open the display home to a full calendar, and plan the pages for the client portal.', false, [
    { title: 'Fill the display home’s opening weekends', scope: 'keyword-group', detail: 'display homes perth, display home open this weekend', pages: ['/display-home/'], tasks: [task('32'), task('01'), task('02')] },
    { title: 'Plan the pages for the client portal', scope: 'specific-pages', pages: ['/client-portal/'], tasks: [task('62'), task('06')] },
    { title: 'Keep the cost guide current', scope: 'specific-pages', pages: ['/building-costs/'], tasks: [task('28', { notes: 'Prices from the estimator every January and July.' }), task('01'), task('02')] },
    { title: 'Earn links from Perth sites people trust', scope: 'sitewide', tasks: [task('34'), task('35'), task('36'), task('37'), task('38')] },
    REPORTING,
  ]],
]

// Ideas for later periods (the SEO plan's Future tasks).
const FUTURE = [
  { category: 'Content & On-Page', title: 'A page for each display home once there are two', scope: 'specific-pages', tasks: [task('07'), task('08')] },
  { category: 'Local SEO', title: 'A Google Business Profile for the display home', scope: 'sitewide', tasks: [task('29'), task('31')] },
  { category: 'Emerging / AI', title: 'Video walkthroughs of finished builds, for YouTube and AI answers', scope: 'sitewide', tasks: [task('53')] },
]

function okrRows() {
  const periods = []
  const objectives = []
  const keyResults = []
  const objectivePages = []
  SEO_PERIODS.forEach(([y, m, goal, shared, objs], p) => {
    const endMonth = m + 2
    const id = exampleId(`period:${p}`)
    const made = m === 1 ? at(y - 1, 12, 9) : at(y, m - 1, 22)
    periods.push({
      id,
      client_id: EXAMPLE_CLIENT_ID,
      start_month: m,
      start_year: y,
      end_month: endMonth,
      end_year: y,
      goal,
      aim: SEO_EXPECT[p]?.[0] ?? null,
      expectation: SEO_EXPECT[p]?.[1] ?? '',
      is_published: shared,
      offsite_allowance_percent: 5,
      seo_retainer: null,
      adhoc_percent: 10,
      account_management_percent: 5,
      created_at: made,
      updated_at: made,
    })
    objs.forEach((o, i) => {
      const oid = exampleId(`objective:${p}:${i}`)
      objectives.push({
        id: oid,
        period_id: id,
        title: o.title,
        scope: o.scope,
        scope_detail: o.detail || '',
        is_actioned: !o.parked,
        not_actioned_reason: o.parked || '',
        sort_order: i,
        created_at: made,
      })
      o.tasks.forEach((t, k) => keyResults.push({
        id: exampleId(`key-result:${p}:${i}:${k}`),
        objective_id: oid,
        task: t.task,
        description: t.description,
        internal_notes: t.notes,
        am_hours: t.am,
        seo_hours: t.seo,
        sort_order: k,
        created_at: made,
      }))
      ;(o.pages || []).forEach(url => objectivePages.push({
        id: exampleId(`objective-page:${p}:${i}:${url}`),
        objective_id: oid,
        page_id: exampleId(`page:${url}`),
        created_at: made,
      }))
    })
  })
  const futureObjectives = FUTURE.map((f, i) => ({
    id: exampleId(`future:${i}`),
    client_id: EXAMPLE_CLIENT_ID,
    category: f.category,
    title: f.title,
    scope: f.scope,
    scope_detail: '',
    sort_order: i,
    created_at: at(2026, 7, 20),
    updated_at: at(2026, 7, 20),
  }))
  const futureKeyResults = FUTURE.flatMap((f, i) => f.tasks.map((t, k) => ({
    id: exampleId(`future-key-result:${i}:${k}`),
    objective_id: exampleId(`future:${i}`),
    task: t.task,
    description: t.description,
    internal_notes: t.notes,
    am_hours: t.am,
    seo_hours: t.seo,
    sort_order: k,
    created_at: at(2026, 7, 20),
  })))
  return {
    okr_periods: periods,
    okr_objectives: objectives,
    okr_key_results: keyResults,
    okr_objective_pages: objectivePages,
    okr_future_objectives: futureObjectives,
    okr_future_key_results: futureKeyResults,
  }
}

// ─── The plans ───────────────────────────────────────────────

const camp = (title, description, stage, type, audience, share) => ({ kind: 'campaign', title, description, detail: { stage, type, audience, share } })
const metric = (label, unit, target, actual, opts = {}) => ({ label, unit, target, actual, lowerIsBetter: !!opts.lower, isPrimary: !!opts.primary, note: opts.note || '' })
const note = (kind, body, isClient = true) => ({ kind, body, isClient })
const leads = (target, actual) => metric('Leads', 'number', target, actual, { primary: true, note: 'Enquiry forms plus tracked calls over 60 seconds.' })
const cpl = (target, actual) => metric('Cost per lead', 'currency', target, actual, { lower: true })

const ADS = {
  brand: camp('Brand search', 'People searching for Saltbrook by name. Cheap, and they are ready to talk.', 'conversion', 'search', 'Perth · searches for Saltbrook Homes', 8),
  custom: camp('Custom homes · Search', 'Ads on searches for a custom home builder, sent to the custom homes pages.', 'conversion', 'search', 'Perth metro · looking for a custom home builder', 40),
  kdr: camp('Knockdown rebuild · Search', 'Ads on knockdown rebuild searches, sent to the knockdown rebuild page and the cost guide.', 'conversion', 'search', 'Established suburbs within 25 km of the city', 30),
  reno: camp('Extensions · Search', 'Second storeys and extensions, for families who love where they live.', 'conversion', 'search', 'Perth metro · extension and renovation searches', 12),
  followUp: camp('Follow-up ads for past visitors', 'YouTube and banner ads with the build walkthroughs, for people who visited in the last 60 days.', 'consideration', 'youtube', 'Site visitors, 60 days', 10),
  display: camp('Display home opening · Performance Max', 'Every Google channel at once, for families planning a build in the months before the display home opens.', 'awareness', 'performance-max', 'Perth metro · planning a new home', 15),
}

const SOCIAL = {
  reels: camp('Build walkthroughs · Reels', 'Short walkthroughs filmed on site, from the slab to the handover.', 'awareness', 'meta', 'Perth metro · 30 to 55 · interested in building or renovating', 35),
  stills: camp('Finished homes · Carousels', 'Photos of finished homes, room by room.', 'awareness', 'instagram', 'Perth metro · 30 to 55 · interested in home design', 35),
  work: camp('Our work · Carousels', 'The finished homes, for people who watched a walkthrough.', 'consideration', 'instagram', 'Watched a quarter of a walkthrough · visited the site', 25),
  consult: camp('Book a design consult · Lead form', 'A three-question form inside Facebook and Instagram, for people who already know Saltbrook.', 'conversion', 'meta', 'Engaged in the last 90 days · site visitors · people like past clients', 40),
  display: camp('Display home opening · Event', 'Registrations for the opening weekend, from people who have engaged in the last year.', 'conversion', 'meta', 'Engaged in the last year · people like past clients', 20),
}

const ORGANIC_ITEMS = (instagram, facebook) => [
  { kind: 'channel', title: 'Instagram', description: 'Where families look at builders before they call.', detail: { platform: 'instagram', goal: instagram, cadence: 9 } },
  { kind: 'channel', title: 'Facebook', description: 'Open homes, reviews and the local community.', detail: { platform: 'facebook', goal: facebook, cadence: 4 } },
  { kind: 'pillar', title: 'Builds in progress', description: 'Time-lapses and site updates, from the slab to the roof.', detail: { share: 35, formats: 'Reels, stories' } },
  { kind: 'pillar', title: 'Finished homes', description: 'The handovers, room by room.', detail: { share: 30, formats: 'Carousels, reels' } },
  { kind: 'pillar', title: 'The team and the trades', description: 'The people who build the homes, and why they have stayed with Saltbrook.', detail: { share: 20, formats: 'Reels, stills' } },
  { kind: 'pillar', title: 'Advice for building', description: 'Blocks, budgets and design choices, answered plainly.', detail: { share: 15, formats: 'Carousels' } },
]

const EMAIL = {
  welcome: { kind: 'flow', title: 'Welcome for new enquiries', description: 'Who Saltbrook is, how a build works, and a design consult to book.', detail: { trigger: 'Enquiry form sent or design consult booked', emails: 4 } },
  notReady: { kind: 'flow', title: 'Not ready yet', description: 'Every six weeks for families building in a year or more: builds, costs and advice.', detail: { trigger: 'Enquiry marked as building in 12 months or more', emails: 6 } },
  keys: { kind: 'flow', title: 'After the keys', description: 'A thank-you, a care guide for the new home, and a referral ask at three months.', detail: { trigger: 'Handover date', emails: 3 } },
  letter: { kind: 'campaign', title: 'The Saltbrook letter', description: 'Once a month: one build, one piece of advice, one date for the diary.', detail: { segment: 'Everyone who has enquired or built with Saltbrook' } },
  referral: { kind: 'campaign', title: 'Referral thank-you', description: 'A thank-you gift for past clients who refer a family.', detail: { segment: 'Past clients' } },
  display: { kind: 'campaign', title: 'Display home invitation', description: 'First look at the display home, before it opens to the public.', detail: { segment: 'Enquired in the last two years' } },
}

// What we expected from each period, as Results leads with it: the aim
// (grow, hold, work) and a plain sentence for the client.
const EXPECT = {
  'google_ads:2025-4': ['work', 'A new account, so this quarter sets the baseline: what an enquiry from Google costs for custom homes and for knockdown rebuilds.'],
  'google_ads:2025-7': ['grow', 'About 60 enquiries at $175 or less each, as the campaigns learn from the first quarter.'],
  'google_ads:2025-10': ['grow', 'About 65 enquiries through the spring and summer peak, with the cost of each coming down to $160.'],
  'google_ads:2026-1': ['grow', 'About 75 enquiries at $150 each, with knockdown rebuilds picking up after summer.'],
  'google_ads:2026-4': ['hold', 'Hold at about 80 enquiries a quarter for around $145 each. The account is mature, so this quarter is about keeping it there, not pushing it higher.'],
  'google_ads:2026-7': ['grow', 'About 85 enquiries at $145 each, and a waiting list for the display home opening.'],
  'paid_social:2025-7': ['grow', 'A first test on Facebook and Instagram: about 40 enquiries at $190 or less each.'],
  'paid_social:2025-10': ['grow', 'About 40 enquiries at $190 each, now from walkthrough videos instead of photos.'],
  'paid_social:2026-1': ['grow', 'About 45 enquiries, with the cost of each coming down to $170.'],
  'paid_social:2026-4': ['grow', 'Build on the walkthrough videos: about 55 enquiries, with the cost of each coming down under $150.'],
  'paid_social:2026-7': ['grow', 'About 60 enquiries at $140 each, and 300 families registered for the display home opening.'],
  'organic_social:2025-1': ['grow', 'Show the builds as they happen and grow Instagram to about 3,000 followers.'],
  'organic_social:2025-7': ['grow', 'About 5,000 followers, with engagement staying above 5%.'],
  'organic_social:2026-1': ['grow', 'Keep the following growing toward 7,500 with the advice series, and more people clicking through to the website.'],
  'organic_social:2026-7': ['grow', '10,000 followers by Christmas, and the display home opening fully booked.'],
  'email:2025-10': ['work', 'Get the welcome and not ready yet series running and send the first newsletter. A few consults is a good start for a new list.'],
  'email:2026-1': ['work', 'Keep the monthly letter going and switch on the after the keys series. Around 6 referrals and consults would be a good quarter.'],
  'email:2026-4': ['work', 'Send the three monthly letters, keep both series running, and launch the cost guide. Around 8 consults is a good quarter for a list this size.'],
  'email:2026-7': ['work', 'Send the letters and the display home invitation, and fill the opening weekend from the list.'],
}
// The same for each SEO plan period, by its place in SEO_PERIODS.
const SEO_EXPECT = [
  ['work', 'Build the new website for search from day one, and measure where Saltbrook starts.'],
  ['hold', 'Launch the new website without losing ground. Clicks holding steady through the move is a good result.'],
  ['grow', 'More people finding Saltbrook for custom home builder searches, in Perth and the suburbs they build in most.'],
  ['grow', 'More clicks from knockdown rebuild searches before summer.'],
  ['grow', 'More clicks from the searches families make just before a build: costs, process and suburbs.'],
  ['grow', 'More people finding Saltbrook on Google, and the first mentions in AI answers. Clicks keep building as the new pages settle in.'],
  ['hold', 'Hold the top spots through spring, and get named in more AI answers.'],
  ['work', 'Build the display home pages and plan the client portal. Clicks may sit still while the new pages are written.'],
]

const live = (it, status = 'live') => ({ ...it, status })
// A campaign with this quarter's share of the budget: each paid plan's shares add up to 100.
const share = (it, pct, status = 'live') => ({ ...it, status, detail: { ...it.detail, share: pct } })

// [service, start year, start month, plan]. Each plan: tier, retainer
// (monthly), spend (monthly media budget), settings, goal, strategy,
// summary (how it went), result, items, metrics, log.
const PLANS = [
  ['google_ads', 2025, 4, {
    tier: 2, retainer: 1800, spend: 3500, settings: { benchmarking: true },
    goal: 'Set the baseline: learn what an enquiry from Google costs, for custom homes and for knockdown rebuilds.',
    strategy: 'A new account, so the first quarter measures rather than chases a target. Searches for Saltbrook by name get their own small campaign. Custom homes and knockdown rebuilds each get a campaign and a landing page on the new website, and Google sets the bids once each has enough enquiries behind it.',
    summary: 'The first quarter set the baseline: 46 enquiries at $228 each. Knockdown rebuild searches cost a third less per enquiry than custom homes, which shaped the budget for the next quarter.',
    result: 'met',
    items: [share(ADS.brand, 10), share(ADS.custom, 45), share(ADS.kdr, 35), share(ADS.followUp, 10, 'planned')],
    metrics: [leads(null, 46), cpl(null, 228), metric('Impression share', 'percent', null, 38, { note: 'Not counting searches for Saltbrook by name.' })],
    log: [
      note('action', 'Account built from scratch: brand, custom homes and knockdown rebuild campaigns, each with its own page on the new website.'),
      note('outcome', 'Knockdown rebuild enquiries cost $176 each, against $262 for custom homes.'),
      note('recommendation', 'Move budget towards knockdown rebuilds, and switch on follow-up ads for people who visited the build pages.'),
      note('action', 'Tracking checked with the office: calls over 60 seconds count as enquiries, shorter ones are mostly suppliers.', false),
    ],
  }],
  ['google_ads', 2025, 7, {
    tier: 2, retainer: 1800, spend: 3500, settings: { benchmarking: false },
    goal: '60 enquiries this quarter at $175 or less each.',
    strategy: 'Weight the budget towards knockdown rebuilds, where enquiries cost least, and follow up everyone who looked at a build page with the walkthrough videos from the March shoot.',
    summary: 'Enquiries rose to 52, short of the 60 we aimed for. A national volume builder spent heavily on knockdown rebuild searches through August, which pushed costs up. September was the best month yet.',
    result: 'partial',
    items: [share(ADS.brand, 8), share(ADS.custom, 37), share(ADS.kdr, 40), share(ADS.followUp, 15)],
    metrics: [leads(60, 52), cpl(175, 202), metric('Impression share', 'percent', 50, 47)],
    log: [
      note('action', 'Follow-up ads switched on, with the walkthrough videos from the March shoot.'),
      note('outcome', 'The cost per enquiry peaked at $241 in August while a volume builder outbid everyone, and came back to $168 in September.'),
      note('recommendation', 'Bid on the suburbs where Saltbrook builds most rather than all of Perth, and try the cost guide as the landing page.'),
    ],
  }],
  ['google_ads', 2025, 10, {
    tier: 2, retainer: 1800, spend: 3500, settings: { benchmarking: false },
    goal: '65 enquiries at $160 or less each, through the spring and summer peak.',
    strategy: 'Narrow the ads to the eighteen suburbs where Saltbrook builds most, and send knockdown rebuild searches to the new cost guide, which answers the first question everyone asks.',
    summary: '71 enquiries at $148 each, the best quarter so far. Using the cost guide as the landing page lifted knockdown rebuild enquiries by a third.',
    result: 'met',
    items: [share(ADS.brand, 8), share(ADS.custom, 32), share(ADS.kdr, 45), share(ADS.followUp, 15)],
    metrics: [leads(65, 71), cpl(160, 148), metric('Impression share', 'percent', 55, 58)],
    log: [
      note('action', 'Knockdown rebuild ads now land on the cost guide, and the ads show only in the suburbs where Saltbrook builds most.'),
      note('outcome', 'People who land on the cost guide go on to enquire at twice the rate of the old landing page.'),
      note('recommendation', 'Hold the budget through January: searches dip, but so do costs.'),
    ],
  }],
  ['google_ads', 2026, 1, {
    tier: 2, retainer: 1800, spend: 3500, settings: { benchmarking: false },
    goal: '75 enquiries at $150 or less each.',
    strategy: 'Keep what worked over summer, add a campaign for extensions and second storeys, and keep the budget steady through a quiet January.',
    summary: '83 enquiries at $139 each. January was quiet, as expected, and February and March more than made up for it. The extensions campaign brought in 14 of the 83.',
    result: 'met',
    items: [share(ADS.brand, 8), share(ADS.custom, 32), share(ADS.kdr, 35), share(ADS.reno, 12), share(ADS.followUp, 13)],
    metrics: [leads(75, 83), cpl(150, 139), metric('Impression share', 'percent', 55, 61)],
    log: [
      note('action', 'Extensions campaign launched in the second week of January.'),
      note('outcome', 'March was the best month on record: 36 enquiries.'),
      note('recommendation', 'Raise the monthly budget to $4,000 from April to keep up with the searches in autumn.'),
    ],
  }],
  ['google_ads', 2026, 4, {
    tier: 2, retainer: 1800, spend: 4000, settings: { benchmarking: false },
    goal: '80 enquiries at $145 or less each.',
    strategy: 'A bigger budget for autumn, spread the way the last quarter proved: knockdown rebuilds first, then custom homes, then extensions.',
    summary: '77 enquiries at $152 each, just short. A new builder started bidding on Saltbrook’s own name in April, which pushed brand costs up until Google upheld the trademark complaint in May. June was back on track.',
    result: 'partial',
    items: [share(ADS.brand, 10), share(ADS.custom, 32), share(ADS.kdr, 33), share(ADS.reno, 12), share(ADS.followUp, 13)],
    metrics: [leads(80, 77), cpl(145, 152), metric('Impression share', 'percent', 60, 54)],
    log: [
      note('action', 'Trademark complaint lodged with Google in April, after a competitor began bidding on the Saltbrook name.'),
      note('outcome', 'Brand search costs doubled for five weeks, then settled once the complaint went through.'),
      note('recommendation', 'Add a Performance Max campaign to build interest before the display home opens in October.'),
    ],
  }],
  ['google_ads', 2026, 7, {
    tier: 2, retainer: 1800, spend: 4000, settings: { benchmarking: false },
    goal: '85 enquiries at $145 or less each, and a waiting list for the display home opening.',
    strategy: 'The same search campaigns, plus a Performance Max campaign from September to build a list of families who want to see the display home first.',
    summary: '',
    result: 'pending',
    items: [share(ADS.brand, 8), share(ADS.custom, 30), share(ADS.kdr, 27), share(ADS.reno, 10), share(ADS.followUp, 10), share(ADS.display, 15)],
    metrics: [leads(85, null), cpl(145, null), metric('Impression share', 'percent', 60, null)],
    log: [
      note('action', 'Performance Max campaign for the display home switched on in the first week of September.'),
      note('recommendation', 'Report in the second week of October, with the display home registrations.', false),
    ],
  }],

  ['paid_social', 2025, 7, {
    tier: 1, retainer: 1000, spend: 2500, settings: { creatives: 12, benchmarking: false },
    goal: '40 enquiries from Facebook and Instagram at $190 or less each.',
    strategy: 'Photos of finished homes to a broad Perth audience, then a lead form for anyone who engaged.',
    summary: 'Short of the goal: 22 enquiries at $341 each. The photos of finished homes did not stop anyone scrolling, and the lead form asked too much up front. What did work: the one walkthrough video we ran in September cost a third as much per enquiry.',
    result: 'missed',
    items: [share(SOCIAL.stills, 60, 'ended'), share(SOCIAL.consult, 40, 'ended')],
    metrics: [leads(40, 22), cpl(190, 341), metric('Conversions', 'number', 6, 2, { note: 'Design consults booked from those enquiries.' })],
    log: [
      note('action', 'Launched with carousels of finished homes and a six-question enquiry form.'),
      note('outcome', 'The photos cost $410 per enquiry; the walkthrough video tested in September, $128.'),
      note('recommendation', 'Rebuild the campaigns around walkthrough videos filmed on site, and cut the form to three questions.'),
      note('action', 'The owners asked whether to stop paid social. Agreed one more quarter on the new approach before deciding.', false),
    ],
  }],
  ['paid_social', 2025, 10, {
    tier: 1, retainer: 1000, spend: 2500, settings: { creatives: 18, benchmarking: false },
    goal: '40 enquiries at $190 or less each, from walkthrough videos.',
    strategy: 'Walkthrough videos filmed on site to a broad audience, then the finished homes for the people who watched, then a three-question form for anyone who engaged.',
    summary: '36 enquiries at $208 each, nearly there. The walkthrough videos did what we hoped, and the cost per enquiry fell every month of the quarter.',
    result: 'partial',
    items: [live(SOCIAL.reels), live(SOCIAL.work), live(SOCIAL.consult)],
    metrics: [leads(40, 36), cpl(190, 208), metric('Conversions', 'number', 6, 5, { note: 'Design consults booked from those enquiries.' })],
    log: [
      note('action', 'Twelve walkthroughs filmed across four builds; the form cut to three questions.'),
      note('outcome', 'The cost per enquiry fell from $261 in October to $172 in December.'),
      note('recommendation', 'Keep going: more walkthroughs, and one from every handover.'),
    ],
  }],
  ['paid_social', 2026, 1, {
    tier: 2, retainer: 1000, spend: 3000, settings: { creatives: 24, benchmarking: false },
    goal: '45 enquiries at $170 or less each.',
    strategy: 'More of the walkthroughs that worked, a handover video from every finished home, and a slightly bigger budget now the approach has proved itself.',
    summary: '58 enquiries at $129 each, the best result from social so far, and eleven design consults booked. The walkthroughs filmed on the Applecross build did most of the work.',
    result: 'met',
    items: [live(SOCIAL.reels), live(SOCIAL.work), live(SOCIAL.consult)],
    metrics: [leads(45, 58), cpl(170, 129), metric('Conversions', 'number', 7, 11, { note: 'Design consults booked from those enquiries.' })],
    log: [
      note('action', 'Monthly budget raised to $3,000, with a new walkthrough every week.'),
      note('outcome', 'Eleven design consults booked, four of them from families who had never visited the website.'),
      note('recommendation', 'Hold the approach and add a campaign for the display home opening from July.'),
    ],
  }],
  ['paid_social', 2026, 4, {
    tier: 2, retainer: 1000, spend: 3000, settings: { creatives: 24, benchmarking: false },
    goal: '55 enquiries at $150 or less each.',
    strategy: 'The same three stages, with the walkthroughs refreshed every fortnight so nobody sees the same one twice.',
    summary: '61 enquiries at $123 each, and twelve design consults. Social now brings in almost as many enquiries as Google Ads, at a lower cost each.',
    result: 'met',
    items: [live(SOCIAL.reels), live(SOCIAL.work), live(SOCIAL.consult)],
    metrics: [leads(55, 61), cpl(150, 123), metric('Conversions', 'number', 9, 12, { note: 'Design consults booked from those enquiries.' })],
    log: [
      note('action', 'Walkthroughs refreshed every fortnight from the four builds under way.'),
      note('outcome', 'The lowest cost per enquiry yet, and the best-qualified enquiries, by the office’s account.'),
      note('recommendation', 'Start building the audience for the display home in July, with registrations for the opening weekend.'),
    ],
  }],
  ['paid_social', 2026, 7, {
    tier: 2, retainer: 1000, spend: 3000, settings: { creatives: 30, benchmarking: false },
    goal: '60 enquiries at $140 or less each, and 300 families registered for the display home opening.',
    strategy: 'Keep the walkthroughs running, and add a registration campaign for the display home from August, aimed at everyone who has engaged in the last year.',
    summary: '',
    result: 'pending',
    items: [share(SOCIAL.reels, 30), share(SOCIAL.work, 20), share(SOCIAL.consult, 35), share(SOCIAL.display, 15)],
    metrics: [leads(60, null), cpl(140, null), metric('Display home registrations', 'number', 300, null)],
    log: [
      note('action', 'Display home registration campaign live since 4 August, and the first walkthrough of the display home was filmed on 2 September.'),
    ],
  }],

  ['organic_social', 2025, 1, {
    tier: 2, retainer: 1400, settings: { postsPerMonth: 12, shoots: 'quarterly', tone: 'Warm, plain-spoken and proud of the work' },
    goal: 'Show the builds as they happen, and grow Instagram to 3,000 followers.',
    strategy: 'Instagram carries the brand, Facebook the open homes and reviews. A shoot every quarter feeds a bank of reels and photos, and the site supervisors send a clip from site every week.',
    summary: 'Instagram grew from 1,150 to 3,240 followers. Time-lapses from the slab to the roof were the most shared posts, and families started mentioning them in their first call.',
    result: 'met',
    items: ORGANIC_ITEMS('Grow to 3,000 followers with engagement above 4%', 'Open homes and a steady stream of reviews').map(i => live(i)),
    metrics: [metric('Followers', 'number', 3000, 3240, { primary: true, note: 'Instagram. From 1,150 at the start of January.' }), metric('Engagement rate', 'percent', 4, 5.1), metric('Website clicks', 'number', 150, 210, { note: 'A month, from the profile and stories.' })],
    log: [
      note('action', 'Profiles rebuilt in the new brand in February: bios, highlights and cover images.'),
      note('outcome', 'The Cottesloe time-lapse reached 48,000 people, eleven times the account’s average.'),
      note('recommendation', 'Keep a time-lapse on every build, and film the handovers.'),
    ],
  }],
  ['organic_social', 2025, 7, {
    tier: 2, retainer: 1400, settings: { postsPerMonth: 12, shoots: 'quarterly', tone: 'Warm, plain-spoken and proud of the work' },
    goal: 'Reach 5,000 followers, with engagement above 5%.',
    strategy: 'More reels, fewer photos: a time-lapse from every build, a handover from every finished home, and the team and trades once a week.',
    summary: '5,420 followers and engagement at 5.8%, well above the 5% we aimed for. The handover videos brought in the most comments, many from families who have not built yet.',
    result: 'met',
    items: ORGANIC_ITEMS('Grow to 5,000 followers with engagement above 5%', 'Open homes, reviews and the local community').map(i => live(i)),
    metrics: [metric('Followers', 'number', 5000, 5420, { primary: true, note: 'Instagram.' }), metric('Engagement rate', 'percent', 5, 5.8), metric('Website clicks', 'number', 250, 320, { note: 'A month.' })],
    log: [
      note('action', 'A handover video filmed at every finished home, with the owners’ blessing.'),
      note('outcome', 'Handover videos average three times the comments of any other post.'),
      note('recommendation', 'Answer the questions people ask in the comments with a short advice series.'),
    ],
  }],
  ['organic_social', 2026, 1, {
    tier: 2, retainer: 1400, settings: { postsPerMonth: 14, shoots: 'quarterly', tone: 'Warm, plain-spoken and proud of the work' },
    goal: '7,500 followers, and 400 website clicks a month from Instagram.',
    strategy: 'Add an advice series answering the questions people ask in the comments (blocks, budgets, timelines) alongside the builds and handovers.',
    summary: '7,720 followers, past the 7,500 we aimed for, and 410 website clicks a month. The advice series sent more people to the website than anything else we posted.',
    result: 'met',
    items: ORGANIC_ITEMS('Grow to 7,500 followers and send 400 people a month to the website', 'Open homes, reviews and the local community').map(i => live(i)),
    metrics: [metric('Followers', 'number', 7500, 7720, { primary: true, note: 'Instagram.' }), metric('Engagement rate', 'percent', 5, 5.4), metric('Website clicks', 'number', 400, 410, { note: 'A month.' })],
    log: [
      note('action', 'Advice series launched: twelve short answers to the questions families ask most.'),
      note('outcome', '“What does a sloping block add to the cost?” was the most saved post of the half-year.'),
      note('recommendation', 'Build the second half around the display home, from the slab to the opening.'),
    ],
  }],
  ['organic_social', 2026, 7, {
    tier: 2, retainer: 1400, settings: { postsPerMonth: 14, shoots: 'quarterly', tone: 'Warm, plain-spoken and proud of the work' },
    goal: '10,000 followers by Christmas, and the display home opening fully booked.',
    strategy: 'Film the display home from the slab to the opening, and keep the builds, handovers and advice series running around it.',
    summary: '',
    result: 'pending',
    items: ORGANIC_ITEMS('10,000 followers by Christmas', 'Fill the display home opening weekends').map(i => live(i)),
    metrics: [metric('Followers', 'number', 10000, null, { primary: true, note: 'Instagram.' }), metric('Engagement rate', 'percent', 5, null), metric('Display home registrations', 'number', 150, null, { note: 'From social, through the link in the profile.' })],
    log: [
      note('action', 'Display home series under way: one episode a week until the opening.'),
    ],
  }],

  ['email', 2025, 10, {
    tier: 2, retainer: 1100, settings: { audience: 'b2c', esp: 'hubspot', campaignsPerMonth: 1, templates: 2 },
    goal: 'Get the welcome and “not ready yet” emails running, and send the first newsletter to past clients.',
    strategy: 'Most families take a year or more to decide. Two automatic series keep in touch until they are ready, and a short monthly letter keeps past clients talking about Saltbrook.',
    summary: 'Both series are running and the first three letters went out. Open rates are well above average; clicks and consults came in a little under target while the list got used to hearing from Saltbrook.',
    result: 'partial',
    items: [live(EMAIL.welcome), live(EMAIL.notReady), live(EMAIL.letter)],
    metrics: [metric('Conversions', 'number', 4, 3, { primary: true, note: 'Design consults booked from an email.' }), metric('Open rate', 'percent', 45, 52.4), metric('Click rate', 'percent', 3, 2.8)],
    log: [
      note('action', 'The enquiry list cleaned and split: building soon, building later, and past clients.'),
      note('outcome', 'Three design consults from the “not ready yet” series, all from families who first enquired more than a year ago.'),
      note('recommendation', 'Add a series for new owners after the handover, with a referral ask at three months.'),
    ],
  }],
  ['email', 2026, 1, {
    tier: 2, retainer: 1100, settings: { audience: 'b2c', esp: 'hubspot', campaignsPerMonth: 1, templates: 3 },
    goal: 'Six referrals from past clients, and the “after the keys” emails running.',
    strategy: 'Thank past clients properly, give them something worth passing on, and ask at the moment they are happiest: three months after the keys.',
    summary: 'Nine referrals and design consults from email against the six we aimed for. The referral thank-you is now the letter with the highest click rate.',
    result: 'met',
    items: [live(EMAIL.welcome), live(EMAIL.notReady), live(EMAIL.keys), live(EMAIL.letter), live(EMAIL.referral)],
    metrics: [metric('Conversions', 'number', 6, 9, { primary: true, note: 'Referrals and design consults from an email.' }), metric('Open rate', 'percent', 45, 55.1), metric('Click rate', 'percent', 3.5, 4.6), metric('Unsubscribe rate', 'percent', 0.4, 0.2, { lower: true })],
    log: [
      note('action', '“After the keys” series live for every handover since October.'),
      note('outcome', 'Nine referrals and consults, the most from any quarter so far.'),
      note('recommendation', 'Grow the list from the cost guide with a downloadable version.'),
    ],
  }],
  ['email', 2026, 4, {
    tier: 2, retainer: 1100, settings: { audience: 'b2c', esp: 'hubspot', campaignsPerMonth: 1, templates: 3 },
    goal: 'Eight design consults from email, and 250 new people on the list.',
    strategy: 'A downloadable cost guide brings new families onto the list, and the “not ready yet” series takes it from there.',
    summary: 'Nine design consults from email and 310 new people on the list, most of them through the new downloadable cost guide.',
    result: 'met',
    items: [live(EMAIL.welcome), live(EMAIL.notReady), live(EMAIL.keys), live(EMAIL.letter), live(EMAIL.referral)],
    metrics: [metric('Conversions', 'number', 8, 9, { primary: true, note: 'Design consults booked from an email.' }), metric('List growth', 'number', 250, 310, { note: 'New people on the list over the quarter.' }), metric('Click rate', 'percent', 4.5, 4.7)],
    log: [
      note('action', 'Downloadable cost guide live on the website from 29 April.'),
      note('outcome', '210 of the 310 new people came in through the guide.'),
      note('recommendation', 'Invite the list to the display home before it opens to the public.'),
    ],
  }],
  ['email', 2026, 7, {
    tier: 2, retainer: 1100, settings: { audience: 'b2c', esp: 'hubspot', campaignsPerMonth: 2, templates: 3 },
    goal: 'Fill the display home’s opening weekend from the list: 200 registrations by email.',
    strategy: 'Everyone who has enquired in the last two years hears about the display home first, with a private preview the weekend before it opens.',
    summary: '',
    result: 'pending',
    items: [live(EMAIL.welcome), live(EMAIL.notReady), live(EMAIL.keys), live(EMAIL.letter), live(EMAIL.display)],
    metrics: [metric('Display home registrations', 'number', 200, null, { primary: true }), metric('Conversions', 'number', 10, null, { note: 'Design consults booked from an email.' }), metric('Click rate', 'percent', 4.5, null)],
    log: [
      note('action', 'Preview invitation sent on 15 September to everyone who has enquired in the last two years.'),
    ],
  }],
]

// ─── The Customer journey ───────────────────────────────────────
// Two audiences over the four stages. `plan` names items in the plans
// running now ([plan key, title]), `board` names Blueprint items, `places`
// is anything outside the app. One stage is left as a gap on purpose, so a
// demo shows what one looks like.

const NOW_ADS = 'google_ads:2026-7'
const NOW_SOCIAL = 'paid_social:2026-7'
const NOW_ORGANIC = 'organic_social:2026-7'
const NOW_EMAIL = 'email:2026-7'

const JOURNEY = [
  {
    key: 'rebuilders', name: 'Knockdown rebuilders', who: 'Families who love their street and are done with the house.',
    moments: ['Another big quote to fix the old place', 'A second baby and no third bedroom', 'A rebuild going up a few doors down'],
    stages: {
      awareness: {
        thinking: 'We don’t want to move. But this house is falling apart.',
        hold_back: 'Prices, inclusions and “book a consult”. They haven’t decided to do anything yet.',
        signal: 'They watch a good chunk of a walkthrough, or look Saltbrook up by name.',
        messages: [
          { message: 'Keep the street. Change the house.', proof: 'A walkthrough of a finished rebuild, in a suburb they’d know.', plan: [[NOW_SOCIAL, 'Build walkthroughs · Reels']], board: ['physical_brand'] },
          { message: 'Your block’s worth more than the house on it.', proof: 'A rough land and house value for a few suburbs they’d know.' },
          { message: 'You don’t have to leave to get the house you want.', proof: 'A past client on why they stayed put.' },
        ],
      },
      consideration: {
        thinking: 'Is rebuilding actually smarter than renovating?',
        hold_back: 'Why Saltbrook beats other builders. They’re choosing what to do, not who with.',
        signal: 'They read the cost guide, or come back to the knockdown rebuild page.',
        messages: [
          { message: 'What a knockdown rebuild really costs, start to finish.', proof: 'The cost guide, with real ranges and what pushes them up.', plan: [[NOW_ADS, 'Follow-up ads for past visitors'], [NOW_EMAIL, 'Not ready yet']], board: ['content'] },
          { message: 'Renovate or rebuild? Here’s how to tell.', proof: 'A short checklist of when each one makes sense.' },
          { message: 'Where you’ll live while we build.', proof: 'What past families did, and roughly what it cost them.' },
        ],
      },
      conversion: {
        thinking: 'Which builder won’t muck us around?',
        hold_back: 'More pretty kitchens. They’re sold on the idea and need to trust the builder.',
        signal: 'They book a design consult.',
        messages: [
          { message: 'One supervisor from slab to keys, and a date you can plan around.', proof: 'Reviews from families who’ve done it, and a finished build they can visit.', plan: [[NOW_ADS, 'Knockdown rebuild · Search'], [NOW_SOCIAL, 'Book a design consult · Lead form'], [NOW_EMAIL, 'Welcome for new enquiries']] },
          { message: 'Come and walk through one we’ve finished.', proof: 'The display home, open on weekends.', plan: [[NOW_SOCIAL, 'Display home opening · Event']] },
        ],
      },
      retention: {
        thinking: 'We love it. Everyone keeps asking who built it.',
        hold_back: 'The referral ask on handover day. Give them three months to settle in.',
        signal: 'A new enquiry says a past client sent them.',
        messages: [
          { message: 'Know someone who loves their street too?', proof: 'A care guide for the home first, then a thank-you gift for a referral.', plan: [[NOW_EMAIL, 'After the keys']] },
          { message: 'Come back and see us at the display home.', proof: 'An early invite for past clients.', plan: [[NOW_EMAIL, 'Display home invitation']] },
        ],
      },
    },
  },
  {
    key: 'extenders', name: 'Extending families', who: 'Families who need more room, not a new address.',
    moments: ['Teenagers sharing a bedroom', 'Working from the kitchen table', 'A parent moving in'],
    stages: {
      awareness: {
        thinking: 'We’re on top of each other in here.',
        hold_back: 'Costs and timeframes. Let them picture it first.',
        signal: 'They save or share a post, or visit the extensions page.',
        messages: [
          { message: 'The room you need might be above you.', proof: 'Before and after photos of a second storey.', plan: [[NOW_ORGANIC, 'Finished homes']] },
          { message: 'Your house, with a door that shuts.', proof: 'A study and teenage retreat, before and after.' },
        ],
      },
      consideration: {
        thinking: 'Could we even live here while it’s happening?',
        hold_back: 'The hard sell. The mess is what’s stopping them, so talk about that.',
        signal: 'They read the guide, or come back to the extensions page.',
        next_step: 'An extension guide with a real build diary in it, and follow-up ads to send people there.',
        messages: [
          { message: 'What living through an extension is like, week by week.', proof: 'One family’s build diary, dust and all.' },
          { message: 'Extend or move? Do the sums first.', proof: 'The costs of selling, buying and moving next to an extension.' },
        ],
      },
      conversion: {
        thinking: 'Will it look bolted on?',
        hold_back: 'New home content. It makes them wonder if they’ve got the wrong builder.',
        signal: 'They book a design consult.',
        messages: [
          { message: 'An extension that looks like it was always there.', proof: 'Finished second storeys, shot from the street.', plan: [[NOW_ADS, 'Extensions · Search']] },
          { message: 'Meet the person running your build.', proof: 'A short video with the site supervisor.' },
        ],
      },
      retention: {
        thinking: 'It’s done. What do we do if something needs a look?',
        hold_back: 'Asking for anything back in the first few weeks.',
        signal: 'They leave a review, or send someone our way.',
        messages: [
          { message: 'Here’s how to look after it, and who to call.', proof: 'The care guide, with a real person’s number on it.', plan: [[NOW_EMAIL, 'After the keys']] },
        ],
      },
    },
  },
]

const journeyMessages = JOURNEY.flatMap(a => Object.entries(a.stages).flatMap(([stage, s]) =>
  s.messages.map((m, i) => ({ ...m, id: exampleId(`journey-message:${a.key}:${stage}:${i}`), audience: a.key, stage, sort: i }))))

/** The messages an item in a plan carries. */
const messagesOn = (planKey, title) => journeyMessages.filter(m => (m.plan || []).some(([k, t]) => k === planKey && t === title)).map(m => m.id)

function journeyRows() {
  const made = at(2026, 7, 6)
  return {
    journey_audiences: JOURNEY.map((a, i) => ({
      id: exampleId(`journey-audience:${a.key}`),
      client_id: EXAMPLE_CLIENT_ID,
      name: a.name,
      who: a.who,
      moments: a.moments.join('\n'),
      stages: Object.fromEntries(Object.entries(a.stages).map(([stage, { messages, ...text }]) => [stage, text])),
      sort_order: i,
      created_at: made,
      updated_at: made,
    })),
    journey_messages: journeyMessages.map(m => ({
      id: m.id,
      audience_id: exampleId(`journey-audience:${m.audience}`),
      stage: m.stage,
      message: m.message,
      proof: m.proof,
      places: '',
      element_ids: (m.board || []).map(k => exampleId(`element:${k}`)),
      sort_order: m.sort,
      created_at: made,
      updated_at: made,
    })),
  }
}

function planRows() {
  const plans = []
  const items = []
  const metrics = []
  const log = []
  const months = { google_ads: 3, paid_social: 3, organic_social: 6, email: 3 }
  PLANS.forEach(([service, y, m, p]) => {
    const key = `${service}:${y}-${m}`
    const id = exampleId(`plan:${key}`)
    const end = m + months[service] - 1
    const made = m === 1 ? at(y - 1, 12, 16) : at(y, m - 1, 24)
    const reported = end === 12 ? at(y + 1, 1, 20) : at(y, end + 1, 16)
    plans.push({
      id,
      client_id: EXAMPLE_CLIENT_ID,
      service,
      start_month: m,
      start_year: y,
      end_month: end,
      end_year: y,
      tier: p.tier,
      goal: p.goal,
      aim: EXPECT[key]?.[0] ?? null,
      expectation: EXPECT[key]?.[1] ?? '',
      strategy: p.strategy,
      summary: p.summary,
      result: p.result,
      retainer: p.retainer,
      media_spend: p.spend ?? null,
      settings: p.settings,
      is_published: true,
      created_at: made,
      updated_at: p.result === 'pending' ? at(2026, 9, 14) : reported,
    })
    p.items.forEach((it, i) => items.push({
      id: exampleId(`plan-item:${key}:${i}`),
      plan_id: id,
      kind: it.kind,
      title: it.title,
      description: it.description,
      detail: messagesOn(key, it.title).length ? { ...it.detail, messages: messagesOn(key, it.title) } : it.detail,
      status: it.status || 'planned',
      sort_order: i,
      created_at: made,
    }))
    p.metrics.forEach((mt, i) => metrics.push({
      id: exampleId(`plan-metric:${key}:${i}`),
      plan_id: id,
      label: mt.label,
      unit: mt.unit,
      target: mt.target,
      actual: mt.actual,
      lower_is_better: mt.lowerIsBetter,
      is_primary: mt.isPrimary,
      note: mt.note,
      sort_order: i,
      created_at: made,
    }))
    p.log.forEach((n, i) => log.push({
      id: exampleId(`plan-log:${key}:${i}`),
      plan_id: id,
      kind: n.kind,
      body: n.body,
      is_client: n.isClient,
      sort_order: i,
      created_at: p.result === 'pending' ? at(2026, 9, 1, 2, i) : reported,
    }))
  })
  return { service_plans: plans, service_plan_items: items, service_plan_metrics: metrics, service_plan_log: log }
}

// ─── Everything together ─────────────────────────────────────

/**
 * The tables in the order they are written: the order the schema lists them
 * (Distl_Platform_Schema::tables()), parents before children.
 */
export const EXAMPLE_TABLES = [
  'clients', 'client_retainers',
  'okr_periods', 'okr_objectives', 'okr_key_results',
  'sitemaps', 'sitemap_page_templates', 'sitemap_pages', 'sitemap_keywords', 'sitemap_versions',
  'sitemap_version_uploads', 'sitemap_version_page_metrics', 'sitemap_version_keyword_positions', 'sitemap_version_queries',
  'okr_objective_pages',
  'service_plans', 'service_plan_items', 'service_plan_metrics', 'service_plan_log',
  'blueprints', 'blueprint_elements', 'blueprint_log', 'blueprint_snapshots', 'blueprint_notes',
  'journey_audiences', 'journey_messages',
  'okr_future_objectives', 'okr_future_key_results',
]

/**
 * The Example as the platform stores it: what scripts/export-example-client.mjs
 * writes to build/example-client.json for Distl_Platform_Example.
 */
export function exampleClient() {
  const { libraryTitles, startingPoint, ...blueprint } = blueprintRows()
  const all = { ...clientRows(), ...blueprint, ...sitemapRows(), ...okrRows(), ...planRows(), ...journeyRows() }
  return {
    version: EXAMPLE_VERSION,
    client_id: EXAMPLE_CLIENT_ID,
    name: EXAMPLE_NAME,
    library_titles: libraryTitles,
    starting_point: startingPoint,
    tables: EXAMPLE_TABLES.map(table => ({ table, rows: all[table] || [] })),
  }
}

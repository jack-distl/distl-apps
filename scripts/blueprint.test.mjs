// Tests for the Blueprint's pure helpers (src/lib/blueprint.js),
// the default library (src/lib/blueprintLibrary.js) and the app registry:
// the five columns and the vocabulary are complete, zoom-in links point at
// the right planners, log rows read as plain sentences and group into the
// journey, board helpers and starting points produce rows the API accepts,
// the committed seed JSON matches the JS, and the Blueprint never collides
// with the planner routes.
//
//   node scripts/blueprint.test.mjs

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const b = await import('../src/lib/blueprint.js')
const lib = await import('../src/lib/blueprintLibrary.js')
const apps = await import('../src/lib/apps.js')
const ol = await import('../src/lib/optionLists.js')
// The other modules whose lists Platform settings edits register their defaults on import.
await import('../src/lib/taskLibrary.js')
await import('../src/lib/sitemap/tree.js')
await import('../src/lib/sitemap/defaults.js')
await import('../src/lib/retainers.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }
const plain = s => typeof s === 'string' && !/\$\s?\d/.test(s) && !s.includes('—') && !s.includes('–')

console.log('Columns and vocabulary')
check(b.DOMAIN_IDS.join(',') === 'be_findable,be_there,be_known,be_worth_choosing,be_remembered', 'five outcome columns in the fixed order')
check(b.DOMAINS.every(d => d.name && plain(d.line) && Object.keys(d).join() === 'id,name,line') && b.domainById('be_known').name === 'Be Known and Trusted' && b.domainById('nope') === null, 'every column has a name and an outcome line, nothing else')
check(!b.DOMAINS.some(d => /differentiator|earned/i.test(d.line)), 'the column lines the client reads are plain (no "differentiators", no "earned")')
check(b.STATUSES.join(',') === 'green,amber,grey' && b.STATUSES.every(s => ['label', 'legend', 'help', 'journey', 'dot', 'chip', 'card'].every(k => b.STATUS_META[s][k]) && !('byKind' in b.STATUS_META[s])), 'status meta complete for every status, with no per-kind words')
check(b.statusLabel('green') === 'On track' && b.statusLabel('amber') === 'Ready for a lift' && b.statusLabel('grey') === 'Later' && b.statusLabel('nope') === 'Later', 'one word per status everywhere: On track, Ready for a lift, Later; an unknown status reads as grey')
check(!b.STATUSES.some(s => /\bdone\b|finished|complete|failed|behind|at risk/i.test(`${b.STATUS_META[s].label} ${b.STATUS_META[s].legend}`)), 'no status says done, or reads as a failure: nothing ongoing is ever finished')
check(b.STATUSES.every(s => b.STATUS_META[s].legend.startsWith(b.STATUS_META[s].label)) && !b.STATUSES.some(s => /next|sequenced|running|delivered|recommended|push/i.test(`${b.STATUS_META[s].label} ${b.STATUS_META[s].legend}`)), 'the legend is the same word with a plain explanation, and never says "next"')
check(b.LEVELS.join(',') === 'low,medium,high' && b.LEVEL_META.low.dots === 1 && b.LEVEL_META.medium.dots === 2 && b.LEVEL_META.high.dots === 3, 'three-level impact scale')
check(b.KINDS.join(',') === 'retainer,project' && b.KIND_META.retainer.label === 'Ongoing' && b.KIND_META.project.label === 'Project', 'two kinds: ongoing and project')
check(b.isOngoing({ service: 'seo' }) && b.isOngoing({ service: 'ai_seo' }) && b.isOngoing({ service: 'brand,email' }) && b.isOngoing({ service: 'linkedin_ads' }) && !b.isOngoing({ service: 'web' }) && !b.isOngoing({ service: 'design' }) && !b.isOngoing({ service: null }), 'ongoing is derived: an SEO service or a service with a plan')
check(b.elementKind({ service: 'google_ads' }) === 'retainer' && b.elementKind({ service: 'brand' }) === 'project', 'the kind column is written from the services')
check(b.LOG_KINDS.length === 11 && b.JOURNEY_KINDS.every(k => b.LOG_KINDS.includes(k)) && ['removed', 'impact', 'effort', 'moved', 'created', 'snapshot'].every(k => !b.JOURNEY_KINDS.includes(k)), 'journey kinds are a client-safe subset: no "Blueprint started", no snapshots, no scores')
check(b.suggestedSnapshotLabel(true, new Date(2026, 8, 3)) === 'Proposal, Sep 2026' && b.suggestedSnapshotLabel(false, new Date(2026, 8, 3)) === 'Review, Sep 2026', 'snapshots suggest a proposal for a prospect, a review otherwise')
check(plain(b.STRAPLINE) && plain(b.GLUE_LINE) && b.STRAPLINE.startsWith('We do not sell you services.'), 'strapline from the deck, no dollars, no dashes')

console.log('Services and zoom-ins')
check(b.SERVICE_IDS.includes('seo') && b.SERVICE_IDS.includes('web') && b.SERVICE_IDS.includes('brand') && b.SERVICE_IDS.every(s => b.SERVICES[s].label && b.SERVICES[s].department), 'every service has a label and a department')
let links = b.plannerLinks({ service: 'seo' }, 'c1')
check(links.map(l => l.id).join(',') === 'okr,sitemap,results' && links.map(l => l.label).join() === 'SEO plan,Sitemap,Results' && links[0].href === '/okr/c1' && links[1].href === '/sitemap/c1' && links[2].href === '/clients/c1/results', 'SEO zooms into the SEO plan, Sitemap and Results')
links = b.plannerLinks({ service: 'google_ads' }, 'c1')
check(links.length === 1 && links[0].href === '/paid-media/c1/google_ads' && links[0].label === 'Google Ads', 'Google Ads zooms into its plan, named by the service')
check(b.plannerLinks({ service: 'paid_social' }, 'c1')[0]?.href === '/paid-media/c1/paid_social' && b.plannerLinks({ service: 'linkedin_ads' }, 'c1')[0]?.label === 'Paid social', 'Paid social too, carrying its service; LinkedIn Ads lands on the Paid social plan')
check(b.plannerLinks({ service: 'organic_social' }, 'c1')[0]?.href === '/social/c1' && b.plannerLinks({ service: 'organic_social' }, 'c1')[0]?.label === 'Organic social' && b.plannerLinks({ service: 'email' }, 'c1')[0]?.href === '/email/c1' && b.plannerLinks({ service: 'email' }, 'c1')[0]?.label === 'Email', 'organic social and email zoom into their plans')
check(b.plannerLinks({ service: 'brand' }, 'c1').length === 0 && b.plannerLinks({ service: 'programmatic' }, 'c1').length === 0 && b.plannerLinks({ service: null }, 'c1').length === 0 && b.plannerLinks({ service: 'seo' }, null).length === 0, 'no zoom-in for brand or programmatic, for no service, or without a client')
check(b.serviceLabel('paid_social') === 'Paid social' && b.serviceLabel('custom') === 'custom' && b.serviceLabel(null) === '', 'service labels fall back to the key')
check(b.SERVICE_IDS.includes('ai_seo') && b.serviceLabel('ai_seo') === 'AI search', 'AI search is a service (key ai_seo), not "GEO"')
check(b.SERVICE_IDS.includes('linkedin_ads') && b.SERVICES.linkedin_ads.planner === 'paid_social' && b.SERVICE_IDS.includes('photo_video'), 'LinkedIn Ads and Photography and video are services')
check(['programmatic', 'spotify', 'chatgpt_ads'].every(k => !b.SERVICE_IDS.includes(k) && b.SERVICES[k]?.hidden && b.serviceLabel(k) !== k), 'Programmatic, Spotify and ChatGPT Ads ship hidden but still label old cards')
check(JSON.stringify(b.elementServices({ service: 'seo, ai_seo,seo' })) === '["seo","ai_seo"]' && b.elementServices({ service: null }).length === 0, 'an element carries a comma-separated list of services, de-duplicated')
check(b.serviceValue(['seo', 'ai_seo']) === 'seo,ai_seo' && b.serviceValue([]) === null, 'and stores them back the same way, null when empty')
check(b.serviceLine({ service: 'seo,ai_seo' }) === 'SEO · AI search' && b.serviceLine({ service: 'google_ads' }) === 'Google Ads' && b.serviceLine({}) === '', 'the pink line under a card is the services, not the old recommendation text')
links = b.plannerLinks({ service: 'ai_seo,google_ads,seo' }, 'c1')
check(links.map(l => l.id).join() === 'okr,sitemap,results,google_ads', 'several services zoom into each tool once')
check(b.plannerLineKey({ service: 'ai_seo' }) === 'seo' && b.plannerLineKey({ service: 'brand,email' }) === 'email' && b.plannerLineKey({ service: 'brand' }) === null, 'the planner line on a card follows its SEO or first planner service')
const running = b.activeServices([{ status: 'green', service: 'seo' }, { status: 'amber', service: 'ai_seo,google_ads' }, { status: 'grey', service: 'email' }])
check([...running].sort().join() === 'ai_seo,google_ads,seo', 'active services come from green and amber elements only')
const tools = b.activeTools(running, 'c1')
check(tools.map(t => t.id).join() === 'okr,sitemap,planner:google_ads' && tools[0].label === 'SEO plan' && tools[0].services.join() === 'seo,ai_seo' && tools[2].href === '/paid-media/c1/google_ads' && tools[2].label === 'Google Ads', 'running tools: the SEO tools and each running plan')
check(b.activeTools(new Set(['brand']), 'c1').length === 0 && b.activeTools(running, null).length === 0, 'nothing for services without a tool, or without a client')
check(b.toolLabel('SEO plan', ['seo', 'ai_seo']) === 'SEO plan (SEO, AI search)' && b.toolLabel('Hub', []) === 'Hub', 'tool names carry their services in brackets')
check(b.toolServices('okr').join() === 'seo,ai_seo' && b.toolServices('paid_social').join() === 'paid_social,linkedin_ads' && b.toolServices('email').join() === 'email', 'each tool knows the Blueprint services it covers')

console.log('Client stage')
check(b.STAGES.join(',') === 'prospect,active,past' && b.STAGES.every(s => b.STAGE_META[s].label && b.STAGE_META[s].badge), 'three stages with labels and badges')
check(JSON.stringify(b.stageFields('prospect')) === '{"stage":"prospect","is_active":false}' && b.stageFields('active').is_active === true && b.stageFields('past').is_active === false, 'stageFields writes both columns; only active is is_active')
check(b.clientStage({ stage: 'prospect', is_active: false }) === 'prospect' && b.clientStage({ is_active: true }) === 'active' && b.clientStage({ is_active: false }) === 'past' && b.clientStage({ stage: 'weird', is_active: true }) === 'active' && b.clientStage(null) === 'past', 'stage derived from is_active for rows written before the column')

console.log('Log rows')
const el = { id: 'e1', title: 'Show up when people search for what you sell', domain: 'be_findable' }
const entry = b.logEntry('bp1', 'status', { element: el, from: 'grey', to: 'amber' })
check(entry.id && entry.blueprint_id === 'bp1' && entry.element_id === 'e1' && entry.element_title === el.title && entry.domain === 'be_findable' && entry.from_value === 'grey' && entry.to_value === 'amber' && entry.note === null && entry.created_at, 'log rows carry a client-generated id, the time and the change')
check(entry.actor_name === 'Dev User' && entry.actor_id === 0, 'outside WordPress the actor is the dev user')
check(b.logEntry('bp1', 'next_up', { element: el, to: true }).to_value === 'true' && b.logEntry('bp1', 'created').element_id === null && b.logEntry('bp1', 'note', { note: 'x' }).note === 'x', 'values are stored as strings; board-level rows have no element')
check(b.describeLogEntry({ kind: 'created' }) === 'Blueprint started.', 'created')
check(b.describeLogEntry({ kind: 'added', element_title: 'X' }) === 'X added to the plan.' && b.describeLogEntry({ kind: 'removed', element_title: 'X' }) === 'X taken off the plan.', 'added and removed')
check(b.describeLogEntry({ kind: 'moved', element_title: 'X', to_value: 'be_known' }) === 'X moved to Be Known and Trusted.' && b.describeLogEntry({ kind: 'moved', element_title: 'X', to_value: 'zzz' }) === 'X moved to another column.', 'moved names the column')
check(b.describeLogEntry({ kind: 'status', element_title: 'X', to_value: 'green' }) === 'X is on track.' && b.describeLogEntry({ kind: 'status', element_title: 'X', to_value: 'amber' }) === 'X is ready for a lift.' && b.describeLogEntry({ kind: 'status', element_title: 'X', to_value: 'grey' }) === 'X moved to later.', 'status uses the journey wording: on track, ready for a lift, later')
check(b.describeLogEntry({ kind: 'next_up', element_title: 'X', to_value: 'true' }) === 'X is the next move.' && b.describeLogEntry({ kind: 'next_up', element_title: 'X', to_value: '1' }) === 'X is the next move.' && b.describeLogEntry({ kind: 'next_up', element_title: 'X', to_value: '0' }) === 'X is no longer the next move.', 'next move on and off, however the boolean was stored')
check(b.describeLogEntry({ kind: 'impact', element_title: 'X', to_value: 'high' }) === 'X: impact set to High.' && b.describeLogEntry({ kind: 'effort', element_title: 'X', to_value: 'low' }) === '', 'impact reads internally; old effort rows read as nothing')
check(b.describeLogEntry({ kind: 'note', note: 'Met the CEO.' }) === 'Met the CEO.' && b.describeLogEntry({ kind: 'note', note: '' }) === '', 'notes read as written; empty notes vanish')
check(b.describeLogEntry({ kind: 'snapshot', to_value: 'Proposal, Mar 2026' }) === 'Snapshot saved: Proposal, Mar 2026.' && b.describeLogEntry({ kind: 'snapshot' }) === 'Snapshot saved.', 'snapshot with and without a label')
check(b.describeLogEntry({ kind: 'stage', to_value: 'active' }) === 'Signed on as a client.' && b.describeLogEntry({ kind: 'stage', to_value: 'past' }) === 'Client stage changed to past.', 'stage changes')
check(b.describeLogEntry({ kind: 'weird' }) === '' && b.describeLogEntry({ kind: 'added' }) === 'An item added to the plan.', 'unknown kinds vanish; a missing title falls back')

console.log('The journey')
const log = [
  { id: 'a', kind: 'created', created_at: '2026-03-02T12:00:00Z' },
  { id: 'b', kind: 'added', element_title: 'X', created_at: '2026-03-05T12:00:00Z' },
  { id: 'c', kind: 'impact', element_title: 'X', to_value: 'high', created_at: '2026-03-06T12:00:00Z' },
  { id: 'd', kind: 'removed', element_title: 'Y', created_at: '2026-04-03T12:00:00Z' },
  { id: 'e', kind: 'status', element_title: 'X', to_value: 'green', created_at: '2026-04-09T12:00:00Z' },
  { id: 'f', kind: 'note', note: '', created_at: '2026-04-10T12:00:00Z' },
]
let j = b.buildJourney([...log].reverse())
check(j.length === 2 && j[0].key === '2026-03' && j[0].label === 'March 2026' && j[1].key === '2026-04' && j[1].label === 'April 2026', 'journey grouped by month, oldest first, whatever order the log arrived in')
check(j[0].entries.map(e => e.id).join(',') === 'a,b,c' && j[1].entries.map(e => e.id).join(',') === 'd,e', 'every kind internally; empty notes dropped')
j = b.buildJourney(log, { clientOnly: true })
check(j[0].entries.map(e => e.id).join(',') === 'b' && j[1].entries.map(e => e.id).join(',') === 'e', 'the client view hides "Blueprint started", impact changes and removals')
check(j[1].entries[0].text === 'X is on track.', 'entries carry their sentence')
check(b.buildJourney([{ id: 'z', kind: 'created', created_at: 'nope' }])[0].label === 'Undated' && b.buildJourney(null).length === 0, 'bad dates group as undated; no log, no journey')
check(b.monthLabel('2026-12-15T12:00:00Z') === 'December 2026' && b.monthLabel('x') === '', 'month label')
const busy = [
  { id: 'c0', kind: 'created', created_at: '2026-03-02T01:00:00Z' },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `ad${i}`, kind: 'added', element_title: `Item ${i}`, created_at: `2026-03-02T02:00:${String(i).padStart(2, '0')}Z` })),
  { id: 's1', kind: 'snapshot', to_value: 'Proposal, Mar 2026', created_at: '2026-03-02T03:00:00Z' },
  { id: 'st', kind: 'stage', to_value: 'active', created_at: '2026-03-10T03:00:00Z' },
  { id: 'n1', kind: 'note', note: 'We agreed to start with the brand.', created_at: '2026-03-10T04:00:00Z' },
  { id: 'ad20', kind: 'added', element_title: 'Late one', created_at: '2026-03-10T05:00:00Z' },
  { id: 'nx', kind: 'next_up', element_title: 'Item 1', to_value: '0', created_at: '2026-03-11T05:00:00Z' },
]
j = b.buildJourney(busy, { clientOnly: true })
check(j[0].entries.map(e => e.text).join(' | ') === '12 items added to the plan. | Signed on as a client. | We agreed to start with the brand. | Late one added to the plan.', 'a day of additions reads as one line; no "Blueprint started", snapshot or cleared next move for the client; notes and signing on stay')
check(j[0].entries[0].titles.length === 12 && j[0].entries[0].titles[0] === 'Item 0', 'the batched line keeps the titles it stands for')
check(b.buildJourney(busy)[0].entries.map(e => e.kind).join() === 'created,added,snapshot,stage,note,added,next_up', 'internally everything shows, additions batched the same way')

console.log('Board helpers')
const els = [
  { id: '1', domain: 'be_findable', status: 'green', next_up: false, impact: 'high', sort_order: 1 },
  { id: '2', domain: 'be_findable', status: 'grey', next_up: true, impact: 'medium', sort_order: 0 },
  { id: '3', domain: 'be_remembered', status: 'amber', next_up: 1, impact: 'high', sort_order: 0 },
  { id: '4', domain: 'be_known', status: 'grey', next_up: '0', impact: 'low', sort_order: 0 },
]
const groups = b.groupByDomain(els)
check(Object.keys(groups).join(',') === b.DOMAIN_IDS.join(',') && groups.be_there.length === 0 && groups.be_worth_choosing.length === 0, 'every column present, empty ones included')
check(groups.be_findable.map(e => e.id).join(',') === '2,1', 'columns sorted by sort_order')
check(b.nextMoves(els).map(e => e.id).join(',') === '2,3', 'next moves in board order; true and 1 both count, "0" does not')
check(b.isNextMove({ next_up: 1 }) && b.isNextMove({ next_up: 'true' }) && !b.isNextMove({ next_up: '0' }) && !b.isNextMove(null), 'the flag reads however it was stored')
const s = b.boardSummary(els)
check(s.total === 4 && s.green === 1 && s.amber === 1 && s.grey === 2 && s.nextUp === 2 && s.highImpact === 2, 'summary counts')
check(s.byDomain.be_findable.join(',') === 'green,grey' && s.byDomain.be_there.length === 0, 'statuses per column for the home tiles')
check(b.nextSortOrder(els, 'be_findable') === 2 && b.nextSortOrder(els, 'be_there') === 0, 'new elements land at the end of their column')
check(b.boardSummary(null).total === 0 && b.nextMoves(undefined).length === 0 && b.groupByDomain(undefined).be_findable.length === 0, 'helpers tolerate missing lists')

console.log('Library copies')
const libEl = { id: 'lib-1', domain: 'be_findable', kind: 'project', service: 'seo', title: 'T', what: 'w', why: 'y', includes: 'i', impact: 'high', effort: 'low' }
const copy = b.newElementFromLibrary(libEl, 'bp1', 3, { status: 'amber', next_up: true })
check(copy.id && copy.id !== 'lib-1' && copy.library_id === 'lib-1' && copy.blueprint_id === 'bp1' && copy.sort_order === 3, 'a board copy gets its own id and remembers the library item')
check(copy.title === 'T' && copy.what === 'w' && copy.why === 'y' && copy.includes === 'i' && copy.impact === 'high' && copy.status === 'amber' && copy.next_up === true && copy.service === 'seo', 'the copy carries the text, impact, service, status and flag')
check(copy.kind === 'retainer' && !('recommend' in copy) && !('examples' in copy) && !('effort' in copy), 'the kind is derived from the services (not copied); no recommend, examples or effort')
check(b.newElementFromLibrary(libEl, 'bp1', 0).status === 'grey' && b.newElementFromLibrary(libEl, 'bp1', 0).next_up === false, 'copies start grey and unflagged unless told otherwise')
const bespoke = b.newBespokeElement('bp1', 'be_known', 'Something new', 0)
check(bespoke.library_id === null && bespoke.domain === 'be_known' && bespoke.title === 'Something new' && bespoke.kind === 'project' && bespoke.service === null && bespoke.status === 'grey' && bespoke.next_up === false && bespoke.what === '' && bespoke.impact === 'medium', 'bespoke items default to a grey project with empty copy')
const bespokeAds = b.newBespokeElement('bp1', 'be_there', 'Ads', 0, { service: 'google_ads' })
check(bespokeAds.service === 'google_ads' && bespokeAds.kind === 'retainer', 'a bespoke item can name a service, and its kind follows')
const keys = JSON.stringify(Object.keys(copy).sort())
check(keys === JSON.stringify(Object.keys(bespoke).sort()) && keys === JSON.stringify(Object.keys(b.newElementFromLibrary({ domain: 'be_there', title: 'x' }, 'bp1', 0)).sort()), 'every produced row has the same keys (bulk inserts need identical keys)')

console.log('Starting points')
const library = [
  { id: 'l1', domain: 'be_findable', kind: 'retainer', service: 'seo', title: 'A' },
  { id: 'l2', domain: 'be_findable', kind: 'retainer', service: 'seo', title: 'B' },
  { id: 'l3', domain: 'be_worth_choosing', kind: 'project', service: 'web', title: 'C' },
]
const tplEls = [
  { template_id: 't1', library_id: 'l3', default_status: 'green', default_next_up: 0, sort_order: 2 },
  { template_id: 't1', library_id: 'l1', default_status: 'grey', default_next_up: 1, sort_order: 0 },
  { template_id: 't1', library_id: 'gone', default_status: 'grey', default_next_up: 0, sort_order: 1 },
  { template_id: 't2', library_id: 'l2', default_status: 'grey', default_next_up: 0, sort_order: 0 },
]
const applied = b.applyTemplate({ id: 't1' }, tplEls, library, 'bp1')
check(applied.map(e => e.library_id).join(',') === 'l1,l3', 'rows follow the template order; other templates and missing library elements are skipped')
check(applied[0].next_up === true && applied[0].status === 'grey' && applied[1].status === 'green' && applied[1].next_up === false, 'suggested status and next-move flag applied')
check(applied.every(e => e.blueprint_id === 'bp1') && applied[0].sort_order === 0 && applied[1].sort_order === 0, 'sort_order counts per column')
check(b.applyTemplate({ id: 't9' }, tplEls, library, 'bp1').length === 0, 'an unknown template applies nothing')

console.log('Snapshots')
const snap = b.snapshotFromBoard({ goal: 'G', summary: 'S' }, els, [{ id: 'a1', element_id: '3', sort_order: 1 }, { id: 'a0', element_id: '3', sort_order: 0 }])
check(snap.version === 1 && snap.goal === 'G' && snap.summary === 'S' && snap.taken_at, 'a snapshot carries the goal, the summary and the time')
check(snap.elements.map(e => e.id).join(',') === '2,1,4,3', 'elements stored in board order (column, then sort_order)')
check(snap.elements[3].attachments.map(a => a.id).join(',') === 'a0,a1' && snap.elements[0].attachments.length === 0, 'attachments nested under their element, in order')
check(b.snapshotFromBoard(null, null).elements.length === 0 && b.snapshotFromBoard(null, null).goal === '', 'an empty board snapshots cleanly')
check(b.shortDate('2026-03-12T12:00:00Z').includes('2026') && b.shortDate('nope') === '', 'short date')

console.log('The default library')
const seed = lib.blueprintSeed()
check(seed.elements.length === 25 && lib.LIBRARY.length === 25 && lib.LIBRARY_KEYS.length === 25, 'twenty-five elements')
check(seed.version === 4 && lib.SEED_VERSION === 4 && seed.changes[2].added.every(k => lib.libraryByKey(k)) && seed.changes[3].added.length === 0, 'seed version 4; version 2 names the items it added, version 3 adds none')
check(seed.changes[4].added.join() === 'leading_site,showcase_site,physical_brand' && seed.changes[4].added.every(k => lib.libraryByKey(k)), 'version 4 adds the industry-leading and shows-off-your-work websites and the signs, vehicles and uniforms item')
check(Object.entries(seed.changes[4].was).every(([k, fields]) => lib.libraryByKey(k) && Object.entries(fields).every(([f, was]) => ['title', 'what', 'why', 'includes'].includes(f) && was && was !== lib.libraryByKey(k)[f])), 'version 4 records the old title and copy it replaces, each different from the new')
check(seed.changes[4].was.web_support.title === 'A site that keeps getting better' && seed.changes[4].was.modular_site.title === 'A website that wins the enquiry' && lib.libraryByKey('modular_site').title === 'A website that turns visitors into enquiries', 'version 4 retires the headlines nobody could picture')
check(Object.values(seed.changes[4].was).every(f => !f.title || !lib.LIBRARY.some(e => e.title === f.title)), 'no retired headline is still in use')
check([2, 3].every(v => Object.entries(seed.changes[v].was).every(([k, fields]) => lib.libraryByKey(k) && Object.entries(fields).every(([f, was]) => ['what', 'why', 'includes'].includes(f) && was && was !== lib.libraryByKey(k)[f]))), 'every recorded old text belongs to a real item, is a copy field still in the database, and differs from the new one')
check(Object.keys(seed.changes[3].was).length === 21 && !seed.changes[3].was.design_support, 'version 3 rewrites every "What it includes" except the one that was already plain')
check(seed.changes[3].was.seo.includes.includes('higher tiers') && seed.changes[3].was.modular_site.includes.includes('30-day warranty'), 'version 3 records the exact text it replaces')
check(lib.LIBRARY.every(e => !/\$\s?\d/.test([e.what, e.why, e.includes].join(' '))), 'no dollar figures in the library')
const JARGON = /rounds of refinement|warranty|flighting|typographic|information architecture|segmentation|repurposing|essentials or advanced|font suite|design continuum|proposition statement|content pillars|funnel|performance max|remarketing|\bUX\b|\bCMS\b|allowance|tiers?\b|OKR|schema|\\bentity|citations|collateral|mockups?|content engine|creatives\b|SEO Foundations/i
check(lib.LIBRARY.every(e => !JARGON.test(`${e.what} ${e.includes}`)), 'the copy the client reads is plain: no scope-of-work words or jargon')
check(seed.templates.length === 4 && seed.templates.every(t => t.name && Array.isArray(t.elements) && t.elements.length >= 4), 'four starting points, each with a handful of elements')
check(new Set(seed.elements.map(e => e.key)).size === 25 && new Set(seed.elements.map(e => e.title)).size === 25, 'keys and titles are unique')
check(['leading_site', 'showcase_site', 'modular_site', 'custom_site', 'ecommerce'].every(k => lib.libraryByKey(k)?.domain === 'be_worth_choosing' && lib.libraryByKey(k)?.service === 'web'), 'five ways to frame a website, all under Be Worth Choosing')
check(lib.libraryByKey('physical_brand')?.domain === 'be_known' && lib.libraryByKey('physical_brand')?.kind === 'project', 'signs, vehicles and uniforms is a brand project')
check(seed.templates.find(t => t.name.startsWith('Builder')).elements.some(r => r.key === 'showcase_site') && seed.templates.find(t => t.name.startsWith('Law')).elements.some(r => r.key === 'leading_site'), 'starting points pick the website framing that fits the industry')
check(seed.elements.every(e => b.DOMAIN_IDS.includes(e.domain) && b.KINDS.includes(e.kind) && b.LEVELS.includes(e.impact) && !('effort' in e)), 'every item uses a known column, kind and impact; no effort')
check(seed.elements.every(e => e.kind === b.elementKind(e)), 'each item\'s kind is the one its services give')
check(seed.elements.every(e => b.elementServices(e).every(k => b.SERVICES[k])), 'services are known keys (hidden ones included, so their cards keep a label)')
check(lib.libraryByKey('geo')?.service === 'seo,ai_seo', 'the AI search item is SEO and AI search')
check(b.DOMAIN_IDS.every(d => seed.elements.some(e => e.domain === d)), 'every column has at least one element')
const copyFields = ['title', 'what', 'why', 'includes']
check(seed.elements.every(e => copyFields.every(f => typeof e[f] === 'string' && e[f]) && !('recommend' in e) && !('examples' in e)), 'every item says what it is, why it matters and what it includes; the dropped fields are gone')
check(seed.elements.every(e => copyFields.every(f => plain(e[f]))) && seed.templates.every(t => plain(t.name) && plain(t.description || '')), 'no dollar figures or dashes anywhere in the library copy')
check(seed.elements.some(e => e.key === 'modular_site') && seed.elements.some(e => e.key === 'custom_site'), 'modular and custom websites are separate elements')
check(['seo', 'google_ads', 'paid_social', 'organic_social', 'email'].every(k => seed.elements.some(e => e.key === k && e.kind === 'retainer' && e.service === k)), 'the plan-backed ongoing items are present and linked to their service')
check(lib.libraryByKey('seo')?.domain === 'be_findable' && lib.libraryByKey('nope') === null, 'lookup by key')
const keySet = new Set(seed.elements.map(e => e.key))
check(seed.templates.every(t => t.elements.every(r => keySet.has(typeof r === 'string' ? r : r.key) && (!r.status || b.STATUSES.includes(r.status)))), 'starting points refer to real items with known statuses')

console.log('Platform settings lists')
const defaults = [{ key: 'a', label: 'A', planner: 'x' }, { key: 'b', label: 'B', planner: '' }]
let merged = ol.mergeList(defaults, null, 'full')
check(JSON.stringify(merged) === JSON.stringify(defaults), 'no overrides: the defaults, unchanged')
merged = ol.mergeList(defaults, { items: { a: { label: 'Alpha', planner: '' }, c: { label: 'C' } }, order: ['c', 'b'] }, 'full', [{ key: 'label', type: 'text' }, { key: 'planner', type: 'choice' }])
check(merged.map(r => r.key).join() === 'c,b,a' && merged[2].label === 'Alpha' && merged[2].planner === '' && merged[0].label === 'C', 'full lists: renames, additions, order, and an empty choice is a real answer')
merged = ol.mergeList(defaults, { items: { a: { label: '' }, z: { label: 'Z' } }, order: ['b', 'a'] }, 'labels')
check(merged.map(r => r.key).join() === 'a,b' && merged[0].label === 'A', 'labels lists: no new keys, no reordering, and empty text never blanks a name')
merged = ol.mergeList(defaults, { items: { b: { hidden: true } } }, 'full')
check(merged[1].hidden === true && merged.length === 2, 'hidden entries are kept, flagged, so old records keep their label')
const svc = ol.listById('blueprint.services')
check(ol.buildOverride(svc, ol.listDefaults('blueprint.services'), ol.listDefaults('blueprint.services').map(r => ({ ...r }))) === null, 'saving an unchanged list saves nothing')
const edited = ol.listDefaults('blueprint.services').map(r => (r.key === 'seo' ? { ...r, label: 'Search' } : r)).concat([{ key: 'tiktok', label: 'TikTok ads', department: 'Marketing', planner: '', retainer: '' }])
const value = ol.buildOverride(svc, ol.listDefaults('blueprint.services'), edited)
check(JSON.stringify(value.items.seo) === '{"label":"Search"}' && value.items.tiktok.label === 'TikTok ads' && value.order.at(-1) === 'tiktok', 'only the changes are saved, with every field of an added entry and the order')
check(ol.LISTS.filter(l => l.fields).every(l => ol.listDefaults(l.id)?.length), 'every editable list has registered its defaults')

console.log('Registry')
check(apps.BLUEPRINT_APP.id === 'blueprint' && apps.BLUEPRINT_APP.name === 'Blueprint' && apps.BLUEPRINT_APP.status === 'live' && apps.BLUEPRINT_APP.href === '/blueprint' && apps.BLUEPRINT_APP.clientHref('c1') === '/clients/c1/blueprint' && apps.BLUEPRINT_APP.icon, 'the Blueprint is an app; a client\'s Blueprint is /clients/:client/blueprint')
check(apps.ALL_APPS.includes(apps.BLUEPRINT_APP) && apps.getApp('blueprint') === apps.BLUEPRINT_APP && apps.BETA_APPS.length === 0, 'registered in ALL_APPS, findable by id, nothing left in beta')
check(apps.PLANNER_ROUTE_APPS.length === 3 && apps.PLANNER_ROUTE_APPS.every(a => a.services.length > 0) && !apps.PLANNER_ROUTE_APPS.includes(apps.BLUEPRINT_APP), 'planner routes iterate only the apps with services, so nothing renders a ServicePlanner at /blueprint/:id')
check(apps.PLANNER_ROUTE_APPS.find(a => a.id === 'paid-media')?.services.join() === 'google_ads,paid_social' && apps.PLANNER_ROUTE_APPS.find(a => a.id === 'email')?.services.join() === 'email', 'each planner app knows the plans it covers')

console.log('Client tabs and the Client view')
const ct = await import('../src/lib/clientTools.js')
const acme = { id: 'c1', name: 'Acme', is_active: true, stage: 'active' }
const sources = { active: new Set(['seo', 'google_ads']), retainers: { social_media: 1200 }, plans: { email: { id: 'p' } } }
let tabs = ct.clientTabs(acme, sources)
check(tabs.map(t => t.id).join(',') === 'overview,blueprint,journey,okr,sitemap,google_ads,paid_social,organic_social,email,results,support', 'the team sees every tab: Overview, Blueprint, Customer journey, SEO plan, Sitemap, the running plans, Results, Support')
check(ct.clientTabs(acme, sources, { can: k => !['blueprint', 'plan_email'].includes(k) }).map(t => t.id).join(',') === 'overview,journey,okr,sitemap,google_ads,paid_social,organic_social,results,support', 'a tab switched off in Team access drops out')
tabs = ct.clientTabs(acme, sources, { clientView: true })
check(tabs.map(t => t.id).join(',') === 'blueprint,journey,okr,sitemap,google_ads,paid_social,organic_social,email,results,support', 'the client view drops the Overview and keeps the rest (the Sitemap goes read only)')
check(ct.INTERNAL_TABS.join() === 'overview', 'the Overview is the one internal tab (Support shows the hub as the client sees it in Client view)')
check(ct.clientTabs({ id: 'p1', name: 'Pros', stage: 'prospect' }, { ...sources, tools: {} }, { clientView: true }).map(t => t.id).join() === 'blueprint', 'a prospect has the Blueprint only')
check(ct.clientTabs({ id: 'p1', name: 'Pros', stage: 'prospect' }, { tools: { journey: true } }).map(t => t.id).join() === 'blueprint,journey' && ct.clientTabs({ id: 'p1', name: 'Pros', stage: 'prospect' }, { tools: {} }, { pathname: '/clients/pros/journey' }).map(t => t.id).join() === 'blueprint,journey', 'a prospect gets a Customer journey once it is started, or while on it')
check(ct.clientTabs(acme, { tools: { journey: true } }).map(t => t.id).join() === 'overview,journey,support' && ct.hasAnyTool({ tools: { journey: true } }), 'an audience brings the Customer journey tab')
const teamTabs = ct.clientTabs(acme, sources)
check(ct.activeTab(teamTabs, '/paid-media/acme/google_ads') === 'google_ads' && ct.activeTab(teamTabs, '/clients/acme/results') === 'results' && ct.activeTab(teamTabs, '/clients/acme') === 'overview' && ct.activeTab(teamTabs, '/clients/acme/blueprint') === 'blueprint', 'the current tab follows the path, longest match first')


console.log('Empty tabs and Get started')
const none = { tools: { seo_plan: false, sitemap: false } }
check(ct.clientTabs(acme, none).map(t => t.id).join() === 'overview,support', 'a client with nothing has just Overview and Support')
check(!ct.hasAnyTool(none) && ct.hasAnyTool({ tools: null }) && ct.hasAnyTool({}), 'nothing yet offers Get started; not while loading, nor for older callers')
check(ct.clientTabs(acme, { tools: null }).map(t => t.id).join() === 'overview,support', 'while loading only the fixed tabs show')
check(ct.clientTabs(acme, none, { pathname: '/sitemap/acme' }).map(t => t.id).join() === 'overview,sitemap,support', 'the tab of the page you are on always shows')
check(ct.clientTabs(acme, { tools: { sitemap: true } }).map(t => t.id).join() === 'overview,sitemap,results,support' && ct.hasAnyTool({ tools: { sitemap: true } }), 'a sitemap brings its tab and Results')
check(ct.clientTabs(acme, { tools: {}, hasBoard: true, elements: 0, goal: '' }).every(t => t.id !== 'blueprint') && ct.clientTabs(acme, { tools: {}, hasBoard: true, elements: 0, goal: 'Grow' }).some(t => t.id === 'blueprint'), 'an empty Blueprint stays hidden; a goal shows it')
check(ct.clientTabs(acme, { tools: {}, retainers: { seo: 1500 } }).map(t => t.id).join() === 'overview,okr,support', 'an SEO retainer shows the SEO plan, ready to plan')
check(ct.clientTabs(acme, none, { clientView: true }).every(t => !['blueprint', 'okr', 'sitemap', 'results'].includes(t.id)), 'the client sees nothing empty')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

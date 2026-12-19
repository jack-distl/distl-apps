// Tests for client URLs (src/lib/clientRoutes.js): clients are addressed by
// name (/okr/amped-digital), and the id links from before still resolve.
//
//   node scripts/client-routes.test.mjs

const r = await import('../src/lib/clientRoutes.js')
const sp = await import('../src/lib/servicePlanner.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

const amped = { id: '6f1c2d4e-0000-4000-8000-000000000001', name: 'Amped Digital' }
const cafe = { id: '6f1c2d4e-0000-4000-8000-000000000002', name: 'Café Ōra & Co.' }
const blank = { id: '6f1c2d4e-0000-4000-8000-000000000003', name: '!!!' }
const clients = [amped, cafe, blank]

console.log('Slugs')
check(r.slugify('Amped Digital') === 'amped-digital', 'lower case, spaces become hyphens')
check(r.clientSlug(cafe) === 'cafe-ora-co', 'accents dropped, punctuation collapsed')
check(r.clientSlug(blank) === blank.id, 'a name with nothing usable falls back to the id')
check(r.clientSlug('c1') === 'c1', 'a plain segment passes through')

console.log('Paths')
check(r.clientPath('okr', amped) === '/okr/amped-digital', 'OKR Planner')
check(r.clientPath('clients', amped, 'results') === '/clients/amped-digital/results', 'extra segments')
check(sp.plannerHref('google_ads', amped) === '/paid-media/amped-digital/google_ads', 'planner links use the name too')
check(sp.plannerHref('email', 'c1') === '/email/c1', 'and still take a plain segment')

console.log('Resolving')
check(r.findClientByRef(clients, 'amped-digital') === amped, 'by name')
check(r.findClientByRef(clients, 'Amped-Digital') === amped, 'case does not matter')
check(r.findClientByRef(clients, amped.id) === amped, 'old id links still work')
check(r.findClientByRef(clients, 'nobody') === undefined && r.findClientByRef([], 'amped-digital') === undefined, 'unknown, or not loaded yet')

console.log(failures ? `\n${failures} FAILED` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

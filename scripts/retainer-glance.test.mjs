// pnpm test:retainers: the maths behind Retainers at a glance (lib/retainerGlance.js)
import assert from 'node:assert/strict'
import { buildRetainerGlance, dollars } from '../src/lib/retainerGlance.js'

const now = new Date(2026, 11, 20) // Dec 2026: points Mar, Jun, Sep, Dec
const clients = [
  { id: 'a', name: 'Alpha', stage: 'active', created_at: '2025-01-01' },
  { id: 'b', name: 'Bravo', stage: 'active', created_at: '2026-08-10' },
  { id: 'c', name: 'Charlie', stage: 'past' },
  { id: 'd', name: 'Delta', stage: 'prospect' },
  { id: 'x', name: 'Example', stage: 'active', is_example: true },
  { id: 'e', name: 'Echo', is_active: true },
]
const retainers = {
  a: { seo: 2700, google_ads: 1500 },
  b: { email: 900 },
  c: { seo: 5000 }, d: { seo: 5000 }, x: { seo: 9000 },
  e: { social_media: 1200 },
}
const periods = [
  // Alpha's SEO was 1,800 for Jan to Jun, then the client retainer (2,700)
  { clientId: 'a', key: 'seo', plan: 'seo', startYear: 2026, startMonth: 1, endYear: 2026, endMonth: 6, retainer: 1800 },
  // Alpha's Google Ads plans: started in Jul
  { clientId: 'a', key: 'google_ads', plan: 'google_ads', startYear: 2026, startMonth: 7, endYear: 2026, endMonth: 12, retainer: 2000 },
  // Echo: paid and organic social share one retainer, and add up while both run
  { clientId: 'e', key: 'social_media', plan: 'paid_social', startYear: 2026, startMonth: 10, endYear: 2026, endMonth: 12, retainer: 800 },
  { clientId: 'e', key: 'social_media', plan: 'organic_social', startYear: 2026, startMonth: 10, endYear: 2026, endMonth: 12, retainer: 700 },
]
const g = buildRetainerGlance({ clients, retainers, periods }, { now })

assert.deepEqual(g.labels, ['Mar', 'Jun', 'Sep', 'Dec'])
assert.deepEqual(g.clients.map(c => c.name), ['Alpha', 'Echo', 'Bravo'], 'only active, non-example clients, biggest first')
const a = g.clients.find(c => c.id === 'a')
assert.deepEqual(a.byService.seo, [1800, 1800, 2700, 2700], 'a period retainer wins while it runs')
assert.deepEqual(a.byService.google_ads, [1500, 1500, 2000, 2000], 'outside any period, the client retainer as it is now')
assert.equal(a.change, 0)
const b = g.clients.find(c => c.id === 'b')
assert.deepEqual(b.byService.email, [0, 0, 900, 900], 'nothing before the client started')
const e = g.clients.find(c => c.id === 'e')
assert.deepEqual(e.byService.social_media, [1200, 1200, 1200, 1500], 'shared retainers add up across plans')
assert.equal(e.change, 300)
assert.deepEqual(g.services, ['seo', 'google_ads', 'social_media', 'email'])
assert.deepEqual(g.totals, [4500, 4500, 6800, 7100])
assert.equal(g.byService.seo[3], 2700)
assert.equal(dollars(43800), '$43,800')
console.log('Retainers at a glance: ok')

// Tests for Pip's own brain (src/lib/assistant/scripts.js): finding the
// client, service and page a question is about, the hours maths, and the
// answers themselves, on made-up data with no database.
//
//   node scripts/assistant.test.mjs

const s = await import('../src/lib/assistant/scripts.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

const now = new Date(2026, 11, 19) // 19 Dec 2026
const clients = [
  { id: 'c1', name: 'Amped Digital', abbreviation: 'AMP', stage: 'active', is_active: true, monthly_retainer: 0 },
  { id: 'c2', name: 'Summit Homes', abbreviation: 'SUM', stage: 'active', is_active: true, monthly_retainer: 0 },
  { id: 'c3', name: 'Bluewater Dental', abbreviation: 'BWD', stage: 'prospect', is_active: false, monthly_retainer: 0 },
  { id: 'c4', name: 'Old Mate Co', abbreviation: 'OMC', stage: 'past', is_active: false, monthly_retainer: 1000 },
]
const retainers = [
  { client_id: 'c1', service_type: 'seo', monthly_amount: 3600 },
  { client_id: 'c1', service_type: 'google_ads', monthly_amount: 1800 },
  { client_id: 'c2', service_type: 'seo', monthly_amount: 1800 },
  { client_id: 'c2', service_type: 'email', monthly_amount: 900 },
]
const kr = (am, seo) => ({ task: 't', am_hours: am, seo_hours: seo })
const okr = [
  { id: 'p1', client_id: 'c1', start_month: 10, start_year: 2026, end_month: 12, end_year: 2026, goal: 'Win local search', seo_retainer: null, offsite_allowance_percent: 0, adhoc_percent: 10, account_management_percent: 5,
    okr_objectives: [{ id: 'o1', title: 'Fix the service pages', is_actioned: true, sort_order: 0, okr_key_results: [kr(2, 10), kr(0, 8)] }, { id: 'o2', title: 'Link building', is_actioned: false, sort_order: 1, okr_key_results: [] }] },
  { id: 'p2', client_id: 'c2', start_month: 10, start_year: 2026, end_month: 12, end_year: 2026, goal: 'Grow enquiries', seo_retainer: null, offsite_allowance_percent: 0, adhoc_percent: 10, account_management_percent: 5,
    okr_objectives: [{ id: 'o3', title: 'Content', is_actioned: true, okr_key_results: [kr(10, 30)] }] },
]
const plans = [{ id: 'g1', client_id: 'c1', service: 'google_ads', start_month: 10, start_year: 2026, end_month: 12, end_year: 2026, goal: 'More leads at $80 each', retainer: 1800, media_spend: 5000 }]
const data = {
  clients: async () => clients,
  retainers: async () => retainers,
  okrPeriods: async () => okr,
  servicePlans: async () => plans,
  blueprint: async id => (id === 'c1' ? { goal: 'Own the local market', summary: 'Strong base', blueprint_elements: [{ title: 'SEO', service: 'seo', status: 'green', next_up: false }, { title: 'Email nurture', service: 'email', status: 'grey', next_up: true, why: 'Leads go cold' }] } : null),
  blueprintServices: async () => [{ client_id: 'c3', blueprint_elements: [{ service: 'google_ads', status: 'amber' }] }],
  reviews: async () => ({ sitemap_versions: [
    { id: 'v1', name: 'Jul – Sep 2026', type: 'review', period_end: '2026-09-30', sitemap_version_page_metrics: [{ clicks: 100, impressions: 1000, position: 10 }] },
    { id: 'v2', name: 'Oct – Dec 2026', type: 'review', period_end: '2026-12-31', sitemap_version_page_metrics: [{ clicks: 150, impressions: 1500, position: 8 }] },
  ] }),
  processPages: async () => (await import('../src/lib/processLibrary.js')).PROCESS_PAGES,
}
const ask = (q, extra = {}) => s.answer(q, { data, can: () => true, isAdmin: true, now, ...extra })

console.log('Finding things')
check(s.findClient('whats the retainer for amped digital', clients)?.id === 'c1', 'client by full name')
check(s.findClient('how is summit going', clients)?.id === 'c2', 'client by a distinctive word')
check(s.findClient('hours left for AMP', clients)?.id === 'c1', 'client by abbreviation')
check(s.findClient('what are we working on', clients, '/okr/summit-homes')?.id === 'c2', 'client on screen when none named')
check(s.findClient('who is on email', clients) === null, 'no client when none named')
check(s.findService('who runs paid social')?.key === 'paid_social', 'paid social over organic')
check(s.findService('any facebook ads clients')?.key === 'paid_social', 'facebook ads is paid social')
check(s.findService('PPC clients')?.key === 'google_ads', 'PPC is Google Ads')
check(s.findService('newsletter process')?.key === 'email', 'newsletter is email')

console.log('Hours')
const h = s.seoPeriodHours(okr[0], 3600)
// 3600 × 3 = 10800 / 180 = 60h; ad hoc 6 → 54 pool; AM 3 → 51 available; 20 planned
check(h.available === 51 && h.planned === 20 && h.left === 31, 'same maths as the SEO plan summary line')

console.log('Answers')
let r = await ask("what's amped digital's retainer?")
check(r.text.includes('$5,400') && r.text.includes('30h'), 'client retainer total and hours')
r = await ask('google ads retainer for amped')
check(r.text.includes('$1,800') && !r.text.includes('$5,400'), 'one service retainer')
r = await ask('who is on google ads?')
check(r.text.includes('Amped Digital') && r.text.includes('Bluewater Dental') && !r.text.includes('Summit'), 'who is on a service: retainer, plan and Blueprint')
r = await ask('who is over their hours?')
check(r.text.includes('Summit Homes') && /over/.test(r.text), 'over hours across clients')
r = await ask('hours left for amped digital')
check(r.text.includes('31h left'), 'hours left for one client')
r = await ask('what are we working on for amped digital')
check(r.text.includes('Fix the service pages') && r.text.includes('Parked') && r.text.includes('?period=p1'), 'the SEO plan period running now, linked')
r = await ask("what's the google ads plan goal for amped")
check(r.text.includes('More leads') && r.text.includes('/paid-media/amped-digital/google_ads'), 'a service plan goal, linked')
r = await ask('how is amped digital going')
check(r.text.includes('Oct – Dec 2026') && r.text.includes('+50%'), 'latest review against the one before')
r = await ask("what's next for amped digital")
check(r.text.includes('Email nurture'), 'Blueprint next up')
r = await ask('take me to the summit homes sitemap')
check(r.navigate?.path === '/sitemap/summit-homes', 'jump to a client page')
r = await ask('open settings')
check(r.navigate?.path === '/settings', 'jump to an app page')
r = await ask('how do we onboard a new client?')
check(r.text.includes('/processes/general') && /onboard/i.test(r.text), 'the onboarding process')
r = await ask('how many clients do we have')
check(r.text.includes('2 active clients') && r.text.includes('1 prospect'), 'client counts')
r = await ask('What are the SEO retainer tiers?')
check(r.text.includes('/processes/seo') && r.text.includes('$2,000'), 'SEO tiers from the process page, table read out')
r = await ask('What goes in the quarter check-in email?')
check(r.text.includes('/processes/') && /check/i.test(r.text), 'quarter check-in email')
r = await ask('What are our retainers worth a month?')
check(r.text.includes('$8,100'), 'retainers worth a month')
r = await ask('total retainers')
check(r.text.includes('$8,100'), 'total retainers across active clients')

console.log('Access')
r = await ask("what's next for amped digital", { can: k => k !== 'blueprint' })
check(!r.text.includes('Email nurture'), 'no Blueprint answers without the Blueprint switch')
r = await ask('who is on google ads?', { can: k => k !== 'blueprint' && k !== 'plan_google_ads' })
check(!r.text.includes('Bluewater'), 'who is on a service skips switched-off sources')

console.log('Help docs and not guessing')
const { readdirSync, readFileSync } = await import('node:fs')
const h2 = await import('../src/lib/assistant/helpDocs.js')
const docFiles = readdirSync(new URL('../docs/pip/', import.meta.url)).filter(f => f.endsWith('.md') && f !== 'README.md')
const helpDocs = docFiles.map(f => h2.parseHelpDoc(f.replace(/\.md$/, ''), readFileSync(new URL(`../docs/pip/${f}`, import.meta.url), 'utf8')))
check(helpDocs.length >= 10 && helpDocs.every(d => d.title !== d.key && d.sections.length), 'every help doc has a title and sections')
check(helpDocs.every(d => d.sections.every(s => s.body && (!s.page || s.page.startsWith('/')))), 'every section has a body and an app path')
const { FEATURES } = await import('../src/lib/features.js')
check(helpDocs.every(d => !d.feature || FEATURES.some(f => f.key === d.feature)), 'every doc feature is a real switch')
const withDocs = { ...data, clients: async () => [...clients, { id: 'c9', name: 'Distl', abbreviation: 'DIS', stage: 'active', is_active: true, monthly_retainer: 5000 }], helpDocs: async () => helpDocs }
const askDocs = (q, extra = {}) => s.answer(q, { data: withDocs, can: () => true, isAdmin: true, now, ...extra })
r = await askDocs('can i use claude to upload or change data', { path: '/clients/distl' })
check(/connector/i.test(r.text) && !r.text.includes('$5,000'), 'app question on a client page answers from the docs, not the retainer')
r = await askDocs('how do I add a new client')
check(/Add new client/.test(r.text), 'how-to from the docs')
r = await askDocs('how do I load search console data into the sitemap', { path: '/sitemap/amped-digital' })
check(/review/i.test(r.text) && r.text.includes('/sitemap/amped-digital'), 'doc answer links the client on screen')
r = await askDocs('how do we onboard a new client?')
check(/Every client|onboard/i.test(r.text) && !/^\*\*How do onboarding/.test(r.text), 'onboarding still answers from the process page')
r = await askDocs("what's the weather in tokyo")
check(/not sure/i.test(r.text), 'unknown question says not sure')
r = await askDocs('can i book a meeting room', { path: '/clients/distl' })
check(/not sure/i.test(r.text) && !r.text.includes('$5,000'), 'no client big picture for an unrelated question on a client page')
r = await askDocs('amped digital')
check(r.text.includes('Overview') && r.text.includes('$5,400'), 'a client name alone still gets the big picture')
r = await askDocs("what's the retainer", { path: '/okr/amped-digital' })
check(r.text.includes('Amped Digital') && r.text.includes('$5,400'), 'retainer for the client on screen')
r = await askDocs('why cant i see the blueprint')
check(/Team access/.test(r.text), 'access question from the docs')

if (failures) { console.log(`\n${failures} failed`); process.exit(1) }
console.log('\nAll passed')

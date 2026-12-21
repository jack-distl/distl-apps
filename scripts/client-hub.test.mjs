// Tests for the client hub (src/lib/clientHub.js): what a client sees of
// their Monday items, and the request they send.
//
//   node scripts/client-hub.test.mjs

const hub = await import('../src/lib/clientHub.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Statuses')
check(hub.clientStatus('Done').tone === 'done' && hub.clientStatus('Completed').tone === 'done', 'done reads as Done')
check(hub.clientStatus('Working on it').label === 'In progress' && hub.clientStatus('Stuck').label === 'In progress', 'working and stuck read as In progress (never "stuck" to a client)')
check(hub.clientStatus('Waiting on client').label === 'Waiting on you', 'waiting on client reads as Waiting on you')
check(hub.clientStatus('').label === 'Booked in' && hub.clientStatus('Scheduled').label === 'Booked in', 'anything else is Booked in')

console.log('Updates the client sees')
const HUB = '999'
check(hub.clientUpdate({ text_body: 'Chased the dev, he is slack', creator: { id: '1' } }, HUB) === null, 'a team update stays internal')
const c = hub.clientUpdate({ text_body: 'Client: New photos are up, have a look', creator: { id: '1' }, created_at: '2026-12-20T01:00:00Z' }, HUB)
check(c?.from === 'Distl' && c.text === 'New photos are up, have a look', 'a "Client:" update shows, prefix gone')
const own = hub.clientUpdate({ text_body: 'New request from the client hub (Jane Doe)How soon: This week', creator: { id: '999' } }, HUB)
check(own?.from === 'You' && own.text.startsWith('How soon'), 'their own request shows as You, header gone')
check(hub.clientUpdate({ body: '<p>client: <b>Done</b> &amp; dusted</p>', creator: { id: '2' } }, HUB)?.text === 'Done & dusted', 'falls back to the HTML body')
check(hub.clientUpdate({ text_body: 'Client: hi', creator: { id: '999' } }, null)?.from === 'Distl', 'no hub account: only Client: updates')

console.log('Requests')
const items = [
  { id: 1, name: 'Old fix', created_at: '2026-11-01', updated_at: '2026-11-03', column_values: [{ type: 'status', text: 'Done' }], updates: [] },
  { id: 2, name: 'Banner', created_at: '2026-12-01', updated_at: '2026-12-02', column_values: [{ type: 'status', text: 'Working on it' }], updates: [{ text_body: 'internal', creator: { id: '1' } }] },
  { id: 3, name: 'Photos', created_at: '2026-12-10', updated_at: '2026-12-11', column_values: [{ type: 'status', text: 'Waiting on client' }], updates: [] },
]
const reqs = hub.sortRequests(items.map(i => hub.requestFromItem(i, HUB)))
check(reqs.map(r => r.id).join() === '3,2,1', 'open first, newest first, done last')
check(reqs[1].updates.length === 0, 'internal updates never reach the request')
const d = hub.dashboard(reqs)
check(d.open === 2 && d.waiting === 1 && d.recent.length === 3, 'dashboard counts open and waiting')

console.log('A new request')
check(hub.cleanRequest({ title: '  ' }).error, 'needs a title')
const r = hub.cleanRequest({ title: 'Fix <the> form', details: 'On mobile\nit breaks', urgency: 'nope' })
check(r.urgency === 'medium', 'unknown priority falls back to Medium')
const body = hub.requestUpdateBody({ ...r, page: '/contact', urgency: 'urgent' }, 'Jane <Doe>')
check(body.includes('&lt;the&gt;') === false && body.includes('Jane &lt;Doe&gt;') && body.includes('Page: /contact') && body.includes('On mobile<br>it breaks') && body.includes('Priority: Urgent'), 'the update is escaped, with page, urgency and line breaks')
check(hub.cleanRequest({ title: 'x'.repeat(300) }).title.length === 120, 'titles are kept short')
check(hub.looksLikeEmail('a@b.co') && !hub.looksLikeEmail('nope'), 'email check')

{
  const pri = hub.requestFromItem({ id: 9, name: 'x', group: { title: '1. Open Requests' }, column_values: [{ type: 'status', text: 'High', column: { title: 'Priority' } }] })
  check(pri.status.label === 'Booked in', 'a Priority column is not read as the status')
  const res = hub.requestFromItem({ id: 9, name: 'x', group: { title: '2. Resolved' }, column_values: [{ type: 'status', text: 'High', column: { title: 'Priority' } }] })
  check(res.status.label === 'Done', 'an item in a Resolved group is Done')
}

{
  check(hub.siteHost('https://www.Acme.com.au/about?x=1') === 'www.acme.com.au' && hub.siteHost('nope') === '', 'a website becomes a bare host')
  check(hub.pageUrl('about', 'acme.com.au') === 'https://acme.com.au/about', 'a slug becomes the full address')
  check(hub.pageUrl('/about/team', 'https://acme.com.au/') === 'https://acme.com.au/about/team', 'a leading slash is fine')
  check(hub.pageUrl('acme.com.au/about', 'acme.com.au') === 'https://acme.com.au/about', 'typing the site again is not doubled')
  check(hub.pageUrl('https://other.com/x', 'acme.com.au') === 'https://other.com/x', 'a full address is kept')
  check(hub.pageUrl('about', '') === 'about', 'no website: kept as typed')
  check(hub.cleanRequest({ title: 't', page: 'contact' }, 'acme.com.au').page === 'https://acme.com.au/contact', 'the request carries the full page address')
  check(hub.requestUpdateBody({ title: 't', details: '', page: '', urgency: 'low', screenshots: 2 }, 'Jo').includes('Screenshots: 2'), 'the update says screenshots are in the files')
}

{
  const cols = [
    { id: 'dd', type: 'dropdown', title: 'Priority', settings_str: '{}' },
    { id: 'status', type: 'status', title: 'Priority', settings_str: JSON.stringify({ labels: { 0: 'Low', 1: 'Medium', 2: 'High', 3: 'Urgent', 5: 'New Request' } }) },
  ]
  const v = hub.priorityValue(cols, 'high')
  check(v?.columnId === 'status' && v.label === 'High', 'priority lands on the Priority status column')
  check(hub.priorityValue([{ id: 's', type: 'status', title: 'Stage', settings_str: '{"labels":{"0":"High"}}' }], 'high') === null, 'only a Priority column is set')
  check(hub.priorityValue(cols, 'nope') === null, 'an unknown priority sets nothing')
}

if (failures) { console.log(`\n${failures} failed`); process.exit(1) }
console.log('\nAll client hub checks passed')

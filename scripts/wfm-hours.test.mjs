// Tests for WorkflowMax block hours (src/lib/wfmHours.js) and the safety
// bits of api/wfm.js: token sealing, the signed sign-in state, the GET-only
// allow list and the org id from the token.
//
//   node scripts/wfm-hours.test.mjs

process.env.WFM_TOKEN_KEY = 'test-key-that-is-long-enough-for-the-check-0123456789'
process.env.SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'x'

const w = await import('../src/lib/wfmHours.js')
const api = await import('../api/wfm.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Blocks from jobs')
const jobs = [
  { uuid: 'j1', jobNumber: 'J1', name: '10 Hour Website Support Block', clientUUID: 'c1', tasks: [{ estimatedMinutes: 600, actualMinutes: 415 }] },
  { uuid: 'j2', name: 'Studio Block (Summit Group)', clientUUID: 'c2', tasks: [{ estimatedMinutes: 300, actualMinutes: 100 }, { estimatedMinutes: 300, actualMinutes: 350 }] },
  { uuid: 'j3', name: 'Modular Website', clientUUID: 'c1', tasks: [{ estimatedMinutes: 6000, actualMinutes: 10 }] },
  { uuid: 'j4', name: '5 Hour Web Support Block', clientUUID: 'c3', tasks: [] },
  { uuid: 'j5', name: '20 Hour Block', clientUUID: 'c1', completedDate: '2026-01-01', tasks: [{ estimatedMinutes: 1200 }] },
  { uuid: 'j6', name: 'Blockchain consulting', clientUUID: 'c1', tasks: [{ estimatedMinutes: 60 }] },
]
const b = w.blocksFromJobs(jobs)
check(b.map(x => x.job_uuid).join() === 'j1,j2', 'only open block jobs with an estimate')
check(b[1].block_minutes === 600 && b[1].used_minutes === 450, 'adds up every task')

console.log('Hours summary')
const s = w.hoursSummary([b[0]], '2026-12-21T00:00:00Z')
check(s.leftHours === 3.1 && s.blockHours === 10 && s.usedHours === 6.9, '600 estimated, 415 used is 3.1 hours left of 10')
const over = w.hoursSummary([{ block_minutes: 600, used_minutes: 690 }])
check(over.leftHours === 0 && over.overHours === 1.5 && over.usedShare === 1, 'over the block shows 0 left and 1.5 over')
check(w.hoursSummary([]) === null, 'no blocks: nothing to show')
check(w.hoursSummary([b[0], b[1]]).blockHours === 20, 'two blocks add together')

console.log('Top up email')
const m = w.topUpMailto('AES Group', s, 'Tony')
check(m.startsWith('mailto:help@distl.com.au?subject=Top%20up%20our%20hours%3A%20AES%20Group'), 'goes to help@ with the client in the subject')
check(decodeURIComponent(m).includes('3.1 hours left of 10 hours') && decodeURIComponent(m).includes('Tony'), 'says what is left and who from')
check(w.hoursLabel(1) === '1 hour' && w.hoursLabel(2.5) === '2.5 hours', 'hour or hours')

console.log('Name match')
check(w.nameScore('AES Group', 'AES Group (NRW)') > w.nameScore('AES Group', 'Summit Homes Group'), 'best match first')

console.log('Tokens are sealed')
const sealed = api.seal('secret-refresh-token')
check(!sealed.includes('secret') && api.unseal(sealed) === 'secret-refresh-token', 'round trip, never stored plain')
let threw = false
try { api.unseal(sealed.slice(0, -4) + 'AAAA') } catch { threw = true }
check(threw, 'a tampered token is refused')

console.log('Sign-in state')
const st = api.makeState('jack@distl.com.au', '/clients/x/hub', 1000)
check(api.readState(st, 2000)?.e === 'jack@distl.com.au', 'reads back who started it')
check(api.readState(st, 1000 + 11 * 60 * 1000) === null, 'expires after ten minutes')
check(api.readState(st.replace(/.$/, c => (c === 'A' ? 'B' : 'A')), 2000) === null, 'a forged state is refused')
check(api.safeBack('//evil.com') === '/clients' && api.safeBack('https://evil.com') === '/clients' && api.safeBack('/clients/aes/hub') === '/clients/aes/hub', 'only goes back to this site')

console.log('Org id from the token')
const jwt = p => `x.${Buffer.from(JSON.stringify(p)).toString('base64url')}.y`
check(api.accountIdFromToken(jwt({ org_id: '9bef861f-0d89-4151-88ff-99fc9767277d' })) === '9bef861f-0d89-4151-88ff-99fc9767277d', 'org_id')
check(api.accountIdFromToken(jwt({ OrgIds: ['9bef861f-0d89-4151-88ff-99fc9767277d'] })) === '9bef861f-0d89-4151-88ff-99fc9767277d', 'any org claim, first of a list')
check(api.accountIdFromToken('not-a-jwt') === null, 'no org: null')

console.log('Read only')
let refused = 0
for (const p of ['timesheets', 'jobs/abc', 'clients', '../jobs', 'clients/9bef861f-0d89-4151-88ff-99fc9767277d/contacts']) {
  try { await api.wfmGet({ token: 't', accountId: 'a' }, p) } catch (e) { if (/Not allowed/.test(e.message)) refused++ }
}
check(refused === 5, 'anything but jobs and one client is refused before a call')

console.log(failures ? `\n${failures} failed` : '\nAll passed')
process.exit(failures ? 1 : 0)

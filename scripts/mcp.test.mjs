// The Claude connector (api/mcp.js): tools follow Team access, changes are
// checked field by field, and only codes this server signed can be applied.
import assert from 'node:assert/strict'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'

process.env.MCP_CHANGE_SECRET = 'test-secret'
const { buildServer, INSTRUCTIONS } = await import('../api/_lib/mcp/server.js')
const { cleanFields, signChange, readChange, ACTIONS, fingerprint } = await import('../api/_lib/mcp/changes.js')

let passed = 0
const ok = (name, fn) => Promise.resolve(fn()).then(() => { passed++ }, err => { console.error(`✗ ${name}\n  ${err.message}`); process.exitCode = 1 })

async function toolsFor(switches, planServices = []) {
  const access = { can: k => !!switches[k], isAdmin: false, planServices, member: null }
  const server = buildServer({ access, user: { id: 'u1', email: 'a@b.c' }, token: 't', base: 'https://x' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '1' })
  await Promise.all([server.connect(a), client.connect(b)])
  const { tools } = await client.listTools()
  const instructions = client.getInstructions()
  await client.close()
  return { names: tools.map(t => t.name).sort(), tools, instructions }
}

await ok('a person with nothing switched on gets only the basics', async () => {
  const { names } = await toolsFor({})
  assert.deepEqual(names, ['apply_change', 'find_clients', 'get_client', 'propose_change', 'query'])
})

await ok('switches open their tools', async () => {
  const { names } = await toolsFor({ seo_plan: true, future_tasks: true, blueprint: true, sitemap: true, processes: true }, ['email'])
  for (const t of ['get_seo_plan', 'get_future_tasks', 'get_blueprint', 'get_sitemap', 'get_process', 'get_plan']) assert.ok(names.includes(t), t)
})

await ok('no Blueprint switch, no Blueprint tool', async () => {
  const { names } = await toolsFor({ seo_plan: true })
  assert.ok(!names.includes('get_blueprint'))
  assert.ok(!names.includes('get_future_tasks'))
})

await ok('Claude gets the instructions, with the workshop-first rule', async () => {
  const { instructions } = await toolsFor({})
  assert.equal(instructions, INSTRUCTIONS)
  assert.match(instructions, /Only call apply_change after the person has clearly said yes/)
})

await ok('apply is the only tool that writes', async () => {
  const { tools } = await toolsFor({ seo_plan: true, blueprint: true })
  for (const t of tools) assert.equal(t.annotations?.readOnlyHint, t.name !== 'apply_change', t.name)
})

await ok('fields are checked against the change', () => {
  assert.deepEqual(cleanFields('add_task', { task: 'Fix titles', am_hours: '1.3', seo_hours: 4 }), { task: 'Fix titles', am_hours: 1.5, seo_hours: 4 })
  assert.throws(() => cleanFields('add_task', { seo_hours: 2 }), /needs task/)
  assert.throws(() => cleanFields('edit_objective', { period_id: 'x' }), /can't set period_id/)
  assert.throws(() => cleanFields('edit_blueprint_item', { status: 'red' }), /status should be one of/)
  assert.throws(() => cleanFields('edit_task', {}), /Nothing to change/)
  // SEO tasks have no status column (okr_key_results): a clear no, not a database error
  assert.throws(() => cleanFields('edit_task', { status: 'complete' }), /edit_task can't set status/)
  assert.throws(() => cleanFields('delete_client', { a: 1 }), /No change called/)
})

await ok('no change can delete, or touch retainers or dates', () => {
  for (const [name, a] of Object.entries(ACTIONS)) {
    assert.ok(!/delete|remove/.test(name), name)
    for (const f of Object.keys(a.fields)) assert.ok(!/retainer|media_spend|start_|end_|client_id/.test(f), `${name}.${f}`)
  }
})

await ok('only codes this server signed, for this person, in time', () => {
  const code = signChange({ a: 'edit_task', t: 'k1', f: { task: 'x' }, b: fingerprint(null), u: 'u1', exp: Date.now() + 60000 })
  assert.equal(readChange(code, { userId: 'u1' }).t, 'k1')
  assert.throws(() => readChange(code, { userId: 'u2' }), /someone else/)
  assert.throws(() => readChange(code, { userId: 'u1', now: Date.now() + 120000 }), /expired/)
  const [body, sig] = code.split('.')
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url')), t: 'k2' })).toString('base64url')
  assert.throws(() => readChange(`${forged}.${sig}`, { userId: 'u1' }), /wasn't issued/)
  assert.throws(() => readChange('nonsense', { userId: 'u1' }), /isn't a change code/)
})

await ok('the before fingerprint notices a change', () => {
  assert.notEqual(fingerprint({ title: 'a' }), fingerprint({ title: 'b' }))
})

console.log(`${passed} connector checks passed`)

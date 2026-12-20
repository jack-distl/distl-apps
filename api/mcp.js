// /api/mcp: the Distl app as a Claude connector (a remote MCP server).
//
// Claude signs people in through Supabase's OAuth 2.1 server: the app's
// consent page (/oauth/consent) asks them to allow it, and Claude then calls
// here with that person's own Supabase token. Everything runs as them: the
// row rules apply, and the tools follow their Team access switches (feature
// `claude_connector` to get in at all). Stateless: one server per request.
// See api/_lib/mcp/ for the tools and the instructions Claude gets.

import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { SUPABASE_URL } from './_lib/auth.js'
import { loadAccess } from './assistant/_lib/data.js'
import { buildServer } from './_lib/mcp/server.js'
import { db } from './_lib/mcp/db.js'

const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

const origin = req => `https://${req.headers['x-forwarded-host'] || req.headers.host}`

/** Tell Claude where to sign in (RFC 9728) and stop. */
function challenge(req, res, message, error = 'invalid_token') {
  res.setHeader('WWW-Authenticate', `Bearer error="${error}", error_description="${message}", resource_metadata="${origin(req)}/.well-known/oauth-protected-resource/api/mcp"`)
  res.status(401).json({ error: message })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'This connector only takes POST requests.' }, id: null })
  }

  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return challenge(req, res, 'Sign in to the Distl app', 'invalid_request')

  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } })
  if (!r.ok) return challenge(req, res, 'Your sign-in has expired, sign in again')
  const raw = await r.json()
  const user = { id: raw.id, email: (raw.email || '').toLowerCase() }

  let access
  try {
    access = await loadAccess(user)
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
  if (!access.can('claude_connector')) {
    return res.status(403).json({ error: "The Claude connector isn't switched on for you yet. Jack can turn it on in Team access." })
  }

  const ctx = {
    user, token, access,
    base: origin(req),
    actorName: access.member?.name || user.email,
    exampleIds: (await db.get('clients?select=id&is_example=eq.true', token).catch(() => [])).map(c => c.id),
  }

  const server = buildServer(ctx)
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  res.on('close', () => { transport.close(); server.close() })
  try {
    await server.connect(transport)
    await transport.handleRequest(req, res, req.body)
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: err.message }, id: null })
  }
}

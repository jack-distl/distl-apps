// /.well-known/oauth-protected-resource(/api/mcp) (rewritten here in
// vercel.json): tells Claude that /api/mcp is signed into through Supabase
// Auth's OAuth 2.1 server (RFC 9728). Public, no secrets.

import { SUPABASE_URL } from './_lib/auth.js'

export default function handler(req, res) {
  const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Cache-Control', 'public, max-age=300')
  res.status(200).json({
    resource: `${origin}/api/mcp`,
    authorization_servers: [`${SUPABASE_URL}/auth/v1`],
    bearer_methods_supported: ['header'],
    resource_name: 'Distl app',
  })
}

import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { LoadingSpinner } from './LoadingSpinner'
import { Button } from './ui/button'
import { Card, CardContent } from './ui/card'

// /oauth/consent: where Supabase's OAuth server sends someone connecting
// Claude (or another app) to the Distl app. They're already signed in (the
// login page keeps this URL), so this only asks: let it in as you, or not.
// Supabase Auth → OAuth Server has this path as its authorization path.
// Any app can register itself with Supabase's OAuth server under any name
// (dynamic client registration is on so Claude can), so the name alone proves
// nothing. Where the approval goes back to does: Claude's are on claude.ai or
// claude.com, Claude Code's on this computer. Anything else gets a warning.
export function redirectInfo(uri) {
  let host = ''
  try { host = new URL(uri).hostname.toLowerCase() } catch { /* not a URL */ }
  const claude = /(^|\.)claude\.(ai|com)$/.test(host)
  const local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
  return { host: host || 'an unknown address', trusted: claude || local, local }
}

export function OAuthConsent({ user }) {
  const { search } = useLocation()
  const authorizationId = new URLSearchParams(search).get('authorization_id')
  const [details, setDetails] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!authorizationId) { setError("This link is missing its sign-in request. Start connecting again from Claude."); return }
    supabase.auth.oauth.getAuthorizationDetails(authorizationId).then(({ data, error: err }) => {
      if (err) return setError(err.message)
      if (data?.redirect_url && !data.authorization_id) { window.location.href = data.redirect_url; return }
      setDetails(data)
    })
  }, [authorizationId])

  async function decide(allow) {
    setBusy(true)
    const fn = allow ? supabase.auth.oauth.approveAuthorization : supabase.auth.oauth.denyAuthorization
    const { data, error: err } = await fn.call(supabase.auth.oauth, authorizationId, { skipBrowserRedirect: true })
    if (err) { setError(err.message); setBusy(false); return }
    window.location.href = data.redirect_url
  }

  const where = redirectInfo(details?.redirect_uri)
  const appName = where.trusted ? (details?.client?.name || 'This app') : `an app calling itself “${details?.client?.name || 'unnamed'}”`

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-coral rounded-xl flex items-center justify-center mx-auto mb-4">
            <img src="/logos/distl-symbol-white.svg" alt="" className="w-7 h-7" />
          </div>
          <img src="/logos/distl-type-coral.svg" alt="Distl" className="h-5 mx-auto" />
        </div>

        <Card className="shadow-lg border-0">
          <CardContent className="p-6">
            {error ? (
              <>
                <h2 className="text-charcoal font-semibold text-lg mb-2 text-center">That didn't work</h2>
                <p className="text-gray-500 text-sm text-center">{error}</p>
              </>
            ) : !details ? (
              <div className="flex justify-center py-6"><LoadingSpinner /></div>
            ) : (
              <>
                <h2 className="text-charcoal font-semibold text-lg mb-2 text-center">Connect {appName} to the Distl app?</h2>
                <p className="text-gray-500 text-sm mb-4 text-center">
                  It will work as you, {user?.email}, and see only what you can see in the app.
                </p>
                {where.trusted ? (
                  <p className="text-xs text-gray-400 mb-4 text-center">
                    {where.local ? 'It answers to an app on this computer (Claude Code).' : `It answers to ${where.host}.`}
                  </p>
                ) : (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 mb-4 text-sm text-red-700">
                    This isn’t Claude. It would send your access to <strong>{where.host}</strong>. Only allow it if you set this app up yourself, otherwise say no thanks and tell Jack.
                  </div>
                )}
                <ul className="text-sm text-gray-600 space-y-2 mb-6">
                  <li className="flex gap-2"><span className="text-coral">–</span>Read your clients, Blueprints, plans, results and processes</li>
                  <li className="flex gap-2"><span className="text-coral">–</span>Add and edit things, only after you say yes to each change</li>
                  <li className="flex gap-2"><span className="text-coral">–</span>Never delete anything</li>
                </ul>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" disabled={busy} onClick={() => decide(false)}>No thanks</Button>
                  <Button className="flex-1" variant={where.trusted ? undefined : 'outline'} disabled={busy} onClick={() => decide(true)}>{where.trusted ? 'Allow' : 'Allow anyway'}</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { hubSupabase, hubFetch } from '../../lib/hubSupabase'
import { looksLikeEmail } from '../../lib/clientHub'
import HubView from './HubView'

// /hub: the client hub, outside the team's login and the app layout. A
// client signs in with Google or an emailed link (the hub's own Supabase
// project), then sees what api/hub.js returns for the client their email
// belongs to.

function Shell({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F4F4] px-5 py-12 font-sans text-[#1B1B1B]">
      <div className="w-full max-w-md rounded-[2rem] bg-white p-8">
        <p className="text-[26px] font-semibold tracking-tight">distl<span className="text-[#FF7D7F]">.</span></p>
        {children}
      </div>
    </div>
  )
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  )
}

function SignIn() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState({ sending: false, sent: false, error: '' })
  // Trailing slash: the hub project allows /hub/** as a return address, which
  // a bare /hub doesn't match, and Supabase then falls back to the Site URL
  const redirectTo = `${window.location.origin}/hub/`

  const google = async () => {
    const { error } = await hubSupabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
    if (error) setState(s => ({ ...s, error: 'Google sign-in isn’t available right now. Use your email instead.' }))
  }
  const link = async e => {
    e.preventDefault()
    if (!looksLikeEmail(email)) return setState(s => ({ ...s, error: 'That email doesn’t look right' }))
    setState({ sending: true, sent: false, error: '' })
    const { error } = await hubSupabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: redirectTo } })
    // Same answer whether or not the email has a login, so nobody can fish for who's a client
    setState({ sending: false, sent: !error || /signups not allowed|not found/i.test(error.message), error: error && !/signups not allowed|not found/i.test(error.message) ? 'That didn’t send. Try again in a minute.' : '' })
  }

  return (
    <Shell>
      <h1 className="mt-8 text-4xl font-extralight tracking-tight">Your client hub</h1>
      <p className="mt-2 text-[#464646]">Your requests with Distl, all in one place.</p>
      <button type="button" onClick={google} className="mt-8 flex w-full items-center justify-center gap-3 rounded-full border border-[#E2E3E4] px-5 py-3 text-sm font-medium hover:border-[#1B1B1B]">
        <GoogleMark /> Sign in with Google
      </button>
      <div className="my-6 flex items-center gap-3 text-xs text-[#464646]"><span className="h-px flex-1 bg-[#E2E3E4]" />or<span className="h-px flex-1 bg-[#E2E3E4]" /></div>
      {state.sent ? (
        <p className="rounded-2xl bg-[#FFF0F6] px-4 py-3 text-sm leading-relaxed">If that email has a hub, a sign-in link is on its way. Open it on this device.</p>
      ) : (
        <form onSubmit={link} className="grid gap-3">
          <label className="grid gap-1.5 text-sm font-medium">Email
            <input id="hub-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full rounded-2xl border border-[#E2E3E4] px-4 py-3 text-base focus:border-[#FF7D7F] focus:outline-none" />
          </label>
          <button type="submit" disabled={state.sending} className="rounded-full bg-[#FF7D7F] px-5 py-3 text-sm font-medium text-white hover:bg-[#f0666a] disabled:opacity-60">
            {state.sending ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </form>
      )}
      {state.error && <p className="mt-3 text-sm text-red-600">{state.error}</p>}
    </Shell>
  )
}

export default function HubApp() {
  const [session, setSession] = useState(undefined)
  const [state, setState] = useState({ loading: true, data: null, error: '' })

  useEffect(() => {
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.appendChild(robots)
    document.title = 'Client hub · Distl'
    if (!hubSupabase) { setSession(null); return () => robots.remove() }
    hubSupabase.auth.getSession().then(({ data }) => setSession(data.session || null))
    const { data: { subscription } } = hubSupabase.auth.onAuthStateChange((_e, s) => setSession(s || null))
    return () => { subscription.unsubscribe(); robots.remove() }
  }, [])

  const load = useCallback(async () => {
    const r = await hubFetch('/api/hub?op=me')
    const j = await r.json().catch(() => ({}))
    if (r.ok) setState({ loading: false, data: j, error: '' })
    else setState({ loading: false, data: null, error: j.error === 'not_set_up' ? 'not_set_up' : (j.error || 'Something went wrong') })
  }, [])

  useEffect(() => { if (session) load() }, [session, load])

  const signOut = async () => { await hubSupabase?.auth.signOut(); setState({ loading: true, data: null, error: '' }) }
  const create = async form => {
    const r = await hubFetch('/api/hub?op=request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || 'That didn’t send. Try again.')
  }

  if (session === undefined) return <div className="min-h-screen bg-[#F4F4F4]" />
  if (!hubSupabase) return <Shell><p className="mt-6 text-[#464646]">The client hub isn't switched on yet.</p></Shell>
  if (!session) return <SignIn />
  if (state.error === 'not_set_up') {
    return (
      <Shell>
        <h1 className="mt-8 text-3xl font-extralight tracking-tight">This account isn't set up for a hub</h1>
        <p className="mt-2 text-[#464646]">You're signed in as {session.user?.email}. Ask your Distl account manager to add this email, or sign in with the one they invited.</p>
        <button type="button" onClick={signOut} className="mt-6 rounded-full border border-[#E2E3E4] px-5 py-2.5 text-sm font-medium hover:border-[#1B1B1B]">Sign out</button>
      </Shell>
    )
  }
  if (state.loading) return <div className="min-h-screen bg-[#F4F4F4]" />
  if (!state.data) return <Shell><p className="mt-6 text-[#464646]">{state.error}</p><button type="button" onClick={load} className="mt-4 text-sm font-medium text-[#FF7D7F]">Try again</button></Shell>
  return <HubView data={state.data} onCreate={create} onSignOut={signOut} onRefresh={() => setTimeout(load, 1500)} />
}

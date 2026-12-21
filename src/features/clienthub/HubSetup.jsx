import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, UserPlus } from 'lucide-react'
import { LoadingSpinner } from '../../components'
import { ClientTabs } from '../../components/ClientTabs'
import { useClientRoute } from '../../hooks'
import { useAccess } from '../../hooks/useAccess'
import { useClientView } from '../../hooks/useClientView'
import { supabase } from '../../lib/supabase'
import { apiFetch } from '../../lib/apiFetch'
import { looksLikeEmail } from '../../lib/clientHub'
import HubView, { TeamRequests } from './HubView'
import WfmHours, { useWfmStatus, wfmSummary } from './WfmHours'

// The client hub, for the team (the Support tab, /clients/:client/support): which Monday board
// the client's requests live on, who can sign in, and the hub exactly as
// the client sees it. Set up once, then forget about it.

const when = iso => (iso ? new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

function Website({ clientId, hub, site, onSaved }) {
  const { realIsAdmin: isAdmin } = useAccess()
  const [value, setValue] = useState(hub?.website || '')
  const [state, setState] = useState({ busy: false, error: '', saved: false })
  useEffect(() => { setValue(hub?.website || '') }, [hub?.website])
  const save = async e => {
    e.preventDefault()
    setState({ busy: true, error: '', saved: false })
    const r = await apiFetch('/api/hub?op=connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, website: value }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return setState({ busy: false, error: j.error || 'Couldn’t save the website', saved: false })
    setValue(j.website || '')
    setState({ busy: false, error: '', saved: true })
    onSaved()
  }
  if (!isAdmin) return site ? <p className="text-sm">Website: <span className="font-medium">{site}</span></p> : null
  return (
    <form onSubmit={save} className="grid max-w-xl gap-2">
      <label className="grid gap-1.5 text-sm font-medium">Their website
        <div className="flex flex-wrap gap-2">
          <input id="hub-website" className="min-w-[16rem] flex-1 rounded-2xl border border-sage-line bg-white px-3 py-2 text-sm font-normal" placeholder={site || 'acme.com.au'} value={value} onChange={e => { setValue(e.target.value); setState(s => ({ ...s, saved: false })) }} />
          <button type="submit" disabled={state.busy} className="rounded-full border border-sage-line px-4 py-2 text-sm hover:border-ink disabled:opacity-60">{state.saved ? 'Saved' : 'Save'}</button>
        </div>
      </label>
      <p className="text-xs text-ink-soft">{!hub?.website && site ? `Using ${site} from their sitemap. ` : ''}Clients then type just the end of a page's address.</p>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  )
}

function Connect({ clientId, hub, canAdd, onSaved }) {
  const { realIsAdmin: isAdmin } = useAccess()
  const [q, setQ] = useState('')
  const [found, setFound] = useState(null)
  const [ready, setReady] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const term = q.trim()
    if (!isAdmin || term.length < 2) { setFound(null); return }
    const t = setTimeout(async () => {
      const r = await apiFetch(`/api/hub?op=boards&q=${encodeURIComponent(term)}`)
      const j = await r.json().catch(() => ({}))
      setReady(j.ready !== false)
      setFound(j.boards || [])
    }, 300)
    return () => clearTimeout(t)
  }, [q, isAdmin])
  const save = async boardId => {
    setError(''); setBusy(true)
    const r = await apiFetch('/api/hub?op=connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, boardId }) })
    const j = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) setError(j.error || 'Couldn’t save the board')
    else { setQ(''); setFound(null); onSaved() }
  }
  const linked = hub?.monday_board_id
  return (
    <div className="grid gap-3">
      {linked
        ? <p className="text-sm">Connected to <span className="font-medium">{hub.monday_board_name || 'their board'}</span>. The hub only ever reads and writes this board.</p>
        : <p className="text-sm text-ink-soft">Not connected yet. Find the client's ticket board on Monday.</p>}
      {!ready && <p className="text-sm text-ink-soft">The hub's Monday account isn't connected yet (CLIPPY_MONDAY_TOKEN on Vercel).</p>}
      {linked && canAdd === false && <p className="rounded-2xl bg-pink-50 px-4 py-3 text-sm">This board only lets owners add items, so requests won't land. On Monday, make help@distl (Clippy) an owner of the board.</p>}
      {isAdmin ? (
        <div className="grid max-w-xl gap-2">
          <div className="flex flex-wrap gap-2">
            <input id="hub-board-search" className="min-w-[16rem] flex-1 rounded-2xl border border-sage-line bg-white px-3 py-2 text-sm" placeholder={linked ? 'Search for a different board' : 'Search Monday boards'} value={q} onChange={e => setQ(e.target.value)} />
            {linked && <button type="button" className="rounded-full border border-sage-line px-4 py-2 text-sm" disabled={busy} onClick={() => save('')}>Disconnect</button>}
          </div>
          {found && (found.length === 0
            ? <p className="text-sm text-ink-soft">No boards match. help@distl has to be on the board for the hub to find it.</p>
            : <ul className="divide-y divide-sage-line rounded-2xl border border-sage-line bg-white">
                {found.map(b => {
                  const other = b.clientId && b.clientId !== clientId
                  return (
                    <li key={b.id}>
                      <button type="button" disabled={busy || other || b.id === linked} onClick={() => save(b.id)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-sage disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent">
                        <span>{b.name}</span>
                        <span className="text-xs text-ink-faint">{b.id === linked ? 'Connected' : other ? 'Another client’s' : 'Connect'}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>)}
        </div>
      ) : !linked && <p className="text-sm text-ink-soft">An admin connects the client's board.</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-ink-faint">A board can only be one client's. The hub only shows a client updates that start with "Client:", and the ones they sent; everything else on an item stays internal.</p>
    </div>
  )
}

function Logins({ clientId, logins, onChange }) {
  const [form, setForm] = useState({ email: '', name: '' })
  const [state, setState] = useState({ busy: false, note: '', error: '' })
  const invite = async e => {
    e.preventDefault()
    if (!looksLikeEmail(form.email)) return setState({ busy: false, note: '', error: 'That email doesn’t look right' })
    setState({ busy: true, note: '', error: '' })
    const r = await apiFetch('/api/hub?op=invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, ...form }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return setState({ busy: false, note: '', error: j.error || 'Couldn’t add them' })
    setForm({ email: '', name: '' })
    setState({ busy: false, error: '', note: j.emailed ? 'Added and emailed a sign-in link.' : 'Added. They can sign in at /hub with Google or an emailed link.' })
    onChange()
  }
  const setOff = async (id, off) => {
    await supabase.from('hub_logins').update({ disabled_at: off ? new Date().toISOString() : null }).eq('id', id)
    onChange()
  }
  const input = 'rounded-2xl border border-sage-line bg-white px-3 py-2 text-sm'
  return (
    <div className="grid gap-3">
      {logins.length > 0 && (
        <ul>
          {logins.map(l => (
            <li key={l.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-sage-line py-2.5 text-sm ${l.disabled_at ? 'text-ink-faint' : ''}`}>
              <span className="font-medium">{l.name || l.email}</span>
              {l.name && <span className="text-ink-soft">{l.email}</span>}
              <span className="flex-1 text-ink-faint">{l.disabled_at ? 'Turned off' : l.last_sign_in_at ? `Last in ${when(l.last_sign_in_at)}` : 'Not signed in yet'}</span>
              <button type="button" onClick={() => setOff(l.id, !l.disabled_at)} className="text-ink-soft hover:text-ink">{l.disabled_at ? 'Turn back on' : 'Turn off'}</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={invite} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs text-ink-soft">Email<input id="hub-invite-email" type="email" className={input} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></label>
        <label className="grid gap-1 text-xs text-ink-soft">Name<input id="hub-invite-name" className={input} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
        <button type="submit" disabled={state.busy} className="inline-flex items-center gap-2 rounded-full bg-pink px-4 py-2 text-sm font-medium text-white hover:bg-pink-dark disabled:opacity-60"><UserPlus size={15} /> {state.busy ? 'Adding…' : 'Add a user'}</button>
      </form>
      {state.note && <p className="text-sm text-ink-soft">{state.note}</p>}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </div>
  )
}

/**
 * The Support tab's setup as one row of three: Monday board, WorkflowMax
 * hours, Users. Each says at a glance whether it's set up (a green dot);
 * click one to open it underneath, click again to close.
 */
function SetupRow({ cards, initial }) {
  const [open, setOpen] = useState(initial)
  const current = cards.find(c => c.id === open)
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 md:grid-cols-3">
        {cards.map(c => (
          <button key={c.id} type="button" onClick={() => setOpen(o => (o === c.id ? null : c.id))} aria-expanded={open === c.id}
            className={`flex items-start gap-3 rounded-[1.75rem] border p-5 text-left transition-colors ${open === c.id ? 'border-pink bg-white' : 'border-sage-line bg-white hover:border-pink'}`}>
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${c.ok ? 'bg-emerald-500' : 'bg-sage-deep'}`} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm text-ink-soft">{c.title}</span>
              <span className="mt-0.5 block truncate text-lg font-light text-ink">{c.value}</span>
            </span>
          </button>
        ))}
      </div>
      {current && <div className="rounded-[1.75rem] border border-sage-line bg-white p-5">{current.body}</div>}
    </div>
  )
}

export default function HubSetup() {
  const { client, clientId, clientsLoading } = useClientRoute()
  const { clientView } = useClientView()
  const [hub, setHub] = useState(null)
  const [logins, setLogins] = useState([])
  const [preview, setPreview] = useState({ loading: true, data: null, error: '' })
  const [wfm, reloadWfm] = useWfmStatus()

  const loadRows = useCallback(async () => {
    if (!clientId || !supabase) return
    const [h, l] = await Promise.all([
      supabase.from('hub_clients').select('*').eq('client_id', clientId).maybeSingle(),
      supabase.from('hub_logins').select('*').eq('client_id', clientId).order('invited_at'),
    ])
    setHub(h.data || null)
    setLogins(l.data || [])
  }, [clientId])

  const loadPreview = useCallback(async () => {
    if (!clientId) return
    const r = await apiFetch(`/api/hub?op=preview&client=${clientId}`)
    const j = await r.json().catch(() => ({}))
    setPreview(r.ok ? { loading: false, data: j, error: '' } : { loading: false, data: null, error: j.error || 'Couldn’t load the preview' })
  }, [clientId])

  useEffect(() => { loadRows(); loadPreview() }, [loadRows, loadPreview])

  if (!client && !clientsLoading) return <p className="text-ink-soft">Client not found.</p>
  if (!client) return <div className="flex items-center justify-center py-20"><LoadingSpinner /></div>

  const live = logins.filter(l => !l.disabled_at).length
  const saved = () => { loadRows(); loadPreview() }

  // Client view shows the hub exactly as the client sees it; team view is
  // the setup: board, hours, users
  const clientSees = preview.loading ? <div className="flex justify-center py-16"><LoadingSpinner /></div>
    : preview.data ? <HubView data={preview.data} embedded />
      : <p className="py-6 text-sm text-red-600">{preview.error}</p>

  return (
    <div className="w-full max-w-[1860px]">
      <ClientTabs client={client} />
      {clientView ? clientSees : (
        <div className="grid gap-5">
          <div className="flex justify-end">
            <a href="/hub/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-sage-line px-4 py-2 text-sm hover:border-ink"><ExternalLink size={14} /> Open the hub</a>
          </div>
          <SetupRow
            cards={[
              {
                id: 'board', title: 'Monday board',
                ok: !!hub?.monday_board_id && preview.data?.canAdd !== false,
                value: hub?.monday_board_id ? (preview.data?.canAdd === false ? 'Can’t add requests yet' : (hub.monday_board_name || 'Connected')) : 'Not connected',
                body: (
                  <div className="grid gap-6">
                    <Connect clientId={clientId} hub={hub} canAdd={preview.data?.canAdd} onSaved={saved} />
                    <Website clientId={clientId} hub={hub} site={preview.data?.client?.site} onSaved={saved} />
                  </div>
                ),
              },
              {
                id: 'wfm', title: 'WorkflowMax hours',
                ok: !!hub?.wfm_client_uuid && !wfm?.connection?.needs_reconnect && !!wfm?.connection,
                value: wfmSummary(wfm, hub),
                body: <WfmHours client={client} clientId={clientId} hub={hub} status={wfm} reload={() => { reloadWfm(); loadPreview() }} onLinked={() => { loadRows(); reloadWfm(); loadPreview() }} />,
              },
              {
                id: 'users', title: 'Users',
                ok: live > 0,
                value: logins.length ? `${live} ${live === 1 ? 'person' : 'people'}${logins.length > live ? `, ${logins.length - live} off` : ''}` : 'Nobody yet',
                body: <Logins clientId={clientId} logins={logins} onChange={loadRows} />,
              },
            ]}
            initial={new URLSearchParams(window.location.search).has('wfm') ? 'wfm' : null}
          />
          {preview.data?.connected && (
            <TeamRequests requests={preview.data.requests} boardUrl={hub?.monday_board_id ? `https://distl.monday.com/boards/${hub.monday_board_id}` : ''} />
          )}
        </div>
      )}
    </div>
  )
}

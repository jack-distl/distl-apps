import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ExternalLink, UserPlus } from 'lucide-react'
import { LoadingSpinner } from '../../components'
import { Fold } from '../../components/Fold'
import { ClientTabs } from '../../components/ClientTabs'
import { useClientRoute } from '../../hooks'
import { useAccess } from '../../hooks/useAccess'
import { supabase } from '../../lib/supabase'
import { apiFetch } from '../../lib/apiFetch'
import { clientPath } from '../../lib/clientRoutes'
import { HUB_PATH, looksLikeEmail } from '../../lib/clientHub'
import HubView from './HubView'

// The client hub, for the team (/clients/:client/hub): which Monday board
// the client's requests live on, who can sign in, and the hub exactly as
// the client sees it. Set up once, then forget about it.

const when = iso => (iso ? new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

function Connect({ clientId, hub, onSaved }) {
  const { realIsAdmin: isAdmin } = useAccess()
  const [boards, setBoards] = useState(null)
  const [ready, setReady] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isAdmin) { setBoards([]); return }
    apiFetch('/api/hub?op=boards').then(r => r.json()).then(j => { setReady(j.ready !== false); setBoards(j.boards || []) }).catch(() => setBoards([]))
  }, [isAdmin])
  const board = boards?.find(b => b.id === hub?.monday_board_id)
  const save = async (boardId, groupId) => {
    setError('')
    const r = await apiFetch('/api/hub?op=connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, boardId, groupId }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) setError(j.error || 'Couldn’t save the board')
    else onSaved()
  }
  const pickBoard = id => save(id || null, null)
  const pickGroup = id => save(hub?.monday_board_id, id || null)
  const select = 'rounded-2xl border border-sage-line bg-white px-3 py-2 text-sm'
  return (
    <div className="grid gap-3">
      {!ready && <p className="text-sm text-ink-soft">The hub's Monday account isn't connected yet (CLIPPY_MONDAY_TOKEN on Vercel). Once it is, its boards show here.</p>}
      {isAdmin && ready && boards?.length === 0 && <p className="text-sm text-ink-soft">No boards in the Client hub workspace on Monday yet. Only boards in that workspace can be linked.</p>}
      {!isAdmin && !hub?.monday_board_name && <p className="text-sm text-ink-soft">An admin links the client's Monday board.</p>}
      {hub?.monday_board_name && <p className="text-sm">Requests live on <span className="font-medium">{hub.monday_board_name}</span>{hub.monday_group_name ? <>, group <span className="font-medium">{hub.monday_group_name}</span></> : ''}.</p>}
      {boards === null ? <LoadingSpinner size="sm" /> : boards.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1 text-xs text-ink-soft">Board
            <select id="hub-board" className={select} value={hub?.monday_board_id || ''} onChange={e => pickBoard(e.target.value)}>
              <option value="">Pick a board</option>
              {boards.map(b => <option key={b.id} value={b.id} disabled={!!b.clientId && b.clientId !== clientId}>{b.name}{b.clientId && b.clientId !== clientId ? ' (another client’s)' : ''}</option>)}
            </select>
          </label>
          {board?.groups.length > 1 && (
            <label className="grid gap-1 text-xs text-ink-soft">Group (optional)
              <select id="hub-group" className={select} value={hub?.monday_group_id || ''} onChange={e => pickGroup(e.target.value)}>
                <option value="">The whole board</option>
                {board.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      <p className="text-xs text-ink-faint">Only boards in the Client hub workspace on Monday can be linked, one client each, and the hub checks that before every read and request.</p>
      <p className="text-xs text-ink-faint">The hub only shows a client updates that start with "Client:", and the ones they sent. Everything else on an item stays internal.</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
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
        <button type="submit" disabled={state.busy} className="inline-flex items-center gap-2 rounded-full bg-pink px-4 py-2 text-sm font-medium text-white hover:bg-pink-dark disabled:opacity-60"><UserPlus size={15} /> {state.busy ? 'Adding…' : 'Add a login'}</button>
      </form>
      {state.note && <p className="text-sm text-ink-soft">{state.note}</p>}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </div>
  )
}

export default function HubSetup() {
  const { client, clientId, clientsLoading } = useClientRoute()
  const [hub, setHub] = useState(null)
  const [logins, setLogins] = useState([])
  const [preview, setPreview] = useState({ loading: true, data: null, error: '' })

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

  return (
    <div className="w-full max-w-[1860px]">
      <ClientTabs client={client} />
      <section className="mb-6 rounded-[2rem] border border-sage-line bg-white p-6">
        <Link to={clientPath('clients', client)} className="mb-2 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-pink"><ArrowLeft size={14} /> Overview</Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-extralight tracking-tight text-ink">Client hub</h1>
            <p className="mt-1 text-sm text-ink-soft">Where {client.name} signs in to see their requests and send new ones, instead of a Monday link. The team keeps working in Monday.</p>
          </div>
          <a href={HUB_PATH} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-pink hover:text-pink-dark"><ExternalLink size={14} /> Open /hub</a>
        </div>
        <div className="mt-5 grid gap-3">
          <Fold title="Monday board" summary={hub?.monday_board_name ? `${hub.monday_board_name}${hub.monday_group_name ? `, ${hub.monday_group_name}` : ''}` : 'Not picked yet'}>
            <Connect clientId={clientId} hub={hub} onSaved={saved} />
          </Fold>
          <Fold title="Logins" summary={logins.length ? `${live} of ${logins.length} on` : 'Nobody yet'}>
            <Logins clientId={clientId} logins={logins} onChange={loadRows} />
          </Fold>
        </div>
      </section>
      <h2 className="mb-3 text-xl font-extralight tracking-tight text-ink">What {client.name} sees</h2>
      <div className="overflow-hidden rounded-[2rem] border border-sage-line">
        {preview.loading ? <div className="flex justify-center py-16"><LoadingSpinner /></div>
          : preview.data ? <HubView data={preview.data} />
            : <p className="p-6 text-sm text-red-600">{preview.error}</p>}
      </div>
    </div>
  )
}

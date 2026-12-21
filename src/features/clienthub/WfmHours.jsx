import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../../lib/apiFetch'
import { hoursSummary, hoursLabel, nameScore } from '../../lib/wfmHours'
import { useAccess } from '../../hooks/useAccess'

// The client hub's WorkflowMax hours, for the team: the one WorkflowMax
// connection (admins connect it once), the daily sync, and which WorkflowMax
// client this hub client is. The hub then shows the client the hours left
// across their open blocks, with a Top up email to help@.

const when = iso => (iso ? new Date(iso).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '')

const RETURN_NOTES = {
  connected: 'WorkflowMax is connected. Sync now to pull the blocks in.',
  cancelled: 'WorkflowMax wasn’t connected: the sign-in was cancelled.',
  expired: 'That sign-in took too long. Start again.',
  refused: 'WorkflowMax didn’t accept the app’s keys. Check WFM_CLIENT_ID and WFM_CLIENT_SECRET on Vercel.',
  no_org: 'WorkflowMax signed in but didn’t say which organisation. Try again, or tell Claude.',
  not_admin: 'Only an admin can connect WorkflowMax.',
  not_saved: 'Signed in, but the connection couldn’t be saved. Try again.',
}

/** Status for the Fold's summary line and the panel below. */
export function useWfmStatus() {
  const [status, setStatus] = useState(null)
  const load = useCallback(async () => {
    const r = await apiFetch('/api/wfm?op=status')
    const j = await r.json().catch(() => ({}))
    setStatus(r.ok ? j : { error: j.error || 'Couldn’t load WorkflowMax' })
  }, [])
  useEffect(() => { load() }, [load])
  return [status, load]
}

/** One line for the folded panel: what the client sees, or what's missing. */
export function wfmSummary(status, hub) {
  if (!status) return 'Loading…'
  if (status.error) return status.error
  if (!status.connection) return 'Not connected yet'
  if (status.connection.needs_reconnect) return 'Needs connecting again'
  if (!hub?.wfm_client_uuid) return 'Not linked to a WorkflowMax client'
  const c = status.clients?.find(x => x.uuid === hub.wfm_client_uuid)
  const h = c && hoursSummary(c.blocks)
  return h ? `${hoursLabel(h.leftHours)} left of ${hoursLabel(h.blockHours)}` : `${hub.wfm_client_name || 'Linked'}, no open block`
}

export default function WfmHours({ client, clientId, hub, status, reload, onLinked }) {
  const { realIsAdmin: isAdmin } = useAccess()
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [pick, setPick] = useState(hub?.wfm_client_uuid || '')

  useEffect(() => { setPick(hub?.wfm_client_uuid || '') }, [hub?.wfm_client_uuid])

  // Coming back from WorkflowMax's sign-in
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const r = p.get('wfm')
    if (!r) return
    if (RETURN_NOTES[r]) (r === 'connected' ? setNote : setError)(RETURN_NOTES[r])
    p.delete('wfm')
    window.history.replaceState(null, '', `${window.location.pathname}${p.toString() ? `?${p}` : ''}`)
  }, [])

  const options = useMemo(() => {
    const list = status?.clients || []
    return [...list].sort((a, b) => (nameScore(client.name, b.name) - nameScore(client.name, a.name)) || a.name.localeCompare(b.name))
  }, [status, client.name])

  const call = async (label, url, init) => {
    setBusy(label); setError(''); setNote('')
    const r = await apiFetch(url, init)
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok) { setError(j.error || 'That didn’t work'); return null }
    return j
  }

  const connect = async () => {
    const j = await call('connect', `/api/wfm?op=connect&back=${encodeURIComponent(window.location.pathname)}`)
    if (j?.url) window.location.assign(j.url)
  }
  const syncNow = async () => {
    const j = await call('sync', '/api/wfm?op=sync', { method: 'POST' })
    if (j) setNote(`Synced ${j.blocks} open ${j.blocks === 1 ? 'block' : 'blocks'}.`)
    reload()
  }
  const link = async (uuid) => {
    const j = await call('link', '/api/wfm?op=link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, wfmClientUuid: uuid || null }) })
    if (j) { setNote(uuid ? 'Linked. The hub shows their hours left now.' : 'Unlinked. The hub hides hours.'); onLinked() }
  }

  if (!status) return <p className="text-sm text-ink-soft">Loading…</p>
  if (status.error) return <p className="text-sm text-red-600">{status.error}</p>

  const conn = status.connection
  const linked = options.find(c => c.uuid === hub?.wfm_client_uuid)
  const linkedHours = linked && hoursSummary(linked.blocks)
  const btn = 'rounded-full px-4 py-2 text-sm disabled:opacity-50'

  return (
    <div className="grid gap-4">
      {!status.ready && <p className="text-sm text-ink-soft">The WorkflowMax keys aren't all on the server yet (WFM_CLIENT_ID, WFM_CLIENT_SECRET, WFM_TOKEN_KEY).</p>}

      <div className="grid gap-2">
        {!conn ? <p className="text-sm text-ink-soft">WorkflowMax isn't connected yet. An admin connects it once for every client.</p>
          : conn.needs_reconnect ? <p className="text-sm text-red-600">WorkflowMax stopped accepting the saved sign-in. Connect it again; the hub keeps showing the last hours until then.</p>
            : <p className="text-sm">Connected{conn.connected_by ? ` by ${conn.connected_by}` : ''}. {conn.last_sync_at ? <>Last sync {when(conn.last_sync_at)}{conn.last_sync_ok ? `, ${conn.last_sync_blocks ?? 0} open blocks` : <span className="text-red-600">, didn't finish: {conn.last_sync_error}</span>}.</> : 'Not synced yet.'} It syncs every morning around 5am.</p>}
        {isAdmin && status.ready && (
          <div className="flex flex-wrap gap-2">
            {(!conn || conn.needs_reconnect) && <button type="button" onClick={connect} disabled={!!busy} className={`${btn} bg-ink text-white`}>{busy === 'connect' ? 'Opening WorkflowMax…' : conn ? 'Connect again' : 'Connect WorkflowMax'}</button>}
            {conn && !conn.needs_reconnect && <button type="button" onClick={syncNow} disabled={!!busy} className={`${btn} border border-sage-line`}>{busy === 'sync' ? 'Syncing…' : 'Sync now'}</button>}
          </div>
        )}
      </div>

      {conn && (
        <div className="grid gap-2 border-t border-sage-line pt-4">
          {linked
            ? <p className="text-sm">{client.name} is <span className="font-medium">{linked.name}</span> in WorkflowMax: {linked.blocks.map(b => b.name).join(', ')}. {linkedHours ? `${hoursLabel(linkedHours.leftHours)} left of ${hoursLabel(linkedHours.blockHours)}.` : ''}</p>
            : hub?.wfm_client_uuid
              ? <p className="text-sm">Linked to {hub.wfm_client_name || 'a WorkflowMax client'}, who has no open block right now, so the hub hides hours.</p>
              : <p className="text-sm text-ink-soft">Pick which WorkflowMax client they are. Only clients with an open block are listed, best name match first.</p>}
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <select id="hub-wfm-client" value={pick} onChange={e => setPick(e.target.value)} className="min-w-[16rem] flex-1 rounded-2xl border border-sage-line bg-white px-3 py-2 text-sm">
                <option value="">Not linked</option>
                {options.map(c => <option key={c.uuid} value={c.uuid}>{c.name} ({c.blocks.length} {c.blocks.length === 1 ? 'block' : 'blocks'})</option>)}
              </select>
              <button type="button" onClick={() => link(pick)} disabled={!!busy || pick === (hub?.wfm_client_uuid || '')} className={`${btn} bg-ink text-white`}>{busy === 'link' ? 'Saving…' : 'Save'}</button>
            </div>
          )}
        </div>
      )}

      {note && <p className="text-sm text-ink-soft">{note}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-ink-faint">The app only ever reads WorkflowMax, once a day, and keeps just each block's size and time used. Clients see hours left across their open blocks and a Top up button that emails help@distl.com.au.</p>
    </div>
  )
}

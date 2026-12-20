import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Copy, ExternalLink, Link2 } from 'lucide-react'
import { LoadingSpinner } from '../../components'
import { useClientRoute, useClientRetainers } from '../../hooks'
import { useClientResults } from '../../hooks/useClientResults'
import { useBlueprint } from '../../hooks/useBlueprint'
import { useClientSnapshots } from '../../hooks/useClientSnapshots'
import { ClientTabs } from '../../components/ClientTabs'
import { clientPath } from '../../lib/clientRoutes'
import { buildClientSummary } from '../../lib/clientSummary'
import { buildClientSnapshot, snapshotPath } from '../../lib/clientSnapshot'
import SnapshotView from './SnapshotView'

// The client snapshot, for the team: the page exactly as the client will
// see it, and the links made from it. Making a link keeps the page as it is
// today, so what the client opens never changes under them; make a new link
// for a fresh one, and turn old ones off.

const day = iso => new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })

function LinkRow({ link, onTurnOff }) {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}${snapshotPath(link.token)}`
  const off = !!link.revoked_at
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* the link is on screen to copy by hand */ }
  }
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-sage-line py-2.5 text-sm ${off ? 'text-ink-faint' : ''}`}>
      <span className="font-medium">{day(link.created_at)}</span>
      <span className="min-w-0 flex-1 truncate text-ink-soft">{off ? 'Turned off' : url}</span>
      <span className="text-ink-faint">{link.open_count ? `Opened ${link.open_count} time${link.open_count === 1 ? '' : 's'}` : 'Not opened yet'}</span>
      {!off && (
        <span className="flex items-center gap-3">
          <button type="button" onClick={copy} className="inline-flex items-center gap-1 font-medium text-pink hover:text-pink-dark">
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
          </button>
          <a href={snapshotPath(link.token)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-pink hover:text-pink-dark"><ExternalLink size={14} /> Open</a>
          <button type="button" onClick={() => onTurnOff(link.id)} className="text-ink-soft hover:text-ink">Turn off</button>
        </span>
      )}
    </li>
  )
}

export default function ClientSnapshot() {
  const { client, clientId, clientsLoading } = useClientRoute()
  const { retainers, loading: retainersLoading } = useClientRetainers(clientId)
  const { loading: resultsLoading, results, periods, plans } = useClientResults(clientId, { clientView: true })
  const { board, loading: boardLoading } = useBlueprint(clientId)
  const { links, error, make, turnOff } = useClientSnapshots(clientId)
  const [making, setMaking] = useState(false)

  const data = useMemo(() => {
    if (!client || resultsLoading || boardLoading || retainersLoading) return null
    const summary = buildClientSummary({ client, retainers, board, okrPeriods: periods, plansByService: plans, results })
    return buildClientSnapshot({ client, summary, results })
  }, [client, resultsLoading, boardLoading, retainersLoading, retainers, board, periods, plans, results])

  if (!client && !clientsLoading) return <p className="text-ink-soft">Client not found.</p>
  if (!client || !data) return <div className="flex items-center justify-center py-20"><LoadingSpinner /></div>

  const live = links.filter(l => !l.revoked_at)
  const shown = [...live, ...links.filter(l => l.revoked_at).slice(0, 2)]
  const onMake = async () => {
    setMaking(true)
    try { await make(data) } catch { /* error shows below */ }
    setMaking(false)
  }

  return (
    <div className="w-full max-w-[1860px]">
      <ClientTabs client={client} />
      <section className="mb-6 rounded-[2rem] border border-sage-line bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <Link to={clientPath('clients', client)} className="mb-2 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-pink"><ArrowLeft size={14} /> Overview</Link>
            <h1 className="text-3xl font-extralight tracking-tight text-ink">Client snapshot</h1>
            <p className="mt-1 text-sm text-ink-soft">This is the page {client.name} sees from the link, no login needed. A link keeps the page as it is the day you make it, so make a new one after each quarter's results.</p>
          </div>
          <button type="button" onClick={onMake} disabled={making} className="inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-medium text-white hover:bg-pink-dark disabled:opacity-60">
            <Link2 size={16} /> {making ? 'Making the link…' : live.length ? 'Make a fresh link' : 'Make a link'}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-600">Couldn’t save the link: {error}</p>}
        {shown.length > 0 && <ul className="mt-4">{shown.map(l => <LinkRow key={l.id} link={l} onTurnOff={turnOff} />)}</ul>}
      </section>
      <div className="overflow-hidden rounded-[2rem] border border-sage-line">
        <SnapshotView data={data} />
      </div>
    </div>
  )
}

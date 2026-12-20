import { useState, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Plus, Search, X, ArrowRight, Pencil, LayoutGrid, List } from 'lucide-react'
import { ClientCard, ClientEditModal, LoadingSpinner, NewClientModal, Hint } from '../../components'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { useClients } from '../../hooks'
import { useActiveServices, invalidateActiveServices } from '../../hooks/useActiveServices'
import { recordStageChange } from '../../hooks/useBlueprint'
import { clientPath } from '../../lib/clientRoutes'
import { clientServiceLabels } from '../../lib/clientTools'
import { clientStage, stageFields, isExample, STAGE_META } from '../../lib/blueprint'
import { cn } from '../../lib/utils'

const VIEW_KEY = 'distl.clientsView'

const GROUPS = [
  { id: 'active', label: 'Clients' },
  { id: 'prospect', label: 'Prospects', hint: 'Being pitched with a Blueprint. They join the client list when you move them to active.' },
  { id: 'past', label: 'Past clients' },
]

/**
 * The platform's home: every client, what is running for them, and the way
 * into their page. Prospects and past clients sit underneath.
 */
export default function Clients() {
  const navigate = useNavigate()
  // The Example lives in the sidebar, above Clients, never in this list.
  const { clients: everyone, loading, addClient, updateClient, deleteClient } = useClients()
  const clients = useMemo(() => everyone.filter(c => !isExample(c)), [everyone])
  const { forClient } = useActiveServices()
  const [editingClient, setEditingClient] = useState(null)
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState(null)
  const [moving, setMoving] = useState(null)
  const [pastOpen, setPastOpen] = useState(false)
  // Cards or a list, remembered per browser.
  const [view, setView] = useState(() => { try { return localStorage.getItem(VIEW_KEY) || 'cards' } catch { return 'cards' } })
  function chooseView(v) {
    setView(v)
    try { localStorage.setItem(VIEW_KEY, v) } catch { /* private window */ }
  }

  /** A prospect signs on: one update, and a line in their Blueprint's journey. */
  async function moveToActive(client) {
    setMoving(client.id)
    try {
      await updateClient(client.id, stageFields('active'))
      await recordStageChange(client.id, clientStage(client), 'active')
    } catch (err) {
      setError(err.message || 'Could not move the prospect to active.')
    } finally {
      setMoving(null)
    }
  }

  const q = search.trim().toLowerCase()
  const groups = useMemo(() => {
    const matched = q
      ? clients.filter(c => c.name.toLowerCase().includes(q) || (c.abbreviation || '').toLowerCase().includes(q))
      : clients
    return GROUPS.map(g => ({ ...g, items: matched.filter(c => clientStage(c) === g.id).sort((a, b) => a.name.localeCompare(b.name)) }))
  }, [clients, q])
  const counts = Object.fromEntries(GROUPS.map(g => [g.id, clients.filter(c => clientStage(c) === g.id).length]))
  const shown = groups.reduce((n, g) => n + g.items.length, 0)

  if (loading) {
    return <div className="flex max-w-[85rem] items-center justify-center py-20"><LoadingSpinner /></div>
  }

  const prospectFooter = client => (
    <div className="flex items-center justify-between gap-2">
      <Link to={clientPath('clients', client, 'blueprint')} className="text-xs font-medium text-pink transition-colors hover:text-pink-dark">Open Blueprint</Link>
      <button
        type="button"
        onClick={() => moveToActive(client)}
        disabled={moving === client.id}
        className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft transition-colors hover:text-ink disabled:opacity-50"
        title="Signed on. Moves them into the client list."
      >
        {moving === client.id ? 'Moving…' : 'Move to active'} <ArrowRight size={12} />
      </button>
    </div>
  )

  return (
    <div className="w-full">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-ink">Clients</h1>
          <p className="mt-1.5 text-ink-soft">
            {q
              ? `${shown} of ${clients.length} match`
              : `${counts.active} active${counts.prospect ? ` · ${counts.prospect} prospect${counts.prospect === 1 ? '' : 's'}` : ''}${counts.past ? ` · ${counts.past} past` : ''}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-sage p-0.5" role="group" aria-label="Show clients as">
            {[['cards', 'Cards', LayoutGrid], ['list', 'List', List]].map(([v, label, Icon]) => (
              <button
                key={v}
                type="button"
                onClick={() => chooseView(v)}
                aria-pressed={view === v}
                title={label}
                className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors', view === v ? 'bg-white text-ink' : 'text-ink-soft hover:text-ink')}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
          <div className="relative w-56">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input id="clients-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search clients..." aria-label="Search clients" className="pl-9 pr-8" />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sage-deep transition-colors hover:text-ink" title="Clear">
                <X size={14} />
              </button>
            )}
          </div>
          <Button onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" />
            Add a client or prospect
          </Button>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="space-y-10">
        {!shown && (
          <p className="py-10 text-center text-ink-faint">{q ? `No clients match "${search}".` : 'No clients yet. Add the first one.'}</p>
        )}
        {groups.filter(g => g.items.length).map(g => {
          const collapsed = g.id === 'past' && !pastOpen && !q
          return (
            <section key={g.id}>
              <h2 className="mb-3 inline-flex items-center gap-1.5 text-base font-medium text-ink">
                {g.id === 'past' ? (
                  <button type="button" onClick={() => setPastOpen(o => !o)} aria-expanded={!collapsed} className="inline-flex items-center gap-1.5 hover:text-pink">
                    {g.label} <span className="font-normal text-ink-faint">{g.items.length}</span>
                  </button>
                ) : (
                  <>{g.label} <span className="font-normal text-ink-faint">{g.items.length}</span></>
                )}
                {g.hint && <Hint>{g.hint}</Hint>}
              </h2>
              {!collapsed && view === 'list' && (
                <div className="divide-y divide-sage-line overflow-hidden rounded-[1.75rem] border border-sage-line bg-white">
                  {g.items.map(client => (
                    <ClientRow
                      key={client.id}
                      client={client}
                      services={clientServiceLabels(forClient(client.id))}
                      onSelect={() => navigate(clientPath('clients', client))}
                      onEdit={setEditingClient}
                      extra={g.id === 'prospect' ? prospectFooter(client) : null}
                    />
                  ))}
                </div>
              )}
              {!collapsed && view !== 'list' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {g.items.map(client => (
                    <ClientCard
                      key={client.id}
                      client={client}
                      services={clientServiceLabels(forClient(client.id))}
                      onSelect={() => navigate(clientPath('clients', client))}
                      onEdit={setEditingClient}
                      footer={g.id === 'prospect' ? prospectFooter(client) : null}
                    />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>

      <NewClientModal
        open={adding}
        onClose={() => setAdding(false)}
        addClient={addClient}
        onAdded={client => {
          invalidateActiveServices()
          if (client) navigate(clientPath('clients', client))
        }}
      />

      <ClientEditModal
        client={editingClient}
        isOpen={!!editingClient}
        onClose={() => setEditingClient(null)}
        onSaved={() => setEditingClient(null)}
        onDeleted={() => setEditingClient(null)}
        updateClient={updateClient}
        deleteClient={deleteClient}
      />
    </div>
  )
}

/** A client as one line of the list view: name, what's running, edit. */
function ClientRow({ client, services, onSelect, onEdit, extra }) {
  const stage = clientStage(client)
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={e => { if (e.key === 'Enter') onSelect() }}
      className="group flex cursor-pointer flex-wrap items-center gap-x-6 gap-y-1 px-6 py-3.5 transition-colors hover:bg-cream"
    >
      <div className="flex w-full min-w-0 items-baseline gap-2 sm:w-64 sm:shrink-0">
        <span className="truncate font-medium text-ink group-hover:text-pink">{client.name}</span>
        {client.abbreviation && <span className="text-sm text-ink-faint">{client.abbreviation}</span>}
      </div>
      <div className="min-w-0 flex-1 text-sm text-ink-soft">
        {services.length > 0
          ? services.join(' · ')
          : <span className="text-ink-faint">{stage === 'prospect' ? 'Nothing recommended yet' : 'Nothing on the go yet'}</span>}
      </div>
      <div className="flex items-center gap-4" onClick={e => e.stopPropagation()}>
        {stage !== 'active' && <Badge variant={STAGE_META[stage].badge}>{STAGE_META[stage].label}</Badge>}
        {extra && <div className="min-w-[13rem]">{extra}</div>}
        <button
          type="button"
          onClick={() => onEdit(client)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-sage hover:text-ink"
          title="Edit client"
          aria-label={`Edit ${client.name}`}
        >
          <Pencil size={14} />
        </button>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Check, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { Hint } from '../../components'
import { Inline } from '../../components/Markdown'
import { useClientChecklists } from '../../hooks/useClientChecklists'
import { useProcesses } from '../../hooks/useProcesses'
import { CHECKLIST_SERVICES, checklistProgress, checklistTitle } from '../../lib/checklists'
import { monthLabel } from '../../lib/blueprint'
import { cn } from '../../lib/utils'

const chip = on => cn(
  'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
  on ? 'border-ink bg-ink text-white' : 'border-ink/25 bg-white text-ink-soft hover:border-ink hover:text-ink'
)

/** Pick a kind and the services, then start. */
function StartForm({ hasChecklists, onStart, onCancel }) {
  const [kind, setKind] = useState(hasChecklists ? 'service' : 'onboarding')
  const [services, setServices] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const toggle = id => setServices(list => (list.includes(id) ? list.filter(s => s !== id) : [...list, id]))

  async function start() {
    setBusy(true)
    setError(null)
    try {
      await onStart(kind, services)
    } catch (e) {
      setError(e.message || 'Could not start the checklist')
      setBusy(false)
    }
  }

  return (
    <div className="mb-4 rounded-3xl border border-sage-line bg-white p-6">
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className={chip(kind === 'onboarding')} onClick={() => setKind('onboarding')}>New client</button>
        <button type="button" className={chip(kind === 'service')} onClick={() => setKind('service')}>Adding a service</button>
      </div>
      <p className="mb-2 text-sm text-ink-soft">{kind === 'onboarding' ? 'Which services are they starting on?' : 'Which service are they adding?'}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {CHECKLIST_SERVICES.map(s => (
          <button key={s.id} type="button" className={chip(services.includes(s.id))} onClick={() => toggle(s.id)}>{s.label}</button>
        ))}
      </div>
      {kind === 'service' && services.length === 0 && <p className="mb-3 text-xs text-ink-faint">Pick at least one service.</p>}
      {error && <p className="mb-3 text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={start}
          disabled={busy || (kind === 'service' && services.length === 0)}
          className="rounded-full border border-ink bg-ink px-4 py-1.5 text-sm font-medium text-white hover:bg-ink-soft disabled:opacity-50"
        >
          {busy ? 'Starting…' : 'Start checklist'}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border border-ink/30 bg-white px-4 py-1.5 text-sm text-ink hover:border-ink">Cancel</button>
      </div>
    </div>
  )
}

function ChecklistCard({ row, onToggle, onSetMany, onRemove }) {
  const { done, total, complete } = checklistProgress(row)
  const [open, setOpen] = useState(!complete)
  const pct = total ? Math.round((done / total) * 100) : 0

  return (
    <article className="rounded-3xl border border-sage-line bg-white">
      <button type="button" onClick={() => setOpen(o => !o)} className="flex w-full items-center gap-3 px-6 py-4 text-left">
        {open ? <ChevronDown size={16} className="shrink-0 text-ink-faint" /> : <ChevronRight size={16} className="shrink-0 text-ink-faint" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-ink">{checklistTitle(row)}</span>
            {complete && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800"><Check size={11} /> Done</span>}
          </div>
          <p className="mt-0.5 text-xs text-ink-faint">
            {[row.started_by && `Started by ${row.started_by}`, row.created_at && monthLabel(row.created_at)].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="hidden w-40 shrink-0 sm:block">
          <div className="h-1.5 overflow-hidden rounded-full bg-sage">
            <div className={cn('h-full rounded-full', complete ? 'bg-emerald-600' : 'bg-pink')} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <span className="shrink-0 text-xs tabular-nums text-ink-soft">{done} of {total}</span>
      </button>

      {open && (
        <div className="border-t border-sage-line px-6 py-4">
          <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
            {(row.groups || []).map(g => {
              const allTicked = g.items.length > 0 && g.items.every(item => row.ticks?.[item.id])
              return (
              <div key={g.title}>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-ink-faint">{g.title}</span>
                  {g.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onSetMany(row.id, g.items.map(item => item.id), !allTicked)}
                      className="shrink-0 text-xs font-medium text-pink hover:text-pink-dark"
                    >
                      {allTicked ? 'Untick all' : 'Tick all'}
                    </button>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {g.items.map(item => {
                    const tick = row.ticks?.[item.id]
                    return (
                      <li key={item.id}>
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                          <input
                            type="checkbox"
                            checked={!!tick}
                            onChange={() => onToggle(row.id, item.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink/30 accent-[#E8806A]"
                          />
                          <span className={cn(tick ? 'text-ink-faint line-through' : 'text-ink')}>
                            <Inline text={item.text} />
                            {tick?.by && <span className="ml-1.5 text-[11px] text-ink-faint no-underline">({tick.by})</span>}
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </div>
              )
            })}
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => { if (window.confirm('Remove this checklist? Its ticks go with it.')) onRemove(row.id) }}
              className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-red-700"
            >
              <Trash2 size={12} /> Remove
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

/**
 * The client's onboarding checklists on the Overview: one for when they
 * signed on (with the services they started on), one each time a service is
 * added. The steps come from Retainers and processes, so they stay in step
 * with the process pages.
 */
export function ClientChecklists({ client }) {
  const { checklists, loading, error, toggle, setMany, remove, start } = useClientChecklists(client.id)
  const { pages } = useProcesses()
  const [adding, setAdding] = useState(false)
  const missingTable = error && /client_checklists|relation|schema cache/i.test(error)

  return (
    <section className="mb-10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="inline-flex items-center gap-1 text-base font-semibold text-ink">
          Onboarding checklists
          <Hint size={12}>What to set up when a client signs on or adds a service, ticked off as you go. The steps come from Retainers and processes.</Hint>
        </h2>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-sm font-medium text-pink hover:text-pink-dark">
            <Plus size={14} /> Start a checklist
          </button>
        )}
      </div>

      {adding && (
        <StartForm
          hasChecklists={checklists.length > 0}
          onStart={async (kind, services) => { await start(kind, services, pages); setAdding(false) }}
          onCancel={() => setAdding(false)}
        />
      )}

      {missingTable ? (
        <p className="rounded-3xl border border-sage-line bg-white p-6 text-sm text-ink-faint">Checklists need the database update (migration 029) before they can be saved.</p>
      ) : error ? (
        <p className="rounded-3xl border border-sage-line bg-white p-6 text-sm text-red-700">{error}</p>
      ) : loading ? null : checklists.length ? (
        <div className="space-y-3">
          {checklists.map(row => <ChecklistCard key={row.id} row={row} onToggle={toggle} onSetMany={setMany} onRemove={remove} />)}
        </div>
      ) : !adding && (
        <p className="rounded-3xl border border-sage-line bg-white p-6 text-sm text-ink-faint">No checklists yet. Start one when they sign on, or when they add a service.</p>
      )}
    </section>
  )
}

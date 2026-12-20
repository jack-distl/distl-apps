import { useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { Hint } from '../../components'
import { Inline } from '../../components/Markdown'
import { useClientChecklists } from '../../hooks/useClientChecklists'
import { useProcesses } from '../../hooks/useProcesses'
import { CHECKLIST_SERVICES, checklistLines, checklistProgress, checklistTitle, clientStage } from '../../lib/checklists'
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

/** One service as a line of stages: click a stage for its steps, or tick the next step from the line. */
function StageLine({ row, line, onToggle, onSetMany }) {
  const [open, setOpen] = useState(null)
  const stage = open != null ? line.stages[open] : null
  const allTicked = stage && stage.items.every(item => row.ticks?.[item.id])

  return (
    <div className="border-t border-sage-line px-6 py-5 first:border-t-0">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-light text-ink">{line.label}</h3>
        <span className="text-xs tabular-nums text-ink-soft">{line.done} of {line.total} steps</span>
      </div>

      <ol className="grid" style={{ gridTemplateColumns: `repeat(${line.stages.length}, minmax(0, 1fr))` }}>
        {line.stages.map((s, i) => {
          const now = i === line.current
          return (
            <li key={s.title + i} className="relative">
              {i > 0 && <span className={cn('absolute left-[-50%] right-1/2 top-[13px] h-1', i <= line.current ? 'bg-pink' : 'bg-sage-deep')} />}
              <button
                type="button"
                onClick={() => setOpen(o => (o === i ? null : i))}
                aria-expanded={open === i}
                className="relative z-[1] flex w-full flex-col items-center px-1 text-center"
              >
                <span
                  className={cn(
                    'mb-2 grid h-[30px] w-[30px] place-items-center rounded-full border-[3px] bg-white',
                    s.complete ? 'border-pink bg-pink text-ink' : now ? 'border-pink ring-[6px] ring-pink-100' : 'border-sage-deep'
                  )}
                >
                  {s.complete ? <Check size={14} strokeWidth={3} /> : now && <span className="h-2.5 w-2.5 rounded-full bg-pink" />}
                </span>
                <span className={cn('text-xs leading-tight text-ink sm:text-sm', open === i && 'font-semibold')}>{s.title}</span>
                <span className="mt-0.5 hidden text-xs text-ink-faint sm:block">{s.done} of {s.total}</span>
              </button>
            </li>
          )
        })}
      </ol>

      {line.next && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-full bg-sage-light py-2 pl-5 pr-2">
          <span className="min-w-0 flex-1 text-sm text-ink-soft">
            Next up: <span className="font-medium text-ink"><Inline text={line.next.text} /></span>
          </span>
          <button
            type="button"
            onClick={() => onSetMany(row.id, [line.next.id], true)}
            className="shrink-0 rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-white hover:bg-pink hover:text-ink"
          >
            Tick
          </button>
        </div>
      )}

      {stage && (
        <div className="mt-4">
          {stage.items.length > 1 && (
            <div className="mb-1 flex justify-end">
              <button
                type="button"
                onClick={() => onSetMany(row.id, stage.items.map(item => item.id), !allTicked)}
                className="text-xs font-medium text-pink hover:text-pink-dark"
              >
                {allTicked ? 'Untick all' : 'Tick all'}
              </button>
            </div>
          )}
          <ul className="border-t border-sage-line">
            {stage.items.map(item => {
              const tick = row.ticks?.[item.id]
              return (
                <li key={item.id} className="border-b border-sage-line">
                  <label className="flex cursor-pointer items-start gap-3 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={!!tick}
                      onChange={() => onToggle(row.id, item.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink/30 accent-[#E8806A]"
                    />
                    <span className={cn('flex-1', tick ? 'text-ink-faint line-through' : 'text-ink')}><Inline text={item.text} /></span>
                    {tick?.by && <span className="shrink-0 text-[11px] text-ink-faint">{tick.by}</span>}
                  </label>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

/** A checklist as lines of stages. A finished one folds down to its title. */
function ChecklistCard({ row, onToggle, onSetMany, onRemove }) {
  const { done, total, complete } = checklistProgress(row)
  const [open, setOpen] = useState(false)
  const lines = checklistLines(row)
  const pct = total ? Math.round((done / total) * 100) : 0
  const showLines = !complete || open

  return (
    <article className="overflow-hidden rounded-3xl border border-sage-line bg-white">
      <div className="flex items-center gap-4 bg-ink px-6 py-4 text-white">
        <button type="button" onClick={() => setOpen(o => !o)} className="min-w-0 flex-1 text-left" disabled={!complete}>
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-light">{checklistTitle(row)}</span>
            {complete && <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2 py-0.5 text-[11px] font-medium text-ink"><Check size={11} /> Done</span>}
          </span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/15">
            <span className="block h-full rounded-full bg-pink" style={{ width: `${pct}%` }} />
          </span>
        </button>
        <span className="shrink-0 text-3xl font-extralight tabular-nums text-pink-numeral">{pct}%</span>
        <button
          type="button"
          onClick={() => { if (window.confirm('Remove this checklist? Its ticks go with it.')) onRemove(row.id) }}
          className="shrink-0 text-white/40 hover:text-white"
          aria-label="Remove checklist"
          title="Remove"
        >
          <Trash2 size={14} />
        </button>
      </div>
      {showLines && lines.map(line => <StageLine key={line.key} row={row} line={line} onToggle={onToggle} onSetMany={onSetMany} />)}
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
          Onboarding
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

/**
 * Onboarding as the client sees it (the Blueprint in Client view): the same
 * lines of stages with plain names, a "We're here" marker, what they get at
 * the end of the stage and what we need from them. No steps, names or tools.
 */
export function ClientOnboardingLines({ rows }) {
  const lines = rows.flatMap(row => checklistLines(row).map(line => ({ ...line, rowId: row.id })))
  if (!lines.length) return null
  return (
    <div className="space-y-4">
      {lines.map(line => {
        const n = line.stages.length
        const now = line.current < n ? line.stages[line.current] : null
        const nowWords = now && clientStage(line.key, now.title)
        const ask = line.stages.slice(line.current).map(s => ({ s, w: clientStage(line.key, s.title) })).find(x => x.w.need)
        return (
          <section key={`${line.rowId}:${line.key}`} className="rounded-[1.75rem] bg-sage-light p-5 sm:p-6">
            <div className="mb-5 flex items-baseline justify-between gap-3">
              <h3 className="text-xl font-extralight tracking-tight text-ink">{line.label}</h3>
              <span className="text-xs text-ink-soft">{now ? `${line.current} of ${n} stages done` : 'All set'}</span>
            </div>
            <ol className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
              {line.stages.map((s, i) => {
                const here = i === line.current
                return (
                  <li key={s.title + i} className="relative flex flex-col items-center px-1 text-center">
                    {i > 0 && <span className={cn('absolute left-[-50%] right-1/2 top-[13px] h-1', i <= line.current ? 'bg-pink' : 'bg-sage-deep')} />}
                    <span className={cn(
                      'relative z-[1] mb-2 grid h-[30px] w-[30px] place-items-center rounded-full border-[3px] bg-white',
                      s.complete ? 'border-pink bg-pink text-ink' : here ? 'border-pink ring-[6px] ring-pink-100' : 'border-sage-deep'
                    )}>
                      {s.complete ? <Check size={14} strokeWidth={3} /> : here && <span className="h-2.5 w-2.5 rounded-full bg-pink" />}
                    </span>
                    <span className="text-xs leading-tight text-ink sm:text-sm">{clientStage(line.key, s.title).name}</span>
                    {here && <span className="mt-1.5 rounded-full bg-pink-100 px-2.5 py-0.5 text-[11px] font-medium text-ink">We’re here</span>}
                  </li>
                )
              })}
            </ol>
            {now && (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {nowWords.get && (
                  <div className="rounded-2xl bg-white px-5 py-4">
                    <p className="mb-1 text-xs font-medium text-ink-soft">What you get at the end of it</p>
                    <p className="text-ink">{nowWords.get}</p>
                  </div>
                )}
                {ask && (
                  <div className="rounded-2xl bg-pink-100 px-5 py-4">
                    <p className="mb-1 text-xs font-medium text-ink-soft">What we need from you{ask.s === now ? '' : ', coming up'}</p>
                    <p className="text-ink">{ask.w.need}</p>
                  </div>
                )}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

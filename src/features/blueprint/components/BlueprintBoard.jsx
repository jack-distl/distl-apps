import { Flag } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AddTile } from '@/components/AddTile'
import { MultiSortable, SortableContainer, SortableItem } from '@/components/Sortable'
import { DOMAINS, STATUS_META, groupByDomain, serviceLine, isNextMove } from '@/lib/blueprint'
import { StatusDot } from './Bits'

/**
 * One item on the internal board, kept quiet: the status dot, the title, the
 * services, one status word, and the Next move flag only when it is set
 * (it is set and cleared in the item sheet). No numbers: the Blueprint is
 * the elements and where each one sits; the results live in the plans
 * behind them.
 */
export function ElementCard({ element: el, selected, onSelect }) {
  const meta = STATUS_META[el.status] || STATUS_META.grey
  const services = serviceLine(el)
  return (
    <div
      role="button"
      tabIndex={0}
      data-detail-origin
      onClick={onSelect}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onSelect?.() } }}
      className={cn(
        'w-full text-left rounded-2xl border bg-white p-3 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-pink/40',
        meta.card,
        selected && 'ring-2 ring-pink'
      )}
    >
      <div className="flex items-start gap-2">
        <StatusDot status={el.status} className="mt-1.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium leading-snug text-ink">{el.title}</p>
          {services && <p className="text-xs text-pink mt-0.5 truncate" title={services}>{services}</p>}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-faint">
            <span className="whitespace-nowrap">{meta.label}</span>
            {isNextMove(el) ? (
              <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-pink"><Flag size={10} fill="currentColor" /> Next move</span>
            ) : null}
          </p>
        </div>
      </div>
    </div>
  )
}

/** The five columns of the internal board. A card opens full width over it. */
export function BlueprintBoard({ elements, selectedId, onSelect, onAdd, onPlace, readOnly = false }) {
  const groups = groupByDomain(elements)
  const byId = new Map(elements.map(e => [e.id, e]))
  const containers = Object.fromEntries(DOMAINS.map(d => [d.id, groups[d.id].map(e => e.id)]))
  const canDrag = !readOnly && !!onPlace
  // Cards drag as a whole (a click still opens them). Dropping one in
  // another column moves it to that outcome, which onPlace writes and logs.
  return (
    <MultiSortable
      containers={containers}
      disabled={!canDrag}
      onMove={({ id, to, ids }) => onPlace(id, to, ids)}
      renderOverlay={id => {
        const el = byId.get(id)
        return el ? <div className="w-60 rotate-1 shadow-lg shadow-ink/10 rounded-2xl"><ElementCard element={el} /></div> : null
      }}
    >
    {layout => (
    <div className="grid gap-4 flex-1 min-w-0 grid-cols-1 md:grid-cols-2 xl:grid-cols-5">
      {DOMAINS.map(d => (
        <section key={d.id} className="rounded-3xl bg-sage-light p-3 flex flex-col min-h-[12rem]">
          <header className="mb-3 px-1">
            <h2 className="text-sm font-medium text-ink leading-tight">{d.name}</h2>
            <p className="text-xs text-ink-faint mt-0.5 leading-snug">{d.line}</p>
          </header>
          <SortableContainer id={d.id} className="space-y-2 flex-1 min-h-[3rem]" overClassName="ring-2 ring-pink/30 rounded-2xl">
            {(layout[d.id] || []).map(id => byId.get(id)).filter(Boolean).map(el => (
              <SortableItem key={el.id} id={el.id} whole disabled={!canDrag}>
                {() => (
                  <ElementCard
                    element={el}
                    selected={selectedId === el.id}
                    onSelect={() => onSelect?.(el.id)}
                  />
                )}
              </SortableItem>
            ))}
            {(layout[d.id] || []).length === 0 && (readOnly || !onAdd) && <p className="text-xs text-ink-faint px-1 py-2">Nothing here yet.</p>}
          </SortableContainer>
          {!readOnly && onAdd && (
            <AddTile row label="Add" title={`Add an item to ${d.name}`} onClick={() => onAdd(d.id)} className="mt-2" />
          )}
        </section>
      ))}
    </div>
    )}
    </MultiSortable>
  )
}

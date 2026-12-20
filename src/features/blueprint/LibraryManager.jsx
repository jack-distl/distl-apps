import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Plus, ChevronDown, ChevronUp, Archive, RotateCcw, Trash2, Search, X, Flag } from 'lucide-react'
import { LoadingSpinner, ConfirmDialog, Hint, Tag, AddTile, MultiSortable, SortableContainer, SortableItem, DragHandle, DragPreview } from '../../components'
import { Input } from '../../components/ui/input'
import { useBlueprintLibrary } from '../../hooks/useBlueprintLibrary'
import { DOMAINS, STATUSES, statusLabel, serviceLine } from '../../lib/blueprint'
import { LIBRARY as DEFAULT_LIBRARY } from '../../lib/blueprintLibrary'
import { cn } from '../../lib/utils'
import { LevelPicker } from './components/Bits'
import { ServicePicker } from './components/ServicePicker'

const TABS = [
  { id: 'elements', label: 'Items' },
  { id: 'templates', label: 'Starting points' },
]

const inputCls = 'w-full rounded-xl border border-sage-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'
const labelCls = 'block text-xs text-ink-soft mb-1'
const FIELDS = [
  { key: 'title', label: 'Outcome headline', hint: 'What the client gets, not the service name. Someone should picture it without the what or why, and be able to repeat it at a barbecue.', rows: 1 },
  { key: 'what', label: 'What it is', hint: 'One or two sentences.', rows: 2 },
  { key: 'why', label: 'Why it matters', hint: 'The default. Tailored per client on the board.', rows: 2 },
  { key: 'includes', label: 'What it includes', hint: 'What the client gets, in words they would use. No rounds, warranties or tiers.', rows: 2 },
]

/**
 * The backend library: everything Distl can put on a board, by column, and
 * the starting points that pre-load a selection. Edits never touch a client's
 * board; boards keep their own copies. Whether an item is ongoing work or a
 * project follows from its services.
 */
export default function LibraryManager() {
  const lib = useBlueprintLibrary()
  const [tab, setTab] = useState('elements')

  return (
    <div className="max-w-[85rem]">
      <Link to="/clients" className="inline-flex items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-ink mb-4"><ArrowLeft size={16} /> Back to clients</Link>
      <div className="flex items-start justify-between gap-4 mb-2">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-ink">Library</h1>
          <p className="mt-1.5 text-ink-soft max-w-2xl">Everything Distl can put on a Blueprint, worded as outcomes. A client only ever sees what we recommend for them. Editing here changes the defaults for new boards; existing boards keep their copies.</p>
        </div>
      </div>

      <div className="inline-flex h-10 items-center rounded-full border border-sage-line bg-white p-1 mb-6 mt-4">
        {TABS.map(t => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={cn('inline-flex h-8 items-center rounded-full px-4 text-sm font-medium transition-colors', tab === t.id ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink')}>
            {t.label}
          </button>
        ))}
      </div>

      {lib.error && <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">{lib.error}</div>}

      {lib.loading ? (
        <div className="py-20 flex justify-center"><LoadingSpinner /></div>
      ) : tab === 'elements' ? (
        <ElementsTab lib={lib} />
      ) : (
        <TemplatesTab lib={lib} />
      )}
    </div>
  )
}

// ─── Elements ─────────────────────────────────────────────────────

function ElementsTab({ lib }) {
  const [expanded, setExpanded] = useState(null)
  const [search, setSearch] = useState('')
  const [showRetired, setShowRetired] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const q = search.trim().toLowerCase()

  const byDomain = useMemo(() => {
    const out = {}
    for (const d of DOMAINS) {
      out[d.id] = lib.library
        .filter(e => e.domain === d.id && (showRetired || e.is_active !== false && e.is_active !== 0))
        .filter(e => !q || `${e.title} ${serviceLine(e)} ${e.service || ''}`.toLowerCase().includes(q))
        .sort((a, b) => a.sort_order - b.sort_order)
    }
    return out
  }, [lib.library, q, showRetired])

  async function add(domain) {
    const row = await lib.createElement({ domain, title: 'New item' })
    if (row) setExpanded(row.id)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative max-w-xs flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search the library" className="pl-9 pr-8" />
          {search && <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sage-deep transition-colors hover:text-ink"><X size={14} /></button>}
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-ink-soft cursor-pointer">
          <input type="checkbox" checked={showRetired} onChange={e => setShowRetired(e.target.checked)} className="accent-pink" /> Show retired
        </label>
        <span className="ml-auto text-xs text-ink-faint">{lib.activeLibrary.length} in the library</span>
      </div>

      {/* Drag by the grip to reorder, or into another column to move the
          item there. That changes the column new boards and starting points
          put it in; boards that already have it keep their own copy. Off
          while searching. */}
      <MultiSortable
        containers={Object.fromEntries(DOMAINS.map(d => [d.id, byDomain[d.id].map(e => e.id)]))}
        disabled={!!q}
        onMove={({ id, to, from, ids }) => {
          if (to !== from) lib.updateElement(id, { domain: to })
          lib.reorderElements(ids)
        }}
        renderOverlay={id => {
          const el = lib.library.find(e => e.id === id)
          return el ? <DragPreview title={el.title} sub={serviceLine(el)} /> : null
        }}
      >
      {layout => (
      <div className="space-y-8">
        {DOMAINS.map(d => (
          <section key={d.id}>
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <div>
                <h2 className="text-base font-medium text-ink">{d.name}</h2>
                <p className="text-xs text-ink-faint">{d.line}</p>
              </div>
            </div>
            <SortableContainer id={d.id} className="space-y-2">
              {byDomain[d.id].length === 0 && q && <p className="text-sm text-ink-faint pl-1">No matches.</p>}
              {(layout[d.id] || []).map(id => lib.library.find(e => e.id === id)).filter(Boolean).map(el => (
                <SortableItem key={el.id} id={el.id} disabled={!!q}>
                {({ handle }) => (
                <ElementRow
                  handle={handle}
                  element={el}
                  expanded={expanded === el.id}
                  onToggle={() => setExpanded(expanded === el.id ? null : el.id)}
                  onChange={fields => lib.updateElement(el.id, fields)}
                  onRetire={() => lib.setElementActive(el.id, !(el.is_active !== false && el.is_active !== 0))}
                  onDelete={() => setConfirm(el)}
                />
                )}
                </SortableItem>
              ))}
              <AddTile row label="Add item" title={`Add an item to ${d.name}`} onClick={() => add(d.id)} />
            </SortableContainer>
          </section>
        ))}
      </div>
      )}
      </MultiSortable>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && lib.deleteElement(confirm.id)}
        title={`Delete "${confirm?.title}" from the library?`}
        message="Boards that already use it keep their copy. Starting points drop it. If you might want it back, retire it instead."
      />
    </div>
  )
}

function ElementRow({ element: el, handle, expanded, onToggle, onChange, onRetire, onDelete }) {
  const retired = el.is_active === false || el.is_active === 0
  const defaults = DEFAULT_LIBRARY.find(d => d.title === el.title) || null
  return (
    <div className={cn('rounded-2xl border bg-white transition-colors', expanded ? 'border-ink' : 'border-sage-line', retired && 'opacity-60')}>
      <div className="flex items-center pl-2">
      <DragHandle {...handle} className="h-8 w-6" label="Drag to reorder, or into another column to move it" />
      <button type="button" onClick={onToggle} className="flex-1 min-w-0 text-left pl-1 pr-4 py-3 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-ink">{el.title}</span>
            {retired && <Tag tone="soft" size="xs">Retired</Tag>}
          </div>
          {serviceLine(el) && <p className="text-xs text-pink mt-0.5 truncate">{serviceLine(el)}</p>}
        </div>
        {expanded ? <ChevronUp size={16} className="text-ink-faint shrink-0" /> : <ChevronDown size={16} className="text-ink-faint shrink-0" />}
      </button>
      </div>

      {expanded && (
        <div className="border-t border-sage-line px-4 py-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className={labelCls}>Services <Hint size={11}>The pink line under the item. A service with a plan (or SEO) makes the item ongoing work and links the board to that plan. Edit the list in Settings.</Hint></label>
              <ServicePicker value={el.service} onChange={v => onChange({ service: v })} />
            </div>
            <div>
              <label className={labelCls}>Impact <Hint size={11}>Optional, for the team. The client never sees it.</Hint></label>
              <LevelPicker value={el.impact} onChange={v => onChange({ impact: v })} />
            </div>
          </div>

          {FIELDS.map(f => (
            <div key={f.key}>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-ink-soft">{f.label}</label>
                <span className="text-xs text-ink-faint">{f.hint}</span>
              </div>
              <textarea rows={f.rows} value={el[f.key] || ''} onChange={e => onChange({ [f.key]: e.target.value })} className={cn(inputCls, 'resize-y leading-relaxed')} />
            </div>
          ))}

          <div className="flex items-center justify-between pt-2 border-t border-sage-line">
            <div className="flex items-center gap-1">
              {defaults && (
                <button type="button" onClick={() => onChange({ what: defaults.what, why: defaults.why, includes: defaults.includes, impact: defaults.impact })} className="text-xs text-ink-faint hover:text-ink" title="Put back the copy this item shipped with">Reset to the shipped copy</button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={onRetire} className="inline-flex items-center gap-1 text-xs text-ink-soft hover:text-ink">
                {retired ? <><RotateCcw size={12} /> Restore</> : <><Archive size={12} /> Retire</>}
              </button>
              <button type="button" onClick={onDelete} className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"><Trash2 size={12} /> Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Starting points ──────────────────────────────────────────────

function TemplatesTab({ lib }) {
  const [expanded, setExpanded] = useState(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState(null)

  async function create(e) {
    e.preventDefault()
    if (!name.trim()) return
    const row = await lib.createTemplate({ name: name.trim() })
    setName(''); setCreating(false)
    if (row) setExpanded(row.id)
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft max-w-2xl">A likely selection for an industry, applied to an empty board and then tailored. Tick the items, set the status a new client of that kind usually starts at, and flag the next moves you would push first.</p>

      {lib.templates.sort((a, b) => a.sort_order - b.sort_order).map(t => (
        <TemplateRow key={t.id} template={t} lib={lib} expanded={expanded === t.id} onToggle={() => setExpanded(expanded === t.id ? null : t.id)} onDelete={() => setConfirm(t)} />
      ))}

      {creating ? (
        <form onSubmit={create} className="flex gap-2">
          <Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Real estate agency" />
          <button type="submit" disabled={!name.trim()} className="inline-flex h-9 items-center rounded-full bg-pink px-4 text-sm font-medium text-white transition-colors hover:bg-pink-dark disabled:opacity-40">Create</button>
          <button type="button" onClick={() => { setCreating(false); setName('') }} className="inline-flex h-9 items-center rounded-full px-3 text-sm text-ink-soft transition-colors hover:text-ink">Cancel</button>
        </form>
      ) : (
        <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-1.5 text-sm font-medium text-pink hover:text-pink-dark"><Plus size={14} /> New starting point</button>
      )}

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && lib.deleteTemplate(confirm.id)}
        title={`Delete "${confirm?.name}"?`}
        message="Boards that started from it are not affected."
      />
    </div>
  )
}

function TemplateRow({ template: t, lib, expanded, onToggle, onDelete }) {
  const entries = lib.templateEntries(t.id)
  const byLib = Object.fromEntries(entries.map(e => [e.library_id, e]))

  function commit(next) {
    // Keep board order: column order, then the library's order within it
    const ordered = lib.activeLibrary
      .filter(e => next[e.id])
      .sort((a, b) => DOMAINS.findIndex(d => d.id === a.domain) - DOMAINS.findIndex(d => d.id === b.domain) || a.sort_order - b.sort_order)
      .map(e => ({ library_id: e.id, default_status: next[e.id].default_status || 'grey', default_next_up: !!next[e.id].default_next_up }))
    lib.setTemplateSelection(t.id, ordered)
  }
  function toggle(libId) {
    const next = { ...byLib }
    if (next[libId]) delete next[libId]
    else next[libId] = { default_status: 'grey', default_next_up: false }
    commit(next)
  }
  function setField(libId, fields) {
    commit({ ...byLib, [libId]: { ...byLib[libId], ...fields } })
  }

  return (
    <div className={cn('rounded-2xl border bg-white transition-colors', expanded ? 'border-ink' : 'border-sage-line')}>
      <button type="button" onClick={onToggle} className="w-full text-left px-4 py-3 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium text-ink">{t.name}</span>
          {t.description && <p className="text-xs text-ink-soft mt-0.5">{t.description}</p>}
          <p className="text-xs text-ink-faint mt-0.5">{entries.length} item{entries.length === 1 ? '' : 's'}{entries.some(e => e.default_next_up) ? ` · ${entries.filter(e => e.default_next_up).length} flagged as next moves` : ''}</p>
        </div>
        {expanded ? <ChevronUp size={16} className="text-ink-faint" /> : <ChevronDown size={16} className="text-ink-faint" />}
      </button>

      {expanded && (
        <div className="border-t border-sage-line px-4 py-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Name</label>
              <input value={t.name} onChange={e => lib.updateTemplate(t.id, { name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Who it is for</label>
              <input value={t.description || ''} onChange={e => lib.updateTemplate(t.id, { description: e.target.value })} className={inputCls} placeholder="Custom home builders, trades and construction businesses." />
            </div>
          </div>

          <div className="space-y-4">
            {DOMAINS.map(d => {
              const els = lib.activeLibrary.filter(e => e.domain === d.id).sort((a, b) => a.sort_order - b.sort_order)
              if (!els.length) return null
              return (
                <div key={d.id}>
                  <p className="text-sm font-medium text-ink mb-1.5">{d.name}</p>
                  <ul className="space-y-1">
                    {els.map(e => {
                      const on = !!byLib[e.id]
                      return (
                        <li key={e.id} className={cn('flex items-center gap-3 rounded-xl px-2 py-1.5', on ? 'bg-sage-light' : '')}>
                          <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                            <input type="checkbox" checked={on} onChange={() => toggle(e.id)} className="accent-pink" />
                            <span className="text-sm text-ink truncate">{e.title}</span>
                          </label>
                          {on && (
                            <>
                              <select value={byLib[e.id].default_status || 'grey'} onChange={ev => setField(e.id, { default_status: ev.target.value })} className="text-xs rounded-xl border border-sage-line bg-white px-2 py-1 text-ink focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30">
                                {STATUSES.map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}
                              </select>
                              <button
                                type="button"
                                onClick={() => setField(e.id, { default_next_up: !byLib[e.id].default_next_up })}
                                title="Flag as a next move on new boards"
                                className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors', byLib[e.id].default_next_up ? 'border-pink bg-pink text-white' : 'border-sage-line text-ink-faint hover:border-pink hover:text-pink')}
                              >
                                <Flag size={10} fill={byLib[e.id].default_next_up ? 'currentColor' : 'none'} /> Next move
                              </button>
                            </>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>

          <div className="flex justify-end pt-2 border-t border-sage-line">
            <button type="button" onClick={onDelete} className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"><Trash2 size={12} /> Delete starting point</button>
          </div>
        </div>
      )}
    </div>
  )
}


// Small building blocks for the Service Planner's internal editor.
import { useRef, useState } from 'react'
import { Plus, Trash2, Star, Eye, EyeOff, ChevronRight, ExternalLink, ImagePlus, FileText, Loader2, AlertTriangle } from 'lucide-react'
import { Hint, AddTile, SortableList, SortableItem, DragHandle } from '../../../components'
import { Badge } from '../../../components/ui/badge'
import {
  ITEM_STATUSES, METRIC_UNITS, LOG_KINDS, PLAN_RESULTS, VISUAL_ACCEPT,
  createItem, createMetric, createLogEntry, metricStatus, formatMetric, optionLabel, notesFor, isLegacyNote,
} from '../../../lib/servicePlanner'
import { formatCurrency } from '../../../lib/constants'
import { cn } from '../../../lib/utils'

export const inputCls = 'w-full px-3 py-1.5 text-sm text-ink border border-sage-line rounded-xl bg-white placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'
export const smallInputCls = 'px-2 py-1 text-sm text-ink border border-sage-line rounded-xl bg-white placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'

export function Panel({ title, hint, action, children, className }) {
  return (
    <div className={cn('bg-white rounded-2xl border border-sage-line p-5', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-medium text-ink inline-flex items-center gap-1">
            {title}{hint && <Hint>{hint}</Hint>}
          </h3>
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

export function Field({ label, hint, children, className }) {
  return (
    <div className={className}>
      <label className="text-sm text-ink-soft mb-1 inline-flex items-center gap-1">{label}{hint && <Hint>{hint}</Hint>}</label>
      {children}
    </div>
  )
}

/** One config-driven input: text, number, percent, currency, select or toggle. */
export function ConfigInput({ field, value, onChange, compact = false }) {
  const cls = compact ? smallInputCls : inputCls
  switch (field.type) {
    case 'select':
      return (
        <select value={value ?? ''} onChange={e => onChange(e.target.value || null)} className={cn(cls, compact ? '' : 'w-full')}>
          <option value="">—</option>
          {(field.options || []).map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      )
    case 'toggle':
      return (
        <label className="inline-flex items-center gap-2 text-sm text-ink-soft cursor-pointer select-none">
          <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} className="accent-pink" />
          {field.toggleLabel || 'Yes'}
        </label>
      )
    case 'number':
    case 'percent':
    case 'currency':
      return (
        <div className={cn('relative', compact ? 'inline-block' : 'w-full')}>
          {field.type === 'currency' && <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-ink-faint">$</span>}
          <input
            type="number"
            value={value ?? ''}
            min={0}
            max={field.type === 'percent' ? 100 : undefined}
            step={field.type === 'currency' ? 100 : 1}
            onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))}
            className={cn(cls, field.type === 'currency' && 'pl-6', field.type === 'percent' && 'pr-7', compact ? 'w-24' : 'w-full')}
          />
          {field.type === 'percent' && <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-ink-faint">%</span>}
        </div>
      )
    default:
      return <input type="text" value={value ?? ''} placeholder={field.placeholder} onChange={e => onChange(e.target.value)} className={cn(cls, compact ? 'w-48' : 'w-full')} />
  }
}

/** Tier 1 / 2 / 3. Click the selected tier again to clear it. */
export function TierPicker({ service, value, onChange }) {
  return (
    <div className="inline-flex items-center rounded-full border border-sage-line bg-white p-1">
      {service.tiers.map(t => (
        <button
          key={t.tier}
          type="button"
          aria-pressed={value === t.tier}
          onClick={() => onChange(value === t.tier ? null : t.tier)}
          className={cn('inline-flex h-7 items-center rounded-full px-3 text-sm whitespace-nowrap transition-colors', value === t.tier ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink')}
        >
          Tier {t.tier}
        </button>
      ))}
    </div>
  )
}

/** A money input with a $ prefix. */
function MoneyInput({ value, onChange, step = 100 }) {
  return (
    <div className="relative">
      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-ink-faint">$</span>
      <input type="number" step={step} min={0} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} className={cn(smallInputCls, 'pl-6 w-32')} />
    </div>
  )
}

/**
 * Tier, retainer, media budget and the plan settings, folded into one line:
 * "Commercials and settings · Internal only · Tier 2 · $2,500/mo retainer ·
 * $11,000/mo media". Edit opens the fields.
 */
export function CommercialsRow({ service, plan, clientRetainer, onChange }) {
  const retainer = plan.retainer ?? (clientRetainer || null)
  const parts = [
    plan.tier ? `Tier ${plan.tier}` : null,
    service.budget.retainer && retainer ? `${formatCurrency(retainer)}/mo retainer` : null,
    service.budget.spend && plan.mediaSpend ? `${formatCurrency(plan.mediaSpend)}/mo media` : null,
    plan.settings?.benchmarking ? 'Benchmarking' : null,
  ].filter(Boolean)
  const setSetting = (key, v) => onChange(p => ({ settings: { ...(p.settings || {}), [key]: v } }))

  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm [&::-webkit-details-marker]:hidden">
        <ChevronRight size={14} className="shrink-0 text-ink-faint transition-transform group-open:rotate-90" />
        <span className="font-medium text-ink">Commercials and settings</span>
        <span className="min-w-0 truncate text-ink-faint">· Internal only{parts.map(x => ` · ${x}`).join('')}</span>
        <span className="ml-auto shrink-0 text-xs font-medium text-pink group-open:hidden">Edit</span>
        <span className="ml-auto hidden shrink-0 text-xs text-ink-faint group-open:inline">Close</span>
      </summary>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Tier"><TierPicker service={service} value={plan.tier} onChange={tier => onChange({ tier })} /></Field>
        {service.budget.retainer && (
          <Field label="Retainer / month" hint="Internal only; never shown to the client. Defaults to the client's retainer for this service.">
            <div className="flex items-center gap-2">
              <MoneyInput value={plan.retainer ?? clientRetainer ?? ''} onChange={v => onChange({ retainer: v })} />
              {plan.retainer != null && plan.retainer !== clientRetainer && clientRetainer > 0 && (
                <button type="button" onClick={() => onChange({ retainer: null })} className="text-xs text-ink-faint hover:text-ink">reset to {formatCurrency(clientRetainer)}</button>
              )}
            </div>
          </Field>
        )}
        {service.budget.spend && (
          <Field label={service.budget.spendLabel} hint={service.budget.spendHint}>
            <MoneyInput value={plan.mediaSpend} step={500} onChange={v => onChange({ mediaSpend: v })} />
          </Field>
        )}
        {service.settingsFields.map(f => (
          <Field key={f.key} label={f.label} hint={f.hint}>
            <ConfigInput field={f} value={plan.settings?.[f.key]} onChange={v => setSetting(f.key, v)} compact />
          </Field>
        ))}
      </div>
      <a href={service.doc} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-xs text-ink-faint hover:text-ink">
        What each tier includes: {service.label} workflow &amp; pricing in Monday <ExternalLink size={11} />
      </a>
    </details>
  )
}

/** The client-visibility switch: off means the client does not see this period. */
export function SharedSwitch({ checked, disabled, note, onChange }) {
  return (
    <div className="flex flex-col items-end gap-0.5">
      <label className={cn('inline-flex items-center gap-2 text-sm select-none', disabled ? 'cursor-not-allowed text-ink-faint' : 'cursor-pointer text-ink')}>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pink/30 disabled:opacity-50', checked ? 'bg-emerald-600' : 'bg-sage-deep')}
        >
          <span className={cn('inline-block h-4 w-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
        </button>
        Shared with client
      </label>
      {note && <p className="text-xs text-ink-faint">{note}</p>}
    </div>
  )
}

// ─── Metrics ─────────────────────────────────────────────────

export function MetricsEditor({ service, metrics, onChange, onRemove }) {
  const update = (id, patch) => onChange(metrics.map(m => m.id === id ? { ...m, ...patch } : m))
  const remove = id => onRemove ? onRemove(id) : onChange(metrics.filter(m => m.id !== id))
  const add = preset => onChange([...metrics, createMetric(preset)])
  const setPrimary = id => onChange(metrics.map(m => ({ ...m, isPrimary: m.id === id })))
  const unused = service.metricPresets.filter(p => !metrics.some(m => m.label === p.label))

  return (
    <Panel
      title="Targets and results"
      hint="What the goal is measured by. Set targets when planning, fill in actuals at the review. The starred metric is the headline number in the client view."
    >
      {metrics.length === 0 && <p className="text-sm text-ink-faint mb-3">No targets yet. Pick from the presets below or add your own.</p>}
      <SortableList ids={metrics.map(m => m.id)} onReorder={ids => onChange(ids.map(id => metrics.find(m => m.id === id)))}>
      <div className="space-y-2">
        {metrics.map(m => {
          const status = metricStatus(m)
          return (
            <SortableItem key={m.id} id={m.id} className="grid grid-cols-12 gap-2 items-center bg-white">
              {({ handle }) => (<>
              <div className="col-span-1 flex items-center justify-center gap-1">
                <DragHandle {...handle} size={13} />
                <button type="button" onClick={() => setPrimary(m.id)} title="Headline metric" className={cn('flex justify-center', m.isPrimary ? 'text-pink' : 'text-sage-deep hover:text-ink-faint')}>
                  <Star size={14} fill={m.isPrimary ? 'currentColor' : 'none'} />
                </button>
              </div>
              <input type="text" value={m.label} placeholder="Metric" onChange={e => update(m.id, { label: e.target.value })} className={cn(smallInputCls, 'col-span-3')} />
              <select value={m.unit} onChange={e => update(m.id, { unit: e.target.value })} className={cn(smallInputCls, 'col-span-1')}>
                {METRIC_UNITS.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
              </select>
              <input type="number" value={m.target ?? ''} placeholder="Target" onChange={e => update(m.id, { target: e.target.value === '' ? null : Number(e.target.value) })} className={cn(smallInputCls, 'col-span-2')} />
              <input type="number" value={m.actual ?? ''} placeholder="Actual" onChange={e => update(m.id, { actual: e.target.value === '' ? null : Number(e.target.value) })} className={cn(smallInputCls, 'col-span-2', status === 'met' && 'border-emerald-300', status === 'missed' && 'border-red-300', status === 'close' && 'border-amber-300')} />
              <label className="col-span-2 inline-flex items-center gap-1 text-xs text-ink-faint cursor-pointer" title="Tick for cost metrics where a lower number beats the target">
                <input type="checkbox" checked={!!m.lowerIsBetter} onChange={e => update(m.id, { lowerIsBetter: e.target.checked })} className="accent-pink" /> lower is better
              </label>
              <div className="col-span-1 flex items-center justify-end gap-0.5 text-sage-deep">
                <button type="button" onClick={() => remove(m.id)} className="hover:text-red-700 ml-1" title="Remove"><Trash2 size={13} /></button>
              </div>
              <input type="text" value={m.note} placeholder="Note shown under the number (optional)" onChange={e => update(m.id, { note: e.target.value })} className="col-span-11 col-start-2 px-2 py-0.5 text-xs text-ink-soft bg-transparent border-b border-transparent placeholder:text-ink-faint hover:border-sage-line focus:border-ink focus:outline-none" />
              </>)}
            </SortableItem>
          )
        })}
      </div>
      </SortableList>
      <div className="flex flex-wrap gap-1.5 mt-4">
        {unused.map(p => (
          <button key={p.label} type="button" onClick={() => add(p)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-sage-deep px-2.5 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink transition-colors">
            <Plus size={11} /> {p.label}
          </button>
        ))}
        <button type="button" onClick={() => add()} className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1 text-xs text-ink-soft hover:bg-sage-line hover:text-ink transition-colors">
          <Plus size={11} /> Custom
        </button>
      </div>
    </Panel>
  )
}

// ─── Items (campaigns, channels, pillars, flows, themes) ─────

export function ItemsEditor({ kindConfig, items, onChange, onRemove }) {
  const mine = items.filter(i => i.kind === kindConfig.kind)
  const others = items.filter(i => i.kind !== kindConfig.kind)
  const commit = list => onChange([...others, ...list])
  const update = (id, patch) => commit(mine.map(i => i.id === id ? { ...i, ...patch } : i))
  const updateDetail = (id, key, value) => commit(mine.map(i => i.id === id ? { ...i, detail: { ...(i.detail || {}), [key]: value } } : i))
  const remove = id => onRemove ? onRemove(id) : commit(mine.filter(i => i.id !== id))
  const add = () => commit([...mine, createItem(kindConfig)])

  const shareField = kindConfig.fields.find(f => f.type === 'percent')
  const shareTotal = shareField ? mine.reduce((s, i) => s + (Number(i.detail?.[shareField.key]) || 0), 0) : null

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-medium text-ink inline-flex items-center gap-1.5">
          {kindConfig.plural}
          {kindConfig.hint && <Hint>{kindConfig.hint}</Hint>}
          {shareField && mine.length > 0 && (
            <span className={cn('text-xs font-normal ml-2', shareTotal === 100 ? 'text-emerald-700' : 'text-ink-faint')}>{shareField.label} {shareTotal}%</span>
          )}
        </h2>
      </div>
      <SortableList ids={mine.map(i => i.id)} strategy="grid" onReorder={ids => commit(ids.map(id => mine.find(i => i.id === id)))}>
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {mine.map(item => {
            const status = ITEM_STATUSES.find(s => s.id === item.status)
            return (
              <SortableItem key={item.id} id={item.id} className={cn('bg-white rounded-2xl border border-sage-line p-4 space-y-3', item.status === 'ended' && 'opacity-70')}>
                {({ handle }) => (<>
                <div className="flex items-start gap-2">
                  <DragHandle {...handle} className="mt-0.5 -ml-1" />
                  <input type="text" value={item.title} placeholder={`${kindConfig.label} name`} onChange={e => update(item.id, { title: e.target.value })} className="flex-1 min-w-0 font-medium text-ink bg-transparent border-none focus:outline-none focus:ring-0 p-0 placeholder:font-normal placeholder:text-ink-faint" />
                  <select value={item.status} onChange={e => update(item.id, { status: e.target.value })} className={cn('shrink-0 max-w-[45%] truncate appearance-none text-xs font-medium px-2.5 py-0.5 rounded-full border-0 cursor-pointer', status?.color)}>
                    {ITEM_STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
                <textarea rows={2} value={item.description} placeholder="What it is for, in a sentence the client would read." onChange={e => update(item.id, { description: e.target.value })} className={cn(inputCls, 'resize-none text-ink-soft')} />
                <div className="grid grid-cols-2 gap-2">
                  {kindConfig.fields.map(f => (
                    <Field key={f.key} label={f.label} className={f.type === 'text' ? 'col-span-2' : ''}>
                      <ConfigInput field={f} value={item.detail?.[f.key]} onChange={v => updateDetail(item.id, f.key, v)} />
                    </Field>
                  ))}
                </div>
                <div className="flex items-center justify-end gap-1 text-sage-deep pt-1 border-t border-sage-line">
                  <button type="button" onClick={() => remove(item.id)} className="p-1 hover:text-red-700" title="Remove"><Trash2 size={14} /></button>
                </div>
                </>)}
              </SortableItem>
            )
          })}
        <AddTile label={`Add ${kindConfig.label.toLowerCase()}`} onClick={add} className={mine.length ? 'min-h-[12rem]' : ''} />
      </div>
      </SortableList>
    </div>
  )
}

// ─── Notes ───────────────────────────────────────────────────

export function LogEditor({ log, onChange, onRemove }) {
  const update = (id, patch) => onChange(log.map(e => e.id === id ? { ...e, ...patch } : e))
  const remove = id => onRemove ? onRemove(id) : onChange(log.filter(e => e.id !== id))
  const add = kind => onChange([...log, createLogEntry(kind)])
  return (
    <div>
      <h2 className="text-base font-medium text-ink mb-1 inline-flex items-center gap-1.5">
        Notes
        <Hint>The record that outlives the period: what was actioned, what the impact was, what we recommend. These are the questions the monthly and quarterly reports answer. Each note has its own switch for whether the client sees it.</Hint>
      </h2>
      <p className="text-sm text-ink-soft mb-4">Add to these as the period runs; the notes shown to the client become the review on the client view and the long-term history.</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {LOG_KINDS.map(kind => {
          const entries = notesFor(log, kind.id)
          return (
            <Panel
              key={kind.id}
              title={kind.label}
              hint={kind.prompt}
              action={<button type="button" onClick={() => add(kind.id)} className="text-ink-faint hover:text-ink" title={`Add to ${kind.label}`} aria-label={`Add to ${kind.label}`}><Plus size={16} /></button>}
            >
              {entries.length === 0 && <p className="text-xs text-ink-faint">{kind.prompt}</p>}
              <div className="space-y-2">
                {entries.map(e => {
                  const legacy = isLegacyNote(e)
                  const hidden = legacy || e.isClient === false
                  return (
                    <div key={e.id} className="group">
                      <textarea
                        rows={3}
                        value={e.body}
                        onChange={ev => update(e.id, { body: ev.target.value })}
                        placeholder={kind.prompt}
                        className={cn(inputCls, 'resize-none text-ink text-sm leading-relaxed', hidden && 'bg-sage-light/60')}
                      />
                      <div className="flex items-center justify-end gap-2 mt-0.5 text-sage-deep">
                        {legacy ? (
                          <span className="mr-auto inline-flex items-center gap-1 text-[11px] text-ink-faint" title="Written as an internal learning. The client never sees it.">
                            <EyeOff size={12} /> Internal learning, hidden from the client
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => update(e.id, { isClient: e.isClient === false })}
                            title={e.isClient === false ? 'Hidden from the client. Click to show.' : 'Shown to the client. Click to hide.'}
                            className={cn('mr-auto inline-flex items-center gap-1 p-0.5 text-[11px] hover:text-ink-soft', e.isClient === false ? 'text-ink-faint' : 'text-pink')}
                          >
                            {e.isClient === false ? <><EyeOff size={12} /> Hidden from client</> : <><Eye size={12} /> Shown to client</>}
                          </button>
                        )}
                        <button type="button" onClick={() => remove(e.id)} className="p-0.5 hover:text-red-700" title="Remove" aria-label="Remove note"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Panel>
          )
        })}
      </div>
    </div>
  )
}

export function ResultPicker({ value, suggested, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {PLAN_RESULTS.map(r => (
        <button
          key={r.id}
          type="button"
          onClick={() => onChange(r.id)}
          className={cn('px-2.5 py-1 text-xs rounded-full border transition-colors', value === r.id ? cn(r.color, 'border-transparent font-medium') : 'border-sage-line text-ink-soft hover:border-ink hover:text-ink')}
        >
          {r.label}
        </button>
      ))}
      {suggested && suggested !== value && suggested !== 'pending' && (
        <span className="text-xs text-ink-faint ml-1">Metrics suggest: {optionLabel(PLAN_RESULTS, suggested)}</span>
      )}
    </div>
  )
}

export { Badge, formatMetric }

// ─── Visuals ─────────────────────────────────────────────────

/**
 * The screenshots on a plan: the ads, the posts, the emails. Drag any
 * number of images (or PDFs) onto the box and they are uploaded and shown
 * to the client as a gallery, in this order, each with a caption. `onAdd`
 * takes a list of Files and may throw with the server's reason.
 */
export function VisualsEditor({ attachments = [], onAdd, onChange, onRemove }) {
  const inputRef = useRef(null)
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState(null)
  const list = [...attachments].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const update = (id, patch) => onChange(list.map(a => a.id === id ? { ...a, ...patch } : a))

  async function addFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean)
    if (!files.length) return
    setError(null)
    setBusy(files.length)
    try { await onAdd(files) }
    catch (err) { setError(err?.message || 'The upload did not work.') }
    finally { setBusy(0) }
  }

  return (
    <div>
      <h2 className="text-base font-medium text-ink mb-1 inline-flex items-center gap-1.5">
        Visuals
        <Hint>What the work looks like: screenshots of the ads, the posts, the emails, the landing pages. They show on the client view as a gallery, in this order, with the caption underneath. Uploaded files are public.</Hint>
      </h2>
      <p className="text-sm text-ink-soft mb-4">Drag the screenshots in. Give each one a caption the client would read.</p>
      {list.length > 0 && (
        <SortableList ids={list.map(a => a.id)} strategy="grid" onReorder={ids => onChange(ids.map(id => list.find(a => a.id === id)))}>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 mb-4">
            {list.map(a => {
              const image = a.kind === 'file' && String(a.mime || '').startsWith('image/')
              return (
                <SortableItem key={a.id} id={a.id} className="group rounded-2xl border border-sage-line bg-white p-2">
                  {({ handle }) => (<>
                    <div className="relative overflow-hidden rounded-xl bg-sage-light">
                      {image ? (
                        <img src={a.thumb_url || a.url} alt="" className="aspect-[4/3] w-full object-cover object-top" />
                      ) : (
                        <a href={a.url} target="_blank" rel="noopener noreferrer" className="flex aspect-[4/3] w-full items-center justify-center text-ink-faint" title="Open"><FileText size={28} /></a>
                      )}
                      <div className="absolute left-1.5 top-1.5 rounded-full bg-white/90 p-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <DragHandle {...handle} size={13} />
                      </div>
                      <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink-soft hover:text-ink" title="Open"><ExternalLink size={13} /></a>
                        <button type="button" onClick={() => onRemove(a.id)} className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink-soft hover:text-red-600" title="Remove" aria-label="Remove visual"><Trash2 size={13} /></button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={a.title || ''}
                      placeholder="Caption for the client"
                      onChange={e => update(a.id, { title: e.target.value })}
                      className="mt-2 w-full border-b border-transparent bg-transparent px-1 py-1 text-sm text-ink placeholder:text-ink-faint hover:border-sage-line focus:border-ink focus:outline-none"
                    />
                  </>)}
                </SortableItem>
              )
            })}
          </div>
        </SortableList>
      )}
      <div
        onDragOver={e => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files) }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
        className={cn(
          'flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-4 transition-colors',
          error ? 'border-red-200 bg-red-50/40' : 'border-sage-deep bg-white hover:border-ink',
          over && 'border-ink bg-sage-light'
        )}
      >
        <div className={cn('shrink-0', error ? 'text-red-600' : 'text-ink-soft')}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : error ? <AlertTriangle size={18} /> : <ImagePlus size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{busy ? `Uploading ${busy} file${busy === 1 ? '' : 's'}…` : list.length ? 'Drop more screenshots here' : 'Drop the screenshots here'}</p>
          <p className="text-xs text-ink-soft">{error || 'Images or PDFs, up to 10 MB each. Several at once is fine.'}</p>
        </div>
        <span className="shrink-0 text-xs font-medium text-pink">Browse</span>
        <input ref={inputRef} type="file" multiple accept={VISUAL_ACCEPT} className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
      </div>
    </div>
  )
}

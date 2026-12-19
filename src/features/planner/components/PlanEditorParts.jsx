// Small building blocks for the Service Planner's internal editor.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Plus, Trash2, Star, Eye, EyeOff, ChevronRight, ExternalLink, ImagePlus, FileText, Loader2, AlertTriangle, Pencil, Check } from 'lucide-react'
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

/** How a config field's value reads on a card: the option label, Yes, or the value itself. */
export function fieldDisplay(field, value) {
  if (value === null || value === undefined || value === '') return null
  switch (field.type) {
    case 'select': return (field.options || []).find(o => o.id === value)?.label || null
    case 'toggle': return value ? (field.toggleLabel || 'Yes') : null
    case 'percent': return `${value}%`
    case 'currency': return formatCurrency(value)
    default: return String(value)
  }
}

/**
 * Text that reads as text and edits in place: no box until you hover or
 * click, and it grows with what is typed.
 */
export function AutoText({ value, onChange, placeholder, className, ariaLabel }) {
  const ref = useRef(null)
  const fit = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }
  useLayoutEffect(fit, [value])
  useEffect(() => {
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value || ''}
      placeholder={placeholder}
      aria-label={ariaLabel || placeholder}
      onChange={e => onChange(e.target.value)}
      className={cn(
        '-mx-2 block w-[calc(100%+1rem)] resize-none overflow-hidden rounded-xl border border-transparent bg-transparent px-2 py-1 text-ink placeholder:text-ink-faint transition-colors',
        'hover:border-sage-line hover:bg-white focus:border-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink/30',
        className
      )}
    />
  )
}

/**
 * One part of the plan, under a heading that folds it away. Open or closed
 * is remembered per browser for each kind of section, so a section the team
 * never looks at stays out of the way on every client.
 */
export function Section({ id, title, hint, summary, action, defaultOpen = true, children }) {
  const storageKey = `plan-section:${id}`
  const [open, setOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved === null ? defaultOpen : saved === '1'
    } catch { return defaultOpen }
  })
  const toggle = () => setOpen(was => {
    try { localStorage.setItem(storageKey, was ? '0' : '1') } catch { /* private mode */ }
    return !was
  })
  return (
    <section>
      <div className={cn('flex items-center gap-2', open ? 'mb-4' : '')}>
        <button type="button" onClick={toggle} aria-expanded={open} className="group inline-flex items-center gap-2 text-left">
          <ChevronRight size={16} className={cn('shrink-0 text-ink-faint transition-transform group-hover:text-ink', open && 'rotate-90')} />
          <h2 className="text-lg font-medium text-ink">{title}</h2>
        </button>
        {hint && <Hint>{hint}</Hint>}
        {summary && (
          <button type="button" onClick={toggle} className="min-w-0 truncate text-left text-sm text-ink-faint hover:text-ink-soft">{summary}</button>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">{open && action}</div>
      </div>
      {open && children}
    </section>
  )
}

/** Small round buttons that show on a card when you hover it. */
function CardTools({ handle, onEdit, editLabel = 'Edit' }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
      {handle && <DragHandle {...handle} size={13} />}
      {onEdit && (
        <button type="button" onClick={onEdit} className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-sage hover:text-ink" title={editLabel} aria-label={editLabel}>
          <Pencil size={13} />
        </button>
      )}
    </div>
  )
}

/** The footer of a card being edited: remove on the left, Done on the right. */
function EditFooter({ onRemove, onDone, removeLabel = 'Remove' }) {
  return (
    <div className="flex items-center justify-between border-t border-sage-line pt-3">
      <button type="button" onClick={onRemove} className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-red-700"><Trash2 size={13} /> {removeLabel}</button>
      <button type="button" onClick={onDone} className="inline-flex h-8 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-medium text-white hover:bg-ink/85"><Check size={13} /> Done</button>
    </div>
  )
}

/**
 * Tier, retainer, media budget and the plan settings. Shown as a strip of
 * boxes on the plan (PlanOverview); these are the fields behind its Edit.
 */
export function CommercialsFields({ service, plan, clientRetainer, onChange }) {
  const setSetting = (key, v) => onChange(p => ({ settings: { ...(p.settings || {}), [key]: v } }))
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
    </>
  )
}

// ─── Metrics ─────────────────────────────────────────────────

const METRIC_TONE = {
  met: { bar: 'bg-emerald-500', text: 'text-emerald-700', label: 'On target' },
  close: { bar: 'bg-amber-400', text: 'text-amber-700', label: 'Close' },
  missed: { bar: 'bg-red-400', text: 'text-red-700', label: 'Behind' },
}

/** How far along the target a metric is, 0 to 1 (a cost under target is full). */
function metricProgress(m) {
  const t = Number(m.target), a = Number(m.actual)
  if (m.target == null || m.target === '' || m.actual == null || m.actual === '' || Number.isNaN(t) || Number.isNaN(a)) return null
  if (m.lowerIsBetter) return a <= 0 ? 1 : Math.min(1, t / a)
  return t <= 0 ? 1 : Math.max(0, Math.min(1, a / t))
}

function MetricCard({ m, handle, onEdit, onStar }) {
  const status = metricStatus(m)
  const tone = METRIC_TONE[status]
  const progress = metricProgress(m)
  return (
    <>
      <div className="flex items-start gap-2">
        <button type="button" onClick={onStar} title={m.isPrimary ? 'Headline number on the client view' : 'Make this the headline number'} className={cn('mt-0.5', m.isPrimary ? 'text-pink' : 'text-sage-deep hover:text-ink-faint')}>
          <Star size={14} fill={m.isPrimary ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left text-sm text-ink-soft">{m.label || 'Untitled metric'}</button>
        <CardTools handle={handle} onEdit={onEdit} editLabel="Edit metric" />
      </div>
      <button type="button" onClick={onEdit} className="mt-3 block w-full text-left">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className={cn('text-3xl font-light tabular-nums', m.actual == null || m.actual === '' ? 'text-ink-faint' : 'text-ink')}>{formatMetric(m.actual, m.unit)}</span>
          <span className="text-sm text-ink-faint">target {formatMetric(m.target, m.unit)}{m.lowerIsBetter ? ' or under' : ''}</span>
        </span>
        <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-sage">
          {progress != null && <span className={cn('block h-full rounded-full', tone?.bar || 'bg-sage-deep')} style={{ width: `${Math.max(4, progress * 100)}%` }} />}
        </span>
        <span className="mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="min-w-0 truncate text-ink-faint">{m.note}</span>
          <span className={cn('shrink-0 font-medium', tone?.text || 'text-ink-faint')}>{tone?.label || 'No actual yet'}</span>
        </span>
      </button>
    </>
  )
}

function MetricEditCard({ m, update, onDone, onRemove }) {
  return (
    <div className="space-y-3">
      <input autoFocus type="text" value={m.label} placeholder="Metric" onChange={e => update({ label: e.target.value })} className={cn(inputCls, 'font-medium')} />
      <div className="grid grid-cols-3 gap-2">
        <Field label="Unit">
          <select value={m.unit} onChange={e => update({ unit: e.target.value })} className={cn(smallInputCls, 'w-full')}>
            {METRIC_UNITS.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
        </Field>
        <Field label="Target">
          <input type="number" value={m.target ?? ''} onChange={e => update({ target: e.target.value === '' ? null : Number(e.target.value) })} className={cn(smallInputCls, 'w-full')} />
        </Field>
        <Field label="Actual">
          <input type="number" value={m.actual ?? ''} onChange={e => update({ actual: e.target.value === '' ? null : Number(e.target.value) })} className={cn(smallInputCls, 'w-full')} />
        </Field>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-soft" title="Tick for cost metrics where a lower number beats the target">
        <input type="checkbox" checked={!!m.lowerIsBetter} onChange={e => update({ lowerIsBetter: e.target.checked })} className="accent-pink" /> Lower is better
      </label>
      <input type="text" value={m.note} placeholder="Note shown under the number (optional)" onChange={e => update({ note: e.target.value })} className={cn(inputCls, 'text-xs')} />
      <EditFooter onRemove={onRemove} onDone={onDone} />
    </div>
  )
}

export function MetricsEditor({ service, metrics, onChange, onRemove }) {
  const [editing, setEditing] = useState(null)
  const [adding, setAdding] = useState(false)
  const update = (id, patch) => onChange(metrics.map(m => m.id === id ? { ...m, ...patch } : m))
  const remove = id => { setEditing(null); onRemove ? onRemove(id) : onChange(metrics.filter(m => m.id !== id)) }
  const add = preset => {
    const metric = createMetric(preset)
    onChange([...metrics, metric])
    setAdding(false)
    if (!preset) setEditing(metric.id)
  }
  const setPrimary = id => onChange(metrics.map(m => ({ ...m, isPrimary: m.id === id })))
  const unused = service.metricPresets.filter(p => !metrics.some(m => m.label === p.label))
  const met = metrics.filter(m => metricStatus(m) === 'met').length
  const measured = metrics.filter(m => metricStatus(m)).length

  return (
    <Section
      id="targets"
      title="Targets and results"
      hint="What the goal is measured by. Set targets when planning, fill in actuals at the review. The starred metric is the headline number in the client view. Click a card to edit it."
      summary={metrics.length ? `${metrics.length} target${metrics.length === 1 ? '' : 's'}${measured ? ` · ${met} of ${measured} on target` : ''}` : 'None yet'}
    >
      <SortableList ids={metrics.map(m => m.id)} strategy="grid" onReorder={ids => onChange(ids.map(id => metrics.find(m => m.id === id)))}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {metrics.map(m => (
            <SortableItem key={m.id} id={m.id} className={cn('group rounded-2xl border bg-white p-5', editing === m.id ? 'border-ink' : 'border-sage-line')}>
              {({ handle }) => editing === m.id
                ? <MetricEditCard m={m} update={patch => update(m.id, patch)} onDone={() => setEditing(null)} onRemove={() => remove(m.id)} />
                : <MetricCard m={m} handle={handle} onEdit={() => setEditing(m.id)} onStar={() => setPrimary(m.id)} />}
            </SortableItem>
          ))}
          {adding ? (
            <div className="rounded-2xl border border-dashed border-sage-deep bg-white p-5">
              <p className="mb-3 text-sm font-medium text-ink">Add a target</p>
              <div className="flex flex-wrap gap-1.5">
                {unused.map(p => (
                  <button key={p.label} type="button" onClick={() => add(p)} className="inline-flex items-center gap-1 rounded-full border border-sage-line px-2.5 py-1 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink">
                    <Plus size={11} /> {p.label}
                  </button>
                ))}
                <button type="button" onClick={() => add()} className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1 text-xs text-ink-soft transition-colors hover:bg-sage-line hover:text-ink">
                  <Plus size={11} /> Custom
                </button>
              </div>
              <button type="button" onClick={() => setAdding(false)} className="mt-3 text-xs text-ink-faint hover:text-ink">Cancel</button>
            </div>
          ) : (
            <AddTile label="Add target" onClick={() => setAdding(true)} />
          )}
        </div>
      </SortableList>
    </Section>
  )
}

// ─── Items (campaigns, channels, pillars, flows, themes) ─────

const SHARE_COLOURS = ['bg-pink', 'bg-ink', 'bg-pink-light', 'bg-ink-faint', 'bg-pink-dark', 'bg-sage-deep', 'bg-ink-soft', 'bg-pink-100']
const shareColour = i => SHARE_COLOURS[i % SHARE_COLOURS.length]

/** The split of budget or content across the cards, as one bar with a legend. */
function ShareBar({ items, field }) {
  const parts = items.filter(item => Number(item.detail?.[field.key]) > 0).map((item, i) => ({ id: item.id, title: item.title || 'Untitled', share: Number(item.detail[field.key]), colour: shareColour(i) }))
  const total = parts.reduce((s, p) => s + p.share, 0)
  if (!parts.length) return null
  const scale = Math.max(100, total)
  return (
    <div className="mb-5 rounded-2xl border border-sage-line bg-white px-5 py-4">
      <div className="mb-2 flex items-baseline justify-between text-sm">
        <span className="text-ink-soft">{field.label}</span>
        <span className={cn('tabular-nums', total === 100 ? 'text-emerald-700' : 'text-amber-700')}>
          {total === 100 ? '100% allocated' : total < 100 ? `${100 - total}% not allocated` : `${total - 100}% over`}
        </span>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full bg-sage">
        {parts.map(p => <div key={p.id} className={cn('h-full border-r-2 border-white last:border-r-0', p.colour)} style={{ width: `${(p.share / scale) * 100}%` }} title={`${p.title} ${p.share}%`} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
        {parts.map(p => (
          <span key={p.id} className="inline-flex items-center gap-1.5 text-ink-soft">
            <span className={cn('h-2.5 w-2.5 rounded-full', p.colour)} />
            {p.title} <span className="tabular-nums text-ink">{p.share}%</span>
          </span>
        ))}
      </div>
    </div>
  )
}

function StatusPill({ value, onChange }) {
  const status = ITEM_STATUSES.find(s => s.id === value)
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={cn('shrink-0 max-w-[45%] cursor-pointer appearance-none truncate rounded-full border-0 px-2.5 py-0.5 text-xs font-medium', status?.color)}>
      {ITEM_STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
    </select>
  )
}

function ItemCard({ item, kindConfig, colour, handle, onEdit, onStatus }) {
  const facts = kindConfig.fields.filter(f => f.type !== 'percent').map(f => ({ f, text: fieldDisplay(f, item.detail?.[f.key]) })).filter(x => x.text)
  const shareField = kindConfig.fields.find(f => f.type === 'percent')
  const share = shareField ? Number(item.detail?.[shareField.key]) || 0 : null
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-2">
        <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left text-base font-medium text-ink">{item.title || <span className="font-normal text-ink-faint">Untitled {kindConfig.label.toLowerCase()}</span>}</button>
        <CardTools handle={handle} onEdit={onEdit} editLabel={`Edit ${kindConfig.label.toLowerCase()}`} />
        <StatusPill value={item.status} onChange={onStatus} />
      </div>
      <button type="button" onClick={onEdit} className="mt-1 flex flex-1 flex-col text-left">
        {item.description
          ? <span className="text-sm leading-relaxed text-ink-soft">{item.description}</span>
          : <span className="text-sm text-ink-faint">No description yet.</span>}
        {facts.length > 0 && (
          <span className="mt-4 flex flex-wrap gap-1.5">
            {facts.map(({ f, text }) => (
              <span key={f.key} className="inline-flex max-w-full items-baseline gap-1 rounded-lg bg-sage-light px-2 py-1 text-xs" title={f.label}>
                <span className="shrink-0 text-ink-faint">{f.label}</span>
                <span className="truncate text-ink">{text}</span>
              </span>
            ))}
          </span>
        )}
        {shareField && (
          <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs">
            <span className={cn('h-2.5 w-2.5 rounded-full', share ? colour : 'bg-sage-deep')} />
            <span className="text-ink-faint">{shareField.label}</span>
            <span className="tabular-nums text-ink">{share}%</span>
          </span>
        )}
      </button>
    </div>
  )
}

function ItemEditCard({ item, kindConfig, update, updateDetail, onDone, onRemove }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <input autoFocus type="text" value={item.title} placeholder={`${kindConfig.label} name`} onChange={e => update({ title: e.target.value })} className={cn(inputCls, 'font-medium')} />
        <StatusPill value={item.status} onChange={status => update({ status })} />
      </div>
      <textarea rows={2} value={item.description} placeholder="What it is for, in a sentence the client would read." onChange={e => update({ description: e.target.value })} className={cn(inputCls, 'resize-none text-ink-soft')} />
      <div className="grid grid-cols-2 gap-2">
        {kindConfig.fields.map(f => (
          <Field key={f.key} label={f.label} className={f.type === 'text' ? 'col-span-2' : ''}>
            <ConfigInput field={f} value={item.detail?.[f.key]} onChange={v => updateDetail(f.key, v)} />
          </Field>
        ))}
      </div>
      <EditFooter onRemove={onRemove} onDone={onDone} />
    </div>
  )
}

export function ItemsEditor({ kindConfig, items, onChange, onRemove }) {
  const [editing, setEditing] = useState(null)
  const mine = items.filter(i => i.kind === kindConfig.kind)
  const others = items.filter(i => i.kind !== kindConfig.kind)
  const commit = list => onChange([...others, ...list])
  const update = (id, patch) => commit(mine.map(i => i.id === id ? { ...i, ...patch } : i))
  const updateDetail = (id, key, value) => commit(mine.map(i => i.id === id ? { ...i, detail: { ...(i.detail || {}), [key]: value } } : i))
  const remove = id => { setEditing(null); onRemove ? onRemove(id) : commit(mine.filter(i => i.id !== id)) }
  const add = () => { const item = createItem(kindConfig); commit([...mine, item]); setEditing(item.id) }

  const shareField = kindConfig.fields.find(f => f.type === 'percent')
  const counts = ITEM_STATUSES.map(s => ({ s, n: mine.filter(i => i.status === s.id).length })).filter(x => x.n)

  return (
    <Section
      id={`items-${kindConfig.kind}`}
      title={kindConfig.plural}
      hint={kindConfig.hint ? `${kindConfig.hint} Click a card to edit it.` : 'Click a card to edit it.'}
      summary={mine.length ? counts.map(({ s, n }) => `${n} ${s.label.toLowerCase()}`).join(' · ') : 'None yet'}
    >
      {shareField && <ShareBar items={mine} field={shareField} />}
      <SortableList ids={mine.map(i => i.id)} strategy="grid" onReorder={ids => commit(ids.map(id => mine.find(i => i.id === id)))}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {mine.map((item, index) => (
            <SortableItem key={item.id} id={item.id} className={cn('group rounded-2xl border bg-white p-5', editing === item.id ? 'border-ink' : 'border-sage-line', item.status === 'ended' && editing !== item.id && 'opacity-70')}>
              {({ handle }) => editing === item.id
                ? <ItemEditCard item={item} kindConfig={kindConfig} update={patch => update(item.id, patch)} updateDetail={(k, v) => updateDetail(item.id, k, v)} onDone={() => setEditing(null)} onRemove={() => remove(item.id)} />
                : <ItemCard item={item} kindConfig={kindConfig} colour={shareColour(mine.filter(i => Number(i.detail?.[shareField?.key]) > 0).findIndex(i => i.id === item.id))} handle={handle} onEdit={() => setEditing(item.id)} onStatus={status => update(item.id, { status })} />}
            </SortableItem>
          ))}
          <AddTile label={`Add ${kindConfig.label.toLowerCase()}`} onClick={add} />
        </div>
      </SortableList>
    </Section>
  )
}

// ─── Notes ───────────────────────────────────────────────────

export function LogEditor({ log, onChange, onRemove }) {
  const update = (id, patch) => onChange(log.map(e => e.id === id ? { ...e, ...patch } : e))
  const remove = id => onRemove ? onRemove(id) : onChange(log.filter(e => e.id !== id))
  const add = kind => onChange([...log, createLogEntry(kind)])
  const shown = log.filter(e => !isLegacyNote(e) && e.isClient !== false).length
  return (
    <Section
      id="notes"
      title="Notes"
      hint="The record that outlives the period: what was actioned, what the impact was, what we recommend. These are the questions the monthly and quarterly reports answer. The notes shown to the client become the review on the client view; each has its own switch."
      summary={log.length ? `${log.length} note${log.length === 1 ? '' : 's'} · ${shown} shown to the client` : 'None yet'}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {LOG_KINDS.map(kind => {
          const entries = notesFor(log, kind.id)
          return (
            <div key={kind.id} className="flex flex-col rounded-2xl bg-sage-light p-4 ring-1 ring-inset ring-sage-line">
              <h3 className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink">
                {kind.label}
                {entries.length > 0 && <span className="text-xs font-normal text-ink-faint">{entries.length}</span>}
                <Hint>{kind.prompt}</Hint>
              </h3>
              <div className="space-y-2">
                {entries.map(e => {
                  const legacy = isLegacyNote(e)
                  const hidden = legacy || e.isClient === false
                  return (
                    <div key={e.id} className={cn('group rounded-xl border bg-white px-3 pb-2 pt-2', hidden ? 'border-dashed border-sage-deep' : 'border-sage-line')}>
                      <AutoText value={e.body} onChange={body => update(e.id, { body })} placeholder={kind.prompt} className="text-sm leading-relaxed" />
                      <div className="mt-1 flex items-center justify-between gap-2 text-sage-deep">
                        {legacy ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ink-faint" title="Written as an internal learning. The client never sees it.">
                            <EyeOff size={12} /> Internal learning
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => update(e.id, { isClient: e.isClient === false })}
                            title={e.isClient === false ? 'Hidden from the client. Click to show.' : 'Shown to the client. Click to hide.'}
                            className={cn('inline-flex items-center gap-1 text-[11px] hover:text-ink-soft', e.isClient === false ? 'text-ink-faint' : 'text-pink')}
                          >
                            {e.isClient === false ? <><EyeOff size={12} /> Hidden from client</> : <><Eye size={12} /> Shown to client</>}
                          </button>
                        )}
                        <button type="button" onClick={() => remove(e.id)} className="p-0.5 opacity-0 transition-opacity hover:text-red-700 group-hover:opacity-100 focus:opacity-100" title="Remove" aria-label="Remove note"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <button type="button" onClick={() => add(kind.id)} className={cn('inline-flex items-center gap-1 text-xs text-ink-faint hover:text-pink', entries.length ? 'mt-3' : '')}>
                <Plus size={12} /> {entries.length ? 'Add another' : 'Add a note'}
              </button>
            </div>
          )
        })}
      </div>
    </Section>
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
    <Section
      id="visuals"
      title="Visuals"
      hint="What the work looks like: screenshots of the ads, the posts, the emails, the landing pages. They show on the client view as a gallery, in this order, with the caption the client reads underneath. Uploaded files are public."
      summary={list.length ? `${list.length} screenshot${list.length === 1 ? '' : 's'}` : 'None yet'}
    >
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
    </Section>
  )
}

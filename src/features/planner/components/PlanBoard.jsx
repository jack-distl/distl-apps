// The body of a plan's internal view, laid out like the client view's report
// panels: each panel shows the high-level picture first (a row of numbers,
// a bar, a line of names) and opens to the detail on a click. Everything on
// show edits in place. Every panel starts closed on each visit.
import { useState } from 'react'
import { Plus, Star, Trash2, X, Eye, EyeOff } from 'lucide-react'
import { Fold } from '../../../components/Fold'
import { InlineText, InlineArea, InlineNumber, InlineSelect, InlineField } from '../../../components/Inline'
import { Hint, SortableList, SortableItem, DragHandle } from '../../../components'
import {
  ITEM_STATUSES, METRIC_UNITS, LOG_KINDS, PLAN_RESULTS,
  createItem, createMetric, createLogEntry, metricStatus, formatMetric, optionLabel, notesFor, isLegacyNote,
  groupItems, itemTargets, isAdditiveMetric, metricRollup, itemSpend, planMonths,
} from '../../../lib/servicePlanner'
import { formatCurrency, generateId } from '../../../lib/constants'
import { cn } from '../../../lib/utils'
import { ResultPicker } from './PlanEditorParts'
import { ItemMessages } from '../../journey/JourneyLinks'

const TONE = {
  met: { bar: 'bg-emerald-500', text: 'text-emerald-700', label: 'On target' },
  close: { bar: 'bg-amber-400', text: 'text-amber-700', label: 'Close' },
  missed: { bar: 'bg-red-400', text: 'text-red-700', label: 'Behind' },
}

const UNIT_AFFIX = { currency: { prefix: '$' }, percent: { suffix: '%' }, multiple: { suffix: '×' }, number: {} }

/** How far along its target a metric is, 0 to 1 (a cost under target is full). */
function progressOf(m) {
  const t = Number(m.target), a = Number(m.actual)
  if (m.target == null || m.target === '' || m.actual == null || m.actual === '' || Number.isNaN(t) || Number.isNaN(a)) return null
  if (m.lowerIsBetter) return a <= 0 ? 1 : Math.min(1, t / a)
  return t <= 0 ? 1 : Math.max(0, Math.min(1, a / t))
}

function ProgressBar({ m, className }) {
  const p = progressOf(m)
  const tone = TONE[metricStatus(m)]
  return (
    <span className={cn('block h-1.5 overflow-hidden rounded-full bg-sage', className)}>
      {p != null && <span className={cn('block h-full rounded-full', tone?.bar || 'bg-sage-deep')} style={{ width: `${Math.max(4, p * 100)}%` }} />}
    </span>
  )
}

const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`

// ─── Share of budget or content, with the dollars ────────────

const SHARE_COLOURS = ['bg-pink', 'bg-ink', 'bg-pink-light', 'bg-ink-faint', 'bg-pink-dark', 'bg-sage-deep', 'bg-ink-soft', 'bg-pink-100']
const shareColour = i => SHARE_COLOURS[i % SHARE_COLOURS.length]

function sharesOf(items, field) {
  return items.filter(i => Number(i.detail?.[field.key]) > 0).map((item, i) => ({ item, share: Number(item.detail[field.key]), colour: shareColour(i) }))
}

/** One bar for how a budget or the content splits, with each part's dollars when there is a media budget. */
function ShareBar({ plan, items, field, noun }) {
  const parts = sharesOf(items, field)
  if (!parts.length) return <p className="text-sm text-ink-faint">No {field.label.toLowerCase()} set yet.</p>
  const total = parts.reduce((s, p) => s + p.share, 0)
  const scale = Math.max(100, total)
  const budget = Number(plan.mediaSpend) || 0
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="text-ink-soft">
          {field.label}
          {budget > 0 && <span className="text-ink-faint"> of {formatCurrency(budget)}/mo media, up to {formatCurrency(budget * planMonths(plan))} this {noun}</span>}
        </span>
        <span className={cn('tabular-nums', total === 100 ? 'text-emerald-700' : 'text-amber-700')}>
          {total === 100 ? '100% allocated' : total < 100 ? `${100 - total}% not allocated` : `${total - 100}% over`}
        </span>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full bg-sage">
        {parts.map(p => <div key={p.item.id} className={cn('h-full border-r-2 border-white last:border-r-0', p.colour)} style={{ width: `${(p.share / scale) * 100}%` }} title={`${p.item.title || 'Untitled'} ${p.share}%`} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
        {parts.map(p => (
          <span key={p.item.id} className="inline-flex items-center gap-1.5 text-ink-soft">
            <span className={cn('h-2.5 w-2.5 rounded-full', p.colour)} />
            {p.item.title || 'Untitled'}
            <span className="tabular-nums text-ink">{p.share}%</span>
            {budget > 0 && <span className="tabular-nums text-ink-faint">{formatCurrency(Math.round(budget * p.share / 100))}/mo</span>}
          </span>
        ))}
      </div>
    </div>
  )
}

// ─── Account targets ─────────────────────────────────────────

/** A headline number: the actual big, the target under it, a bar. Edits in place. */
function MetricTile({ m, rollup, onUpdate }) {
  const affix = UNIT_AFFIX[m.unit] || {}
  const tone = TONE[metricStatus(m)]
  return (
    <div className="min-w-0 px-5 py-4">
      <div className="flex items-center gap-1.5">
        {m.isPrimary && <Star size={12} className="shrink-0 text-pink" fill="currentColor" />}
        <InlineText value={m.label} onChange={label => onUpdate({ label })} placeholder="Metric" className="text-sm text-ink-soft" />
      </div>
      <div className="mt-1 text-4xl font-extralight tracking-tight text-ink">
        <InlineNumber value={m.actual} onChange={actual => onUpdate({ actual })} {...affix} readOnly={!!rollup} ariaLabel={`${m.label} actual`} />
      </div>
      <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1 text-xs text-ink-faint">
        target <InlineNumber value={m.target} onChange={target => onUpdate({ target })} {...affix} readOnly={!!rollup} ariaLabel={`${m.label} target`} className="text-ink-soft" />
        {m.lowerIsBetter && ' or under'}
      </p>
      <ProgressBar m={m} className="mt-3" />
      <p className="mt-1.5 flex justify-between gap-2 text-xs">
        <span className="truncate text-ink-faint">{rollup ? `Adds up from ${plural(rollup.count, 'campaign')}` : m.note}</span>
        <span className={cn('shrink-0 font-medium', tone?.text || 'text-ink-faint')}>{tone?.label || 'No actual yet'}</span>
      </p>
    </div>
  )
}

/** The full list of account targets, every setting in place. */
function TargetsTable({ metrics, items, onChange, onRemove }) {
  const update = (id, patch) => onChange(metrics.map(m => m.id === id ? { ...m, ...patch } : m))
  const setPrimary = id => onChange(metrics.map(m => ({ ...m, isPrimary: m.id === id })))
  return (
    <SortableList ids={metrics.map(m => m.id)} onReorder={ids => onChange(ids.map(id => metrics.find(m => m.id === id)))}>
      <div className="overflow-hidden rounded-2xl border border-sage-line">
        <div className="grid grid-cols-[2rem_minmax(0,2fr)_4rem_6rem_6rem_minmax(0,2fr)_2rem] items-center gap-2 bg-sage-light px-3 py-2 text-xs font-medium text-ink-soft">
          <span /><span>Measure</span><span>Unit</span><span>Target</span><span>Actual</span><span>Note under the number</span><span />
        </div>
        {metrics.map(m => {
          const rollup = metricRollup(m, items)
          const affix = UNIT_AFFIX[m.unit] || {}
          return (
            <SortableItem key={m.id} id={m.id} className="group grid grid-cols-[2rem_minmax(0,2fr)_4rem_6rem_6rem_minmax(0,2fr)_2rem] items-center gap-2 border-t border-sage-line bg-white px-3 py-2 text-sm">
              {({ handle }) => (<>
                <span className="flex items-center gap-0.5">
                  <DragHandle {...handle} size={12} />
                  <button type="button" onClick={() => setPrimary(m.id)} title={m.isPrimary ? 'The headline number on the client view' : 'Make this the headline number'} className={m.isPrimary ? 'text-pink' : 'text-sage-deep hover:text-ink-faint'}>
                    <Star size={13} fill={m.isPrimary ? 'currentColor' : 'none'} />
                  </button>
                </span>
                <span className="min-w-0">
                  <InlineText value={m.label} onChange={label => update(m.id, { label })} placeholder="Metric" />
                  <button type="button" onClick={() => update(m.id, { lowerIsBetter: !m.lowerIsBetter })} className={cn('text-[11px]', m.lowerIsBetter ? 'text-pink' : 'text-ink-faint hover:text-ink-soft')} title="For costs, where a lower number beats the target">
                    {m.lowerIsBetter ? 'Lower is better' : 'Higher is better'}
                  </button>
                </span>
                <InlineSelect value={m.unit} options={METRIC_UNITS} onChange={unit => update(m.id, { unit: unit || 'number' })} placeholder="#" ariaLabel="Unit" />
                <InlineNumber value={m.target} onChange={target => update(m.id, { target })} {...affix} readOnly={!!rollup} ariaLabel="Target" />
                <InlineNumber value={m.actual} onChange={actual => update(m.id, { actual })} {...affix} readOnly={!!rollup} ariaLabel="Actual" />
                <InlineText value={m.note} onChange={note => update(m.id, { note })} placeholder={rollup ? `Adds up from ${plural(rollup.count, 'campaign')}` : 'Optional'} className="text-xs" />
                <button type="button" onClick={() => onRemove(m.id)} className="text-sage-deep opacity-0 transition-opacity hover:text-red-700 group-hover:opacity-100 focus:opacity-100" title="Remove" aria-label="Remove target"><Trash2 size={13} /></button>
              </>)}
            </SortableItem>
          )
        })}
      </div>
    </SortableList>
  )
}

/** "+ Add target": the service's presets not used yet, or a custom one. */
function AddTarget({ presets, onAdd, label = 'Add target' }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-sage-deep px-3 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink">
        <Plus size={12} /> {label}
      </button>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {presets.map(p => (
        <button key={p.label} type="button" onClick={() => { onAdd(p); setOpen(false) }} className="inline-flex items-center gap-1 rounded-full border border-sage-line px-2.5 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink">
          <Plus size={11} /> {p.label}
        </button>
      ))}
      <button type="button" onClick={() => { onAdd(null); setOpen(false) }} className="inline-flex items-center gap-1 rounded-full bg-sage px-2.5 py-1 text-xs text-ink-soft hover:bg-sage-line hover:text-ink"><Plus size={11} /> Custom</button>
      <button type="button" onClick={() => setOpen(false)} className="p-1 text-ink-faint hover:text-ink" aria-label="Cancel"><X size={13} /></button>
    </span>
  )
}

// ─── Cards: campaigns, channels, pillars, flows, themes ──────

function StatusPill({ value, onChange }) {
  const status = ITEM_STATUSES.find(s => s.id === value)
  return (
    <select value={value} onChange={e => onChange(e.target.value)} aria-label="Status" className={cn('shrink-0 cursor-pointer appearance-none rounded-full border-0 px-2.5 py-0.5 text-xs font-medium', status?.color)}>
      {ITEM_STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
    </select>
  )
}

/** A campaign's own targets: small rows of name, actual and target. */
function ItemTargets({ item, noun, presets, onChange }) {
  const targets = itemTargets(item)
  const names = [...new Set(presets.map(p => p.label))].map(label => ({ id: label, label }))
  const set = list => onChange(list)
  const update = (id, patch) => set(targets.map(t => {
    if (t.id !== id) return t
    const next = { ...t, ...patch }
    // Naming it after an account target or preset takes its unit too.
    if (patch.label !== undefined) {
      const known = presets.find(p => p.label.trim().toLowerCase() === patch.label.trim().toLowerCase())
      if (known) Object.assign(next, { unit: known.unit || 'number', lowerIsBetter: !!known.lowerIsBetter })
    }
    return next
  }))
  return (
    <div className="space-y-2">
      {targets.map(t => {
        const affix = UNIT_AFFIX[t.unit] || {}
        const tone = TONE[metricStatus(t)]
        return (
          <div key={t.id} className="group/t">
            <div className="flex items-baseline gap-2 text-sm">
              <InlineSelect value={t.label || null} options={names} onChange={label => update(t.id, { label: label || '' })} custom customPlaceholder="Name your own target" placeholder="Pick a target" ariaLabel="Target" className="min-w-0 flex-1 text-ink-soft" />
              <span className="shrink-0 font-medium text-ink"><InlineNumber value={t.actual} onChange={actual => update(t.id, { actual })} {...affix} ariaLabel="Actual" /></span>
              <span className="shrink-0 text-xs text-ink-faint">of <InlineNumber value={t.target} onChange={target => update(t.id, { target })} {...affix} ariaLabel="Target" /></span>
              <button type="button" onClick={() => set(targets.filter(x => x.id !== t.id))} className="shrink-0 text-sage-deep opacity-0 hover:text-red-700 group-hover/t:opacity-100 focus:opacity-100" aria-label="Remove target"><X size={12} /></button>
            </div>
            <div className="flex items-center gap-2">
              <ProgressBar m={t} className="flex-1" />
              <span className={cn('w-16 shrink-0 text-right text-[11px]', tone?.text || 'text-ink-faint')}>{tone?.label || (isAdditiveMetric(t) ? 'Adds up' : '')}</span>
            </div>
          </div>
        )
      })}
      <button type="button" onClick={() => set([...targets, { id: generateId(), label: '', unit: 'number', target: null, actual: null, lowerIsBetter: false }])} className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-pink">
        <Plus size={12} /> Add a target for this {noun}
      </button>
    </div>
  )
}

/** One card, edited in place: name, status, what it's for, its fields, its share and spend, its targets. */
function ItemCard({ item, kindConfig, plan, noun, colour, presets, handle, onUpdate, onRemove }) {
  const shareField = kindConfig.fields.find(f => f.type === 'percent')
  const spend = shareField ? itemSpend(plan, item, shareField.key) : null
  const updateDetail = (key, value) => onUpdate({ detail: { ...(item.detail || {}), [key]: value } })
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-1.5">
        <DragHandle {...handle} size={13} className="mt-1.5 -ml-1 opacity-0 group-hover:opacity-100" />
        <InlineText value={item.title} onChange={title => onUpdate({ title })} placeholder={`${kindConfig.label} name`} className="min-w-0 flex-1 text-base font-medium text-ink" />
        <StatusPill value={item.status} onChange={status => onUpdate({ status })} />
        <button type="button" onClick={onRemove} className="mt-0.5 shrink-0 p-0.5 text-sage-deep opacity-0 transition-opacity hover:text-red-700 group-hover:opacity-100 focus:opacity-100" title="Remove" aria-label={`Remove ${kindConfig.label.toLowerCase()}`}><Trash2 size={13} /></button>
      </div>
      <InlineArea value={item.description} onChange={description => onUpdate({ description })} placeholder="What it is for, in a sentence the client would read." className="mt-0.5 text-sm leading-relaxed text-ink-soft" />
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 text-sm">
        {kindConfig.fields.filter(f => f.type !== 'percent').map(f => (
          <div key={f.key} className="contents">
            <dt className="text-xs text-ink-faint">{f.label}</dt>
            <dd className="min-w-0 text-ink"><InlineField field={f} value={item.detail?.[f.key]} onChange={v => updateDetail(f.key, v)} /></dd>
          </div>
        ))}
      </dl>
      <ItemMessages item={item} kindConfig={kindConfig} onUpdate={onUpdate} className="mt-3" />
      {shareField && (
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className={cn('h-2.5 w-2.5 self-center rounded-full', colour || 'bg-sage-deep')} />
          <span className="text-xs text-ink-faint">{shareField.label}</span>
          <InlineNumber value={item.detail?.[shareField.key]} onChange={v => updateDetail(shareField.key, v)} suffix="%" ariaLabel={shareField.label} className="font-medium text-ink" />
          {spend && <span className="text-xs text-ink-faint">· {formatCurrency(spend.month)}/mo, up to {formatCurrency(spend.period)} this {noun}</span>}
        </div>
      )}
      {kindConfig.targets && (
        <div className="mt-4 border-t border-sage-line pt-3">
          <ItemTargets item={item} noun={kindConfig.label.toLowerCase()} presets={presets} onChange={targets => updateDetail('targets', targets)} />
        </div>
      )}
    </div>
  )
}

/** The cards for one kind, grouped like the client view (by stage for campaigns). */
function ItemCards({ kindConfig, plan, noun, presets, onChangeItems, onRemoveItem }) {
  const items = plan.items || []
  const mine = items.filter(i => i.kind === kindConfig.kind)
  const others = items.filter(i => i.kind !== kindConfig.kind)
  const commit = list => onChangeItems([...others, ...list])
  const update = (id, patch) => commit(mine.map(i => i.id === id ? { ...i, ...patch } : i))
  const shareField = kindConfig.fields.find(f => f.type === 'percent')
  const colours = shareField ? Object.fromEntries(sharesOf(mine, shareField).map(p => [p.item.id, p.colour])) : {}
  const groups = groupItems(items, kindConfig)

  const card = item => (
    <SortableItem key={item.id} id={item.id} className={cn('group rounded-[1.75rem] bg-sage p-6', item.status === 'ended' && 'opacity-70')}>
      {({ handle }) => (
        <ItemCard item={item} kindConfig={kindConfig} plan={plan} noun={noun} colour={colours[item.id]} presets={presets} handle={handle}
          onUpdate={patch => update(item.id, patch)} onRemove={() => onRemoveItem(item.id)} />
      )}
    </SortableItem>
  )

  return (
    <div className="space-y-6">
      <SortableList ids={mine.map(i => i.id)} strategy="grid" onReorder={ids => commit(ids.map(id => mine.find(i => i.id === id)))}>
        {groups.map(g => (
          <div key={g.id}>
            {g.label && (
              <p className="mb-3 text-sm">
                <span className="font-medium text-ink">{g.label}</span>
                {g.hint && <span className="ml-2 text-ink-faint">{g.hint}</span>}
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">{g.items.map(card)}</div>
          </div>
        ))}
      </SortableList>
      <button type="button" onClick={() => commit([...mine, createItem(kindConfig)])} className="inline-flex items-center gap-1 rounded-full border border-dashed border-sage-deep px-3 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink">
        <Plus size={12} /> Add {kindConfig.label.toLowerCase()}
      </button>
    </div>
  )
}

// ─── Panels ──────────────────────────────────────────────────

/**
 * The results with the structure behind them: for paid media "Campaigns and
 * results". The account's targets as headline numbers and the budget split
 * always show; the detail opens every target and the campaigns, each with
 * its own fields, spend and targets.
 */
export function ResultsPanel({ service, plan, kindConfig, onChangeMetrics, onRemoveMetric, onChangeItems, onRemoveItem }) {
  const metrics = plan.metrics || []
  const items = plan.items || []
  const mine = kindConfig ? items.filter(i => i.kind === kindConfig.kind) : []
  const noun = service.periodNoun
  const shareField = kindConfig?.fields.find(f => f.type === 'percent')
  const measured = metrics.filter(m => metricStatus(m))
  const met = measured.filter(m => metricStatus(m) === 'met').length
  const live = mine.filter(i => i.status === 'live').length
  const unused = service.metricPresets.filter(p => !metrics.some(m => m.label === p.label))
  // Names a campaign target can take: the account's own first, then the presets.
  const presets = [...metrics.filter(m => m.label).map(m => ({ label: m.label, unit: m.unit, lowerIsBetter: m.lowerIsBetter })), ...unused]
  const addMetric = preset => onChangeMetrics([...metrics, createMetric(preset || {})])
  const updateMetric = (id, patch) => onChangeMetrics(metrics.map(m => m.id === id ? { ...m, ...patch } : m))
  const ordered = [...metrics].sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0))

  const summary = [
    metrics.length ? (measured.length ? `${met} of ${plural(measured.length, 'target')} on target` : plural(metrics.length, 'target')) : 'No targets yet',
    kindConfig && mine.length ? `${plural(mine.length, kindConfig.label.toLowerCase())}, ${live} live` : null,
  ].filter(Boolean).join(' · ')

  return (
    <Fold
      kicker="Key numbers"
      title={kindConfig ? `${kindConfig.plural} and results` : 'Targets and results'}
      hint={`The account's targets are the headline numbers. ${kindConfig ? `A ${kindConfig.label.toLowerCase()} can have targets of its own: counts and revenue with the same name as an account target add up into it, so a client can run one account-wide goal or a goal per ${kindConfig.label.toLowerCase()}. ` : ''}The starred target leads the client view. Click any number to change it.`}
      summary={summary}
      openLabel={kindConfig ? `Show ${kindConfig.plural.toLowerCase()} and every target` : 'Show every target'}
      closeLabel="Hide detail"
      peek={
        <div className="space-y-6">
          {metrics.length > 0 ? (
            <div className="grid grid-cols-1 divide-y divide-sage-line overflow-hidden rounded-[1.75rem] border border-sage-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              {ordered.map(m => <MetricTile key={m.id} m={m} rollup={metricRollup(m, items)} onUpdate={patch => updateMetric(m.id, patch)} />)}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-sage-deep px-5 py-4 text-sm text-ink-soft">
              No targets yet. <AddTarget presets={unused} onAdd={addMetric} />
            </div>
          )}
          {shareField && mine.length > 0 && <ShareBar plan={plan} items={mine} field={shareField} noun={noun} />}
        </div>
      }
    >
      <div className="space-y-8">
        <div>
          <p className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink">Every target<Hint>Set targets when planning and fill in actuals at the review. A target that adds up from the {kindConfig?.plural.toLowerCase() || 'cards'} takes its numbers from them.</Hint></p>
          {metrics.length > 0 && <TargetsTable metrics={metrics} items={items} onChange={onChangeMetrics} onRemove={onRemoveMetric} />}
          <div className="mt-3"><AddTarget presets={unused} onAdd={addMetric} /></div>
        </div>
        {kindConfig && (
          <div>
            <p className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink">{kindConfig.plural}{kindConfig.hint && <Hint>{kindConfig.hint}</Hint>}</p>
            <ItemCards kindConfig={kindConfig} plan={plan} noun={noun} presets={presets} onChangeItems={onChangeItems} onRemoveItem={onRemoveItem} />
          </div>
        )}
      </div>
    </Fold>
  )
}

/** Any other kind of card (content pillars, campaign themes): names first, the cards behind Show. */
export function ItemsPanel({ service, plan, kindConfig, onChangeItems, onRemoveItem }) {
  const mine = (plan.items || []).filter(i => i.kind === kindConfig.kind)
  const shareField = kindConfig.fields.find(f => f.type === 'percent')
  const counts = ITEM_STATUSES.map(s => ({ s, n: mine.filter(i => i.status === s.id).length })).filter(x => x.n)
  return (
    <Fold
      kicker="Structure"
      title={kindConfig.plural}
      hint={kindConfig.hint}
      summary={mine.length ? counts.map(({ s, n }) => `${n} ${s.label.toLowerCase()}`).join(' · ') : 'None yet'}
      openLabel={`Show ${kindConfig.plural.toLowerCase()}`}
      closeLabel="Hide detail"
      peek={mine.length > 0 && (shareField
        ? <ShareBar plan={{ ...plan, mediaSpend: 0 }} items={mine} field={shareField} noun={service.periodNoun} />
        : (
          <div className="flex flex-wrap gap-2">
            {mine.map(i => {
              const status = ITEM_STATUSES.find(s => s.id === i.status)
              return <span key={i.id} className="inline-flex items-center gap-2 rounded-full border border-sage-line px-3 py-1 text-sm text-ink">{i.title || 'Untitled'}<span className={cn('rounded-full px-1.5 text-[11px]', status?.color)}>{status?.label}</span></span>
            })}
          </div>
        ))}
    >
      <ItemCards kindConfig={kindConfig} plan={plan} noun={service.periodNoun} presets={[]} onChangeItems={onChangeItems} onRemoveItem={onRemoveItem} />
    </Fold>
  )
}

/** The review: what we did, what happened, what's next. Counts first, the notes behind Show. */
export function NotesPanel({ service, log, onChange, onRemove }) {
  const update = (id, patch) => onChange(log.map(e => e.id === id ? { ...e, ...patch } : e))
  const add = kind => onChange([...log, createLogEntry(kind)])
  const shown = log.filter(e => !isLegacyNote(e) && e.isClient !== false).length
  return (
    <Fold
      kicker={`The ${service.periodNoun} in review`}
      title="What we did, what happened, what's next"
      hint="The record that outlives the period, and what the monthly and quarterly reports answer. Notes shown to the client become the review on the client view; each has its own switch."
      summary={log.length ? `${plural(log.length, 'note')}, ${shown} shown to the client` : 'No notes yet'}
      openLabel="Show notes"
      closeLabel="Hide notes"
      peek={
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {LOG_KINDS.map((kind, k) => {
            const entries = notesFor(log, kind.id)
            return (
              <div key={kind.id} className="rounded-[1.75rem] bg-sage px-6 py-5">
                <p className="text-2xl font-extralight tabular-nums text-pink">{String(k + 1).padStart(2, '0')}</p>
                <p className="mt-1 text-sm font-medium text-ink">{kind.label}</p>
                <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{entries[entries.length - 1]?.body || <span className="text-ink-faint">{kind.prompt}</span>}</p>
              </div>
            )
          })}
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {LOG_KINDS.map(kind => {
          const entries = notesFor(log, kind.id)
          return (
            <div key={kind.id} className="flex flex-col rounded-[1.75rem] bg-sage p-5">
              <p className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink">{kind.label}<Hint>{kind.prompt}</Hint></p>
              <div className="space-y-2">
                {entries.map(e => {
                  const legacy = isLegacyNote(e)
                  const hidden = legacy || e.isClient === false
                  return (
                    <div key={e.id} className={cn('group rounded-xl border bg-white px-3 py-2', hidden ? 'border-dashed border-sage-deep' : 'border-sage-line')}>
                      <InlineArea value={e.body} onChange={body => update(e.id, { body })} placeholder={kind.prompt} className="text-sm leading-relaxed" />
                      <div className="mt-1 flex items-center justify-between gap-2 text-sage-deep">
                        {legacy ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ink-faint" title="Written as an internal learning. The client never sees it."><EyeOff size={12} /> Internal learning</span>
                        ) : (
                          <button type="button" onClick={() => update(e.id, { isClient: e.isClient === false })} title={e.isClient === false ? 'Hidden from the client. Click to show.' : 'Shown to the client. Click to hide.'} className={cn('inline-flex items-center gap-1 text-[11px] hover:text-ink-soft', e.isClient === false ? 'text-ink-faint' : 'text-pink')}>
                            {e.isClient === false ? <><EyeOff size={12} /> Hidden from client</> : <><Eye size={12} /> Shown to client</>}
                          </button>
                        )}
                        <button type="button" onClick={() => onRemove(e.id)} className="p-0.5 opacity-0 transition-opacity hover:text-red-700 group-hover:opacity-100 focus:opacity-100" title="Remove" aria-label="Remove note"><Trash2 size={13} /></button>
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
    </Fold>
  )
}

/** How the period landed: the result and the line for the client, both in place. */
export function LandedPanel({ plan, suggested, onChange }) {
  const result = PLAN_RESULTS.find(r => r.id === (plan.result || 'pending')) || PLAN_RESULTS[0]
  return (
    <Fold
      kicker="The result"
      title="How the period landed"
      hint="Set at the review. Drives the badge on the client view and the history strip; the targets suggest an answer but the team decides."
      summary={optionLabel(PLAN_RESULTS, result.id)}
      peek={
        <div className="space-y-3">
          <ResultPicker value={result.id} suggested={suggested} onChange={r => onChange({ result: r })} />
          <InlineArea value={plan.summary} onChange={summary => onChange({ summary })} placeholder="One or two sentences summing the period up for the client." className="text-base font-light leading-relaxed" />
        </div>
      }
    />
  )
}

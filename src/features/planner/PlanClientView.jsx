import { CheckCircle2, Circle, ArrowRight } from 'lucide-react'
import { Badge } from '../../components/ui/badge'
import { Tag, ClientToolbar } from '../../components'
import { PeriodPills, periodOrder } from '../../components/PeriodPills'
import { Report, ReportCover, ReportPage, ReportStats, ReportTable, ReportList, ReportNote, ReportGallery, ReportEnd, Kicker, TD } from '../../components/report'
import {
  ITEM_STATUSES, PLAN_RESULTS, LOG_KINDS,
  planPeriodLabel, formatMetric, metricStatus, metricProgress, primaryMetric,
  groupItems, logEntries, planHistory, optionLabel,
} from '../../lib/servicePlanner'
import { formatCurrency } from '../../lib/constants'
import { cn } from '../../lib/utils'
import { ItemMessages } from '../journey/JourneyLinks'

const STATUS_TONE = { met: 'text-emerald-600', close: 'text-amber-600', missed: 'text-red-500' }
const STATUS_BAR = { met: 'bg-emerald-500', close: 'bg-amber-400', missed: 'bg-red-400' }
const STAT_TONE = { met: 'good', close: 'neutral', missed: 'bad' }

function ResultBadge({ result, className }) {
  const r = PLAN_RESULTS.find(x => x.id === result) || PLAN_RESULTS[0]
  return <Badge className={cn(r.color, className)}>{r.client}</Badge>
}

function fieldDisplay(field, value) {
  if (value === null || value === undefined || value === '') return null
  if (field.type === 'select') return optionLabel(field.options, value)
  if (field.type === 'percent') return `${value}%`
  return String(value)
}

/** "163 / 140 target" for a stat tile's sub line. */
function metricSub(m, noun) {
  if (m.actual == null || m.actual === '') return m.target != null && m.target !== '' ? `Target ${formatMetric(m.target, m.unit)}${m.lowerIsBetter ? ' or less' : ''} · results follow as the ${noun} runs` : 'Target being set'
  if (m.target == null || m.target === '') return 'Target to come'
  const status = metricStatus(m)
  const word = status === 'met' ? 'Target met' : status === 'close' ? 'Close to target' : 'Further to go'
  return `${word} · ${formatMetric(m.target, m.unit)}${m.lowerIsBetter ? ' or less' : ''}`
}

/**
 * A plan as the client reads it: the goal for the quarter (or half-year),
 * the headline numbers, the approach, the structure, what it looks like,
 * the numbers in full, the review and the record period by period. Only
 * periods the team has shared reach it.
 */
export default function PlanClientView({ clientName, service, plan, plans, selectedPlanId, onPlanChange }) {
  const copy = service.clientCopy
  const filled = v => v !== null && v !== undefined && v !== ''
  const metrics = plan.metrics.filter(m => (m.label || '').trim() && (filled(m.target) || filled(m.actual)))
  const primaryAny = primaryMetric(plan)
  const primary = primaryAny && metrics.some(m => m.id === primaryAny.id) ? primaryAny : null
  const history = planHistory(plans)
  const reviewKinds = LOG_KINDS.filter(k => k.client)
  const hasReview = reviewKinds.some(k => logEntries(plan, k.id, true).length)
  const benchmarking = !!plan.settings?.benchmarking
  const noun = service.periodNoun // "quarter" or "half-year": the client's word for a period
  const showBudget = service.budget.spend && plan.mediaSpend > 0
  const label = planPeriodLabel(plan)
  const visuals = plan.attachments || []
  const result = plan.result && plan.result !== 'pending' ? plan.result : null
  // Only what's filled in reaches the client: an item with no title or
  // description, an empty review list or a page with nothing on it is left out.
  const items = plan.items.filter(i => (i.title || '').trim() || (i.description || '').trim())

  // The headline tiles: the starred metric first, the media budget, then the rest.
  const ordered = primary ? [primary, ...metrics.filter(m => m.id !== primary.id)] : metrics
  const tiles = ordered.slice(0, showBudget ? 3 : 4).map(m => {
    const status = metricStatus(m)
    return { key: m.id, label: m.label, value: formatMetric(m.actual ?? m.target, m.unit), sub: metricSub(m, noun), tone: status ? STAT_TONE[status] : 'neutral' }
  })
  if (showBudget) tiles.splice(1, 0, { key: 'budget', label: 'Media budget / month', value: formatCurrency(plan.mediaSpend), sub: 'What goes to the ad platforms themselves', tone: 'neutral' })

  const pills = [...plans].sort((a, b) => periodOrder(a) - periodOrder(b)).map(p => ({ id: p.id, label: planPeriodLabel(p) }))

  return (
    <Report>
      {/* Sticks under the tabs with the rest of the header */}
      <ClientToolbar><div className="flex w-full"><PeriodPills label="Period" periods={pills} value={selectedPlanId} onChange={onPlanChange} /></div></ClientToolbar>
      <ReportCover
        kicker={`Prepared by Distl · ${service.label}`}
        title={clientName}
        period={label}
        description={service.intro}
        aside={plan.goal ? (
          <div>
            <Kicker tone="white" className="mb-2">The goal for this {noun}</Kicker>
            <p className="text-xl font-light leading-snug text-white md:text-2xl">{plan.goal}</p>
            {result && <div className="mt-4"><ResultBadge result={plan.result} /></div>}
          </div>
        ) : null}
      >
        {result && !plan.goal && <ResultBadge result={plan.result} />}
      </ReportCover>

      {(tiles.length > 0 || plan.summary || benchmarking) && (
      <ReportPage
        kicker="Key numbers"
        title={tiles.length ? `What ${label} delivered` : `How ${label} went`}
        intro={plan.summary || (benchmarking ? `This is a benchmarking ${noun}: the first months of a new account set the baseline the next goal is measured against.` : null)}
      >
        {tiles.length > 0 && <ReportStats items={tiles} />}
        {primary && metricProgress(primary) != null && (
          <div className="mt-6 max-w-3xl">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-ink-soft">{primary.label} against target</span>
              <span className={cn('font-medium tabular-nums', STATUS_TONE[metricStatus(primary)] || 'text-ink')}>{Math.round(metricProgress(primary))}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-sage">
              <div className={cn('h-full rounded-full', STATUS_BAR[metricStatus(primary)] || 'bg-pink')} style={{ width: `${Math.min(100, metricProgress(primary))}%` }} />
            </div>
            {primary.note && <p className="mt-2 text-xs text-ink-faint">{primary.note}</p>}
          </div>
        )}
      </ReportPage>
      )}

      {(plan.strategy || benchmarking) && (
        <ReportPage kicker="The approach" title="How we are going about it">
          {plan.strategy && <p className="max-w-4xl text-lg leading-relaxed text-ink md:text-xl whitespace-pre-line">{plan.strategy}</p>}
          {benchmarking && !plan.summary && (
            <ReportNote className="mt-6 max-w-4xl" lead={`A benchmarking ${noun}.`}>The first months of a new account set the baseline the next goal is measured against.</ReportNote>
          )}
        </ReportPage>
      )}

      {items.length > 0 && (
      <ReportPage kicker={copy.structure} title="What is running">
        {(
          <div className="space-y-12">
            {service.itemKinds.map(kindConfig => {
              const groups = groupItems(items, kindConfig)
              if (!groups.length) return null
              return (
                <div key={kindConfig.kind}>
                  {service.itemKinds.length > 1 && <h3 className="mb-4 text-lg font-medium text-ink">{kindConfig.plural}</h3>}
                  <div className="space-y-8">
                    {groups.map(group => (
                      <div key={group.id}>
                        {group.label && (
                          <div className="mb-3 flex items-baseline gap-3 border-t border-sage-line pt-3">
                            <h4 className="text-base font-medium text-ink">{group.label}</h4>
                            {group.hint && <span className="text-sm text-ink-faint">{group.hint}</span>}
                          </div>
                        )}
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                          {group.items.map(item => <ItemCard key={item.id} item={item} kindConfig={kindConfig} />)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ReportPage>
      )}

      {visuals.length > 0 && (
        <ReportPage kicker="What it looks like" title="The work, as people see it">
          <ReportGallery items={visuals} columns={visuals.length >= 4 ? 4 : 3} />
        </ReportPage>
      )}

      {metrics.length > 0 && (
        <ReportPage kicker={copy.scoreboard} title="Every target, and where it landed">
          <ReportTable head={[{ label: 'Measure' }, { label: 'Target', align: 'right' }, { label: 'Actual', align: 'right' }, { label: 'Against target', className: 'w-48' }]}>
            {metrics.map(m => {
              const status = metricStatus(m)
              const progress = metricProgress(m)
              return (
                <tr key={m.id}>
                  <td className={TD}>
                    <span className="font-medium">{m.label}</span>
                    {m.isPrimary && <Tag tone="pink" size="xs" className="ml-2">Main measure</Tag>}
                    {m.note && <span className="block text-xs text-ink-faint">{m.note}</span>}
                  </td>
                  <td className={cn(TD, 'text-right tabular-nums whitespace-nowrap')}>{formatMetric(m.target, m.unit)}{m.lowerIsBetter && <span className="text-ink-faint"> or less</span>}</td>
                  <td className={cn(TD, 'text-right font-medium tabular-nums', status ? STATUS_TONE[status] : 'text-ink')}>{formatMetric(m.actual, m.unit)}</td>
                  <td className={TD}>
                    {progress != null ? (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-sage"><div className={cn('h-full rounded-full', STATUS_BAR[status] || 'bg-pink')} style={{ width: `${Math.min(100, progress)}%` }} /></div>
                    ) : <span className="text-xs text-ink-faint">pending</span>}
                  </td>
                </tr>
              )
            })}
          </ReportTable>
        </ReportPage>
      )}

      {hasReview && (
        <ReportPage kicker={copy.review} title="What we did, what happened, what is next">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-10">
            {reviewKinds.filter(kind => logEntries(plan, kind.id, true).length).map(kind => (
              <ReportList
                key={kind.id}
                kicker={kind.label}
                items={logEntries(plan, kind.id, true)}
                renderItem={e => (
                  <span className="flex items-start gap-2">
                    {kind.id === 'action' ? <CheckCircle2 size={14} className="mt-1 shrink-0 text-emerald-600" /> : kind.id === 'recommendation' ? <ArrowRight size={14} className="mt-1 shrink-0 text-pink" /> : <Circle size={6} fill="currentColor" className="mt-2 shrink-0 text-sage-deep" />}
                    <span>{e.body}</span>
                  </span>
                )}
              />
            ))}
          </div>
        </ReportPage>
      )}

      {history.length > 1 && (
        <ReportPage kicker={copy.history} title={`Every ${noun} we have planned together`} intro="Choose one to read it in full.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {history.map(h => {
              const current = h.id === plan.id
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onPlanChange?.(h.id)}
                  className={cn('rounded-2xl border bg-white p-5 text-left transition-colors', current ? 'border-pink' : 'border-sage-line hover:border-ink')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className={cn('text-sm font-medium', current ? 'text-pink' : 'text-ink')}>{h.label}</p>
                    <ResultBadge result={h.result} />
                  </div>
                  {h.goal && <p className="mt-2 line-clamp-3 text-sm text-ink-soft">{h.goal}</p>}
                  {h.metric && (
                    <p className="mt-3 text-xs text-ink-faint">
                      {h.metric.label}: <span className={cn('font-medium', h.metric.status ? STATUS_TONE[h.metric.status] : 'text-ink')}>{h.metric.actual}</span>
                      {h.metric.target !== '—' && <span> / {h.metric.target}</span>}
                    </p>
                  )}
                </button>
              )
            })}
          </div>
        </ReportPage>
      )}

      <ReportEnd />
    </Report>
  )
}

function ItemCard({ item, kindConfig }) {
  const status = ITEM_STATUSES.find(s => s.id === item.status)
  const fields = kindConfig.fields.filter(f => f.client && f.key !== kindConfig.groupBy)
  const share = kindConfig.fields.find(f => f.type === 'percent')
  const shareValue = share ? Number(item.detail?.[share.key]) : NaN
  return (
    <div className={cn('flex flex-col rounded-2xl border border-sage-line bg-white p-5', item.status === 'ended' && 'opacity-60')}>
      <div className="flex items-start justify-between gap-2">
        {item.title ? <h4 className="font-medium leading-tight text-ink">{item.title}</h4> : <span />}
        {status && item.status !== 'planned' && <Badge className={cn(status.color, 'shrink-0')}>{status.label}</Badge>}
      </div>
      {item.description && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.description}</p>}
      {fields.length > 0 && (
        <dl className="mt-3 space-y-1">
          {fields.map(f => {
            const v = fieldDisplay(f, item.detail?.[f.key])
            if (!v || f.type === 'percent') return null
            return (
              <div key={f.key} className="flex gap-2 text-xs">
                <dt className="shrink-0 text-ink-faint">{f.label}</dt>
                <dd className="text-ink-soft">{v}</dd>
              </div>
            )
          })}
        </dl>
      )}
      <ItemMessages item={item} kindConfig={kindConfig} className="mt-3" />
      {share && !Number.isNaN(shareValue) && shareValue > 0 && (
        <div className="mt-auto pt-3">
          <div className="mb-1 flex justify-between text-xs text-ink-faint"><span>{share.label}</span><span>{shareValue}%</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-sage"><div className="h-full rounded-full bg-pink" style={{ width: `${Math.min(100, shareValue)}%` }} /></div>
        </div>
      )}
    </div>
  )
}

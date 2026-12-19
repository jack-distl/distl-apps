// The top of a plan, the part the team reads first: the goal and strategy
// in words, the hours as a number and a split, and the commercials as a
// strip of boxes. The fields behind them open underneath on demand, so the
// plan reads as a plan rather than a form.
import { useState } from 'react'
import { ChevronDown, Pencil } from 'lucide-react'
import { Hint } from '../../../components'
import { formatHours, formatCurrency } from '../../../lib/constants'
import { planPeriodLabel, planMonths } from '../../../lib/servicePlanner'
import { withGoal } from '../../../lib/planExamples'
import { cn } from '../../../lib/utils'
import { AutoText, CommercialsFields, Field, fieldDisplay, smallInputCls } from './PlanEditorParts'
import { HoursWorkings } from './PlanHours'
import { ProcessButton } from '../../processes/ProcessButton'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const Label = ({ children, hint }) => (
  <p className="mb-1 inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-ink-faint">{children}{hint && <Hint>{hint}</Hint>}</p>
)

/** One box in the commercials strip. */
function Fact({ label, value, muted }) {
  return (
    <div className="min-w-0 px-5 py-3">
      <p className="truncate text-xs text-ink-faint">{label}</p>
      <p className={cn('truncate text-sm font-medium', muted ? 'text-ink-faint' : 'text-ink')}>{value}</p>
    </div>
  )
}

export function PlanOverview({ service, plan, hours, clientRetainer, client, onChange, onSetting }) {
  // Which drawer is open under the strip: the hours workings or the settings.
  const [open, setOpen] = useState(null)
  const toggle = key => setOpen(o => o === key ? null : key)

  const retainer = plan.retainer ?? (clientRetainer || null)
  const months = planMonths(plan)
  const facts = [
    { label: 'Period', value: `${planPeriodLabel(plan)} · ${months} mo` },
    { label: 'Tier', value: plan.tier ? `Tier ${plan.tier}` : 'Not set', muted: !plan.tier },
    service.budget.retainer && { label: 'Retainer', value: retainer ? `${formatCurrency(retainer)}/mo` : 'Not set', muted: !retainer },
    service.budget.spend && { label: 'Media budget', value: plan.mediaSpend ? `${formatCurrency(plan.mediaSpend)}/mo` : 'Not set', muted: !plan.mediaSpend },
    ...service.settingsFields.map(f => {
      const v = fieldDisplay(f, plan.settings?.[f.key])
      return v ? { label: f.label, value: v } : null
    }),
  ].filter(Boolean)

  const split = hours?.split
  const specialistPct = hours?.availableHours ? (hours.specialistHours / hours.availableHours) * 100 : 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Goal and strategy, as words */}
        <div className="rounded-2xl border border-sage-line bg-white p-6 lg:col-span-2">
          <Label hint={service.goalHint}>Goal</Label>
          <AutoText
            value={plan.goal}
            onChange={g => onChange(p => withGoal(p, g))}
            placeholder={service.goalPlaceholder}
            ariaLabel="Goal"
            className="text-xl font-light leading-snug"
          />
          {!plan.goal && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {service.goalExamples.map(g => (
                <button key={g} type="button" onClick={() => onChange(p => withGoal(p, g))} className="rounded-full border border-sage-line px-2.5 py-1 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink">{g}</button>
              ))}
            </div>
          )}
          <div className="mt-5 border-t border-sage-line pt-4">
            <Label hint="A few sentences the client reads under the goal. Strategy, not tasks.">{service.strategyLabel}</Label>
            <AutoText
              value={plan.strategy}
              onChange={strategy => onChange({ strategy })}
              placeholder={service.strategyPlaceholder}
              ariaLabel={service.strategyLabel}
              className="text-sm leading-relaxed text-ink-soft"
            />
          </div>
        </div>

        {/* Hours: the number and how it splits */}
        <div className="flex flex-col rounded-2xl border border-sage-line bg-white p-6">
          <Label hint="The retainer turned into hours at the hourly rate, less the ad hoc and account management buffers. An estimated plan, not a cap.">Hours</Label>
          {hours?.retainerAmount ? (
            <>
              <p className="flex items-baseline gap-2">
                <span className="text-4xl font-light tabular-nums text-ink">{formatHours(hours.availablePerMonth)}</span>
                <span className="text-sm text-ink-soft">a month</span>
              </p>
              <p className="mt-1 text-sm tabular-nums text-ink-faint">{formatHours(hours.availableHours)} over {hours.months} month{hours.months === 1 ? '' : 's'}</p>
              <div className="mt-5">
                <div className="flex h-2.5 overflow-hidden rounded-full bg-sage">
                  {specialistPct > 0 && <div className="h-full border-r-2 border-white bg-pink" style={{ width: `${specialistPct}%` }} />}
                  <div className="h-full flex-1 bg-ink" />
                </div>
                <div className="mt-2 flex justify-between text-xs tabular-nums">
                  {split.specialist > 0
                    ? <span className="inline-flex items-center gap-1.5 text-ink-soft"><span className="h-2 w-2 rounded-full bg-pink" />{split.specialistLabel} {formatHours(hours.specialistHours)}</span>
                    : <span className="text-ink-faint">All account manager</span>}
                  <span className="inline-flex items-center gap-1.5 text-ink-soft"><span className="h-2 w-2 rounded-full bg-ink" />AM {formatHours(hours.amHours)}</span>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-amber-700">No retainer for this service yet. Set one under Edit below, or on the client under Edit client.</p>
          )}
          <button type="button" onClick={() => toggle('hours')} aria-expanded={open === 'hours'} className="mt-auto inline-flex items-center gap-1 self-start pt-5 text-xs font-medium text-pink hover:text-pink-dark">
            {open === 'hours' ? 'Hide workings' : 'Show workings'} <ChevronDown size={13} className={cn('transition-transform', open === 'hours' && 'rotate-180')} />
          </button>
        </div>
      </div>

      {/* Commercials and settings, left to right */}
      <div className="rounded-2xl border border-sage-line bg-white">
        <div className="flex items-stretch">
          <div className="grid min-w-0 flex-1 grid-cols-2 divide-sage-line sm:grid-cols-3 lg:flex lg:divide-x">
            {facts.map(f => <Fact key={f.label} {...f} />)}
          </div>
          <div className="flex shrink-0 items-center gap-2 border-l border-sage-line px-4">
            <span className="hidden text-xs text-ink-faint xl:inline">Internal only</span>
            <button type="button" onClick={() => toggle('settings')} aria-expanded={open === 'settings'} className={cn('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors', open === 'settings' ? 'bg-ink text-white' : 'text-pink hover:bg-pink-50')}>
              <Pencil size={12} /> {open === 'settings' ? 'Done' : 'Edit'}
            </button>
          </div>
        </div>

        {open === 'settings' && (
          <div className="space-y-5 border-t border-sage-line px-5 py-5">
            <div className="flex flex-wrap items-end gap-4">
              <Field label="Start">
                <div className="flex gap-2">
                  <select value={plan.startMonth} onChange={e => onChange({ startMonth: Number(e.target.value) })} className={smallInputCls}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
                  <input type="number" value={plan.startYear} onChange={e => onChange({ startYear: Number(e.target.value) })} className={cn(smallInputCls, 'w-20')} />
                </div>
              </Field>
              <Field label="End">
                <div className="flex gap-2">
                  <select value={plan.endMonth} onChange={e => onChange({ endMonth: Number(e.target.value) })} className={smallInputCls}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
                  <input type="number" value={plan.endYear} onChange={e => onChange({ endYear: Number(e.target.value) })} className={cn(smallInputCls, 'w-20')} />
                </div>
              </Field>
              <span className="pb-2 text-xs text-ink-faint">{months} month{months === 1 ? '' : 's'}</span>
            </div>
            <CommercialsFields key={plan.id} service={service} plan={plan} clientRetainer={clientRetainer} onChange={onChange} />
          </div>
        )}

        {open === 'hours' && (
          <div className="border-t border-sage-line px-5 py-5">
            <HoursWorkings calc={hours} onSetting={onSetting} />
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-sage-line pt-4 text-xs text-ink-faint">
              <span>The buffers are baselines to push and pull per client. How they work, and the 3-month hours check:</span>
              <ProcessButton service={service.id} client={client} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

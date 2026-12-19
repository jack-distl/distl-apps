// The top of a plan, the part the team reads first: the goal and strategy
// in words, the hours as a number and a split, and the period and
// commercials as a strip of boxes. Everything on show edits where it is.
import { useState } from 'react'
import { ChevronDown, ExternalLink } from 'lucide-react'
import { Hint } from '../../../components'
import { InlineArea, InlineNumber, InlineSelect, InlineField } from '../../../components/Inline'
import { formatHours, formatCurrency } from '../../../lib/constants'
import { planMonths } from '../../../lib/servicePlanner'
import { withGoal } from '../../../lib/planExamples'
import { cn } from '../../../lib/utils'
import { HoursWorkings } from './PlanHours'
import { ProcessButton } from '../../processes/ProcessButton'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const Label = ({ children, hint }) => (
  <p className="mb-1 inline-flex items-center gap-1 text-xs text-ink-faint">{children}{hint && <Hint>{hint}</Hint>}</p>
)

/** Month and year as one pick, two years either side of the plan's year. */
function monthOptions(year) {
  const out = []
  for (let y = year - 2; y <= year + 2; y++) for (let m = 1; m <= 12; m++) out.push({ id: `${y}-${m}`, label: `${MONTHS[m - 1]} ${y}` })
  return out
}

/** One box in the strip. */
function Fact({ label, hint, children }) {
  return (
    <div className="min-w-0 px-5 py-3">
      <p className="inline-flex items-center gap-1 truncate text-xs text-ink-faint">{label}{hint && <Hint>{hint}</Hint>}</p>
      <div className="text-sm font-medium text-ink">{children}</div>
    </div>
  )
}

export function PlanOverview({ service, plan, hours, clientRetainer, client, onChange }) {
  const [workings, setWorkings] = useState(false)
  const months = planMonths(plan)
  const options = monthOptions(plan.startYear)
  const setStart = v => { if (!v) return; const [y, m] = v.split('-').map(Number); onChange({ startYear: y, startMonth: m }) }
  const setEnd = v => { if (!v) return; const [y, m] = v.split('-').map(Number); onChange({ endYear: y, endMonth: m }) }
  const setSetting = (key, v) => onChange(p => ({ settings: { ...(p.settings || {}), [key]: v } }))
  const tiers = service.tiers.map(t => ({ id: String(t.tier), label: `Tier ${t.tier}` }))
  const split = hours?.split
  const specialistPct = hours?.availableHours ? (hours.specialistHours / hours.availableHours) * 100 : 0
  const retainerOverridden = plan.retainer != null && clientRetainer > 0 && plan.retainer !== clientRetainer

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Goal and strategy, as words */}
        <div className="rounded-3xl border border-sage-line bg-white p-6 md:p-8 lg:col-span-2">
          <Label hint={service.goalHint}>The goal for this {service.periodNoun}</Label>
          <InlineArea value={plan.goal} onChange={g => onChange(p => withGoal(p, g))} placeholder={service.goalPlaceholder} ariaLabel="Goal" className="text-2xl font-light leading-snug" />
          {!plan.goal && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {service.goalExamples.map(g => (
                <button key={g} type="button" onClick={() => onChange(p => withGoal(p, g))} className="rounded-full border border-sage-line px-2.5 py-1 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink">{g}</button>
              ))}
            </div>
          )}
          <div className="mt-6 border-t border-sage-line pt-5">
            <Label hint="A few sentences the client reads under the goal. Strategy, not tasks.">How we are going about it</Label>
            <InlineArea value={plan.strategy} onChange={strategy => onChange({ strategy })} placeholder={service.strategyPlaceholder} ariaLabel={service.strategyLabel} className="text-base leading-relaxed text-ink-soft" />
          </div>
        </div>

        {/* Hours: the number and how it splits */}
        <div className="flex flex-col rounded-3xl border border-sage-line bg-white p-6 md:p-8">
          <Label hint="The retainer turned into hours at $180 an hour, split between the specialist and the AM. An estimated plan, not a cap.">Hours</Label>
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
                    ? <span className="inline-flex items-center gap-1.5 text-ink-soft"><span className="h-2 w-2 rounded-full bg-pink" />{split.specialistLabel} {formatHours(hours.specialistPerMonth)}/mo</span>
                    : <span className="text-ink-faint">All account manager</span>}
                  <span className="inline-flex items-center gap-1.5 text-ink-soft"><span className="h-2 w-2 rounded-full bg-ink" />AM {formatHours(hours.amPerMonth)}/mo</span>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-amber-700">No retainer for this service yet. Put one in the Retainer box below, or on the client under Edit client.</p>
          )}
          <button type="button" onClick={() => setWorkings(w => !w)} aria-expanded={workings} className="mt-auto inline-flex items-center gap-1 self-start pt-5 text-xs font-medium text-pink hover:text-pink-dark">
            {workings ? 'Hide workings' : 'Show workings'} <ChevronDown size={13} className={cn('transition-transform', workings && 'rotate-180')} />
          </button>
        </div>
      </div>

      {workings && (
        <div className="rounded-3xl border border-sage-line bg-white p-6">
          <HoursWorkings calc={hours} />
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-faint">
            <span>How the hours and the WorkflowMax check work:</span>
            <ProcessButton service={service.id} client={client} />
            <a href={service.doc} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ink">What each tier includes, in Monday <ExternalLink size={11} /></a>
          </div>
        </div>
      )}

      {/* The period and commercials, left to right, each editable where it is */}
      <div className="rounded-3xl border border-sage-line bg-white">
        <div className="grid grid-cols-2 divide-sage-line sm:grid-cols-3 lg:flex lg:flex-wrap lg:divide-x">
          <Fact label={`Period · ${months} month${months === 1 ? '' : 's'}`}>
            <span className="inline-flex items-baseline gap-1">
              <InlineSelect value={`${plan.startYear}-${plan.startMonth}`} options={options} onChange={setStart} ariaLabel="Start" />
              <span className="text-ink-faint">–</span>
              <InlineSelect value={`${plan.endYear}-${plan.endMonth}`} options={monthOptions(plan.endYear)} onChange={setEnd} ariaLabel="End" />
            </span>
          </Fact>
          <Fact label="Tier">
            <InlineSelect value={plan.tier ? String(plan.tier) : null} options={tiers} onChange={v => onChange({ tier: v ? Number(v) : null })} ariaLabel="Tier" />
          </Fact>
          {service.budget.retainer && (
            <Fact label="Retainer" hint="Internal only. Defaults to the client's retainer for this service.">
              <InlineNumber value={plan.retainer ?? (clientRetainer || null)} onChange={v => onChange({ retainer: v })} prefix="$" suffix="/mo" ariaLabel="Retainer a month" />
              {retainerOverridden && <button type="button" onClick={() => onChange({ retainer: null })} className="ml-1 text-xs font-normal text-ink-faint hover:text-ink">reset to {formatCurrency(clientRetainer)}</button>}
            </Fact>
          )}
          {service.budget.spend && (
            <Fact label={service.budget.spendLabel || 'Media budget'} hint={service.budget.spendHint}>
              <InlineNumber value={plan.mediaSpend} onChange={v => onChange({ mediaSpend: v })} prefix="$" suffix="/mo" ariaLabel="Media budget a month" />
            </Fact>
          )}
          {service.settingsFields.map(f => (
            <Fact key={f.key} label={f.label} hint={f.hint}>
              <InlineField field={f} value={plan.settings?.[f.key]} onChange={v => setSetting(f.key, v)} />
            </Fact>
          ))}
        </div>
      </div>
    </div>
  )
}

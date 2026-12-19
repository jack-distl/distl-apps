// The plan's hours: the retainer to hours maths the SEO plan uses, showing
// what the retainer buys and how it splits between AM and the specialist.
// Internal only.
import { Hint, Stat, StatRow } from '../../../components'
import { HOURLY_RATE, formatHours, formatCurrency } from '../../../lib/constants'
import { cn } from '../../../lib/utils'

const pctInputCls = 'w-14 h-7 px-1.5 text-sm text-center tabular-nums rounded-lg border border-sage-line bg-white text-ink focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'

/**
 * One line ("32h a month · 96h this period · Specialist 70h · AM 26h"), with
 * the workings on demand: the retainer, the two buffers and the split.
 */
export function HoursPanel({ calc, onSetting }) {
  if (!calc) return null
  const { split } = calc
  const amShare = Math.round(split.am * 100)
  const specialistShare = Math.round(split.specialist * 100)
  return (
    <details className="rounded-2xl border border-sage-line bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-6 gap-y-1 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-baseline gap-2">
          <span className="text-2xl font-light tabular-nums text-ink">{formatHours(calc.availablePerMonth)}</span>
          <span className="text-sm text-ink-soft">a month</span>
        </span>
        <span className="text-sm tabular-nums text-ink-soft">
          {formatHours(calc.availableHours)} this period
          {split.specialist > 0 && ` · ${split.specialistLabel} ${formatHours(calc.specialistHours)}`} · AM {formatHours(calc.amHours)}
        </span>
        <span className="text-sm tabular-nums text-ink-faint">
          {calc.retainerAmount ? `${formatCurrency(calc.retainerAmount)}/mo × ${calc.months} mo` : 'No retainer set'}
        </span>
        <span className="ml-auto text-xs font-medium text-pink">Show workings</span>
      </summary>
      <div className="border-t border-sage-line px-5 py-5">
        {!calc.retainerAmount && (
          <p className="mb-4 text-sm text-amber-700">No retainer for this service yet. Set one in Commercials and settings, or on the client under Edit client.</p>
        )}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:divide-x md:divide-sage-line md:[&>*]:px-6 md:[&>*:first-child]:pl-0 md:[&>*:last-child]:pr-0">
          <div>
            <h3 className="text-sm font-medium text-ink mb-3">Retainer</h3>
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-ink-soft">{formatCurrency(calc.retainerAmount)}/mo × {calc.months} mo</span>
                <span className="font-medium text-ink">{formatCurrency(calc.gross)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-soft">÷ ${HOURLY_RATE}/hr</span>
                <span className="font-medium text-ink">{formatHours(calc.baseHours)}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-ink mb-3">Buffers</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-soft inline-flex items-center gap-1">Ad hoc <Hint>Hours held back for unplanned requests during the period. 10% is a baseline: push it up when the client keeps going over with extra requests.</Hint></span>
                <div className="flex items-center gap-2">
                  <input type="number" min={0} max={100} value={calc.adHocPercent} onChange={e => onSetting('adHocPercent', Number(e.target.value) || 0)} className={pctInputCls} aria-label="Ad hoc percent" />
                  <span className="text-xs text-ink-faint">%</span>
                  <span className="w-16 text-right text-ink-faint tabular-nums">−{formatHours(calc.bufferHours)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-soft inline-flex items-center gap-1">Account management <Hint>Hours reserved for account management, taken from the AM's time. 5% is a baseline: push it up when the account takes more AM time that isn't tied to tasks.</Hint></span>
                <div className="flex items-center gap-2">
                  <input type="number" min={0} max={100} value={calc.accountManagementPercent} onChange={e => onSetting('accountManagementPercent', Number(e.target.value) || 0)} className={pctInputCls} aria-label="Account management percent" />
                  <span className="text-xs text-ink-faint">%</span>
                  <span className="w-16 text-right text-ink-faint tabular-nums">−{formatHours(calc.accountManagementHours)}</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-ink mb-3">Available</h3>
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between"><span className="text-ink-soft">Base hours</span><span>{formatHours(calc.baseHours)}</span></div>
              <div className="flex justify-between text-ink-faint"><span>Ad hoc</span><span>−{formatHours(calc.bufferHours)}</span></div>
              <div className="flex justify-between text-ink-faint"><span>Account management</span><span>−{formatHours(calc.accountManagementHours)}</span></div>
              <div className="flex justify-between border-t border-sage-line pt-1.5">
                <span className="font-medium text-ink">For the work</span>
                <span className="font-medium text-ink">{formatHours(calc.availableHours)}</span>
              </div>
            </div>
          </div>
        </div>

        <section className="mt-6">
          <h3 className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink">
            AM / {split.specialistLabel.toLowerCase()} split
            <Hint>How the hours divide between account management and delivery, as on the DM Client Health Check in Monday: {amShare}% AM, {specialistShare}% {split.specialistLabel.toLowerCase()}. AM is shown after the account management reservation.</Hint>
          </h3>
          <StatRow columns={3}>
            <Stat size="sm" label={`${split.specialistLabel} hours`} value={formatHours(calc.specialistHours)} sub={`${formatHours(calc.specialistPerMonth)} a month (${specialistShare}%)`} />
            <Stat size="sm" label="AM hours" value={formatHours(calc.amHours)} sub={`${formatHours(calc.amPerMonth)} a month (${amShare}%)`} />
            <Stat size="sm" label="For the work" value={formatHours(calc.availableHours)} sub={`${formatHours(calc.availablePerMonth)} a month`} />
          </StatRow>
        </section>
      </div>
    </details>
  )
}

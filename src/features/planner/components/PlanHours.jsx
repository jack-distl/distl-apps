// The plan's hours: the retainer turned into hours at $180, and how they
// split between AM and the specialist. No ad hoc or account management
// buffers on these plans (only the SEO plan plans tasks against its hours).
// Internal only.
import { HOURLY_RATE, formatHours, formatCurrency } from '../../../lib/constants'

/** The workings behind the hours, as three side-by-side boxes. */
export function HoursWorkings({ calc }) {
  if (!calc) return null
  const { split } = calc
  const amShare = Math.round(split.am * 100)
  const specialistShare = Math.round(split.specialist * 100)
  const box = 'rounded-2xl bg-sage-light px-5 py-4'
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <div className={box}>
        <p className="text-xs text-ink-faint">Retainer</p>
        <p className="mt-1 text-lg font-light tabular-nums text-ink">{calc.retainerAmount ? `${formatCurrency(calc.retainerAmount)}/mo × ${calc.months} mo` : 'Not set'}</p>
        <p className="text-sm tabular-nums text-ink-soft">{formatCurrency(calc.gross)} this period</p>
      </div>
      <div className={box}>
        <p className="text-xs text-ink-faint">At ${HOURLY_RATE} an hour</p>
        <p className="mt-1 text-lg font-light tabular-nums text-ink">{formatHours(calc.availableHours)}</p>
        <p className="text-sm tabular-nums text-ink-soft">{formatHours(calc.availablePerMonth)} a month, an estimate not a cap</p>
      </div>
      <div className={box}>
        <p className="text-xs text-ink-faint">The split</p>
        <p className="mt-1 text-lg font-light tabular-nums text-ink">
          {split.specialist > 0 ? `${split.specialistLabel} ${specialistShare}% · AM ${amShare}%` : 'All AM'}
        </p>
        <p className="text-sm tabular-nums text-ink-soft">
          {split.specialist > 0 ? `${formatHours(calc.specialistPerMonth)} and ${formatHours(calc.amPerMonth)} a month` : `${formatHours(calc.amPerMonth)} a month`}
        </p>
      </div>
    </div>
  )
}

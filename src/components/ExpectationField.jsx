import { Hint } from './Hint'
import { InlineArea } from './Inline'
import { AIMS } from '@/lib/expectations'
import { cn } from '@/lib/utils'

/**
 * What we expect from a period: the aim (grow, hold steady, or doing the
 * work) as three pills, and a sentence or two the client reads first on
 * Results. Edited where it is, like everything else on the plans.
 */
export function ExpectationField({ aim, expectation, onChange, placeholder, className }) {
  return (
    <div className={cn('space-y-2', className)}>
      <p className="inline-flex items-center gap-1 text-xs text-ink-faint">
        What we expect
        <Hint>Results leads with this, not with whether the numbers went up. Say what we expect and hope for, even if it's holding steady or simply doing the work.</Hint>
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Aim">
        {AIMS.map(a => (
          <button
            key={a.id}
            type="button"
            title={a.hint}
            aria-pressed={aim === a.id}
            onClick={() => onChange({ aim: aim === a.id ? null : a.id })}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              aim === a.id ? 'border-pink-100 bg-pink-100 text-ink' : 'border-sage-line text-ink-soft hover:border-ink hover:text-ink'
            )}
          >
            {a.label}
          </button>
        ))}
      </div>
      <InlineArea
        value={expectation}
        onChange={v => onChange({ expectation: v })}
        placeholder={placeholder || 'e.g. Hold at about 80 enquiries a quarter for around $145 each.'}
        ariaLabel="What we expect"
        className="text-base leading-relaxed text-ink"
      />
    </div>
  )
}

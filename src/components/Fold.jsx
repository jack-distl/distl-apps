import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Tag } from './Tag'
import { Hint } from './Hint'
import { cn } from '@/lib/utils'

/**
 * A panel that shows the high-level view first and the detail on a click.
 * The house rule for the app: every page opens with its panels closed, so
 * the first look is the overview, never a wall of fields. `peek` is the
 * overview that always shows (a few numbers, a bar, a line of names);
 * `children` is the detail behind "Show". Open or closed is never
 * remembered: each visit starts closed.
 *
 * Looks like the client view's report panels (a soft tag, a light heading on
 * a white panel), so the internal and client views read alike.
 */
export function Fold({ kicker, title, hint, summary, peek, action, openLabel = 'Show detail', closeLabel = 'Hide detail', defaultOpen = false, className, children }) {
  const [open, setOpen] = useState(defaultOpen)
  const hasDetail = children !== undefined && children !== null && children !== false
  return (
    <section className={cn('rounded-3xl border border-sage-line bg-white p-5 sm:p-6 md:p-8', className)}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          {kicker && <div className="mb-3"><Tag tone="soft" size="xs">{kicker}</Tag></div>}
          <h2 className="inline-flex items-center gap-1.5 text-2xl font-light tracking-tight text-ink">
            {hasDetail
              ? <button type="button" onClick={() => setOpen(o => !o)} className="text-left hover:text-ink-soft">{title}</button>
              : title}
            {hint && <Hint>{hint}</Hint>}
          </h2>
          {summary && <p className="mt-1 text-sm text-ink-faint">{summary}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-1">
          {action}
          {hasDetail && (
            <button
              type="button"
              onClick={() => setOpen(o => !o)}
              aria-expanded={open}
              className={cn('inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors', open ? 'border-ink bg-ink text-white' : 'border-sage-line text-ink-soft hover:border-ink hover:text-ink')}
            >
              {open ? closeLabel : openLabel}
              <ChevronDown size={13} className={cn('transition-transform', open && 'rotate-180')} />
            </button>
          )}
        </div>
      </div>
      {peek && <div className="mt-6">{peek}</div>}
      {open && hasDetail && <div className={cn('mt-6', peek && 'border-t border-sage-line pt-6')}>{children}</div>}
    </section>
  )
}

import { Flag } from 'lucide-react'
import { cn } from '@/lib/utils'
import { STATUS_META, STATUSES, LEVEL_META, LEVELS, statusLabel } from '@/lib/blueprint'

/** The status colour as a dot. */
export function StatusDot({ status, className }) {
  const meta = STATUS_META[status] || STATUS_META.grey
  return <span className={cn('inline-block rounded-full shrink-0 w-2.5 h-2.5', meta.dot, className)} title={meta.legend} />
}

/** Status as a small chip: On track, Ready for a lift or Later, the same word everywhere. */
export function StatusChip({ status, className }) {
  const meta = STATUS_META[status] || STATUS_META.grey
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap', meta.chip, className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', meta.dot)} />
      {statusLabel(status)}
    </span>
  )
}

/** Three buttons, one per status. */
export function StatusPicker({ value, onChange, disabled }) {
  return (
    <div className="inline-flex rounded-full border border-sage-line bg-white p-1">
      {STATUSES.map(s => {
        const meta = STATUS_META[s]
        const on = value === s
        return (
          <button
            key={s}
            type="button"
            disabled={disabled}
            onClick={() => onChange?.(s)}
            title={meta.help}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
              on ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink',
              disabled && 'cursor-default'
            )}
          >
            <span className={cn('w-2 h-2 rounded-full', meta.dot, on && 'ring-2 ring-white/40')} />
            {statusLabel(s)}
          </button>
        )
      })}
    </div>
  )
}

/** Low / Medium / High: the internal impact. */
export function LevelPicker({ value, onChange, disabled }) {
  return (
    <div className="inline-flex rounded-full border border-sage-line bg-white p-1">
      {LEVELS.map(l => (
        <button
          key={l}
          type="button"
          disabled={disabled}
          onClick={() => onChange?.(l)}
          className={cn('rounded-full px-2.5 py-1 text-xs font-medium transition-colors', value === l ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink', disabled && 'cursor-default')}
        >
          {LEVEL_META[l].label}
        </button>
      ))}
    </div>
  )
}

/**
 * The "Next move" flag, styled like the Sitemap's Priority flag. Read
 * only, it shows only when set (the board's cards); editable, it toggles
 * (the item sheet).
 */
export function NextMoveFlag({ on, onToggle, readOnly = false, className, size = 11, label = 'Next move' }) {
  const Comp = readOnly ? 'span' : 'button'
  return (
    <Comp
      type={readOnly ? undefined : 'button'}
      onClick={readOnly ? undefined : (e) => { e.stopPropagation(); onToggle?.() }}
      title={on ? 'Flagged as a next move. Click to clear.' : 'Flag as one of the next moves'}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap',
        on ? 'border-pink bg-pink text-white' : 'border-sage-line text-ink-faint',
        !readOnly && !on && 'hover:border-pink hover:text-pink',
        readOnly && !on && 'hidden',
        className
      )}
    >
      <Flag size={size} fill={on ? 'currentColor' : 'none'} /> {label}
    </Comp>
  )
}

/** Plain-text with URLs turned into links; used for the client-facing fields. */
export function Linkified({ text, className }) {
  if (!text) return null
  const parts = String(text).split(/(\bhttps?:\/\/[^\s]+)/g)
  return (
    <p className={cn('whitespace-pre-wrap leading-relaxed', className)}>
      {parts.map((part, i) => /^https?:\/\//.test(part)
        ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-pink underline break-all">{part.replace(/^https?:\/\//, '')}</a>
        : <span key={i}>{part}</span>)}
    </p>
  )
}

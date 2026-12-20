// Fields that read as text and edit in place: no box until you hover or
// click. The rule for the app's internal screens is that whatever is shown
// can be changed right where it is, not in an edit window off to the side.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export const INLINE = 'rounded-lg border border-transparent bg-transparent transition-colors placeholder:text-ink-faint hover:border-sage-line hover:bg-white focus:border-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink/30'

/** One line of text. */
export function InlineText({ value, onChange, placeholder, className, ariaLabel, list }) {
  return (
    <input
      type="text"
      value={value ?? ''}
      placeholder={placeholder}
      aria-label={ariaLabel || placeholder}
      list={list}
      onChange={e => onChange(e.target.value)}
      className={cn(INLINE, '-mx-1.5 w-[calc(100%+0.75rem)] min-w-0 px-1.5 py-0.5', className)}
    />
  )
}

/** Text over several lines that grows as it is typed. */
export function InlineArea({ value, onChange, placeholder, className, ariaLabel }) {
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
      value={value ?? ''}
      placeholder={placeholder}
      aria-label={ariaLabel || placeholder}
      onChange={e => onChange(e.target.value)}
      className={cn(INLINE, '-mx-2 block w-[calc(100%+1rem)] resize-none overflow-hidden px-2 py-1', className)}
    />
  )
}

/**
 * A number sized to what it holds, with an optional $ or % beside it. Reads
 * formatted (11,000) and edits plain; empty shows a dash without the $ or %.
 */
export function InlineNumber({ value, onChange, placeholder = '—', prefix, suffix, className, ariaLabel, readOnly }) {
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')
  const empty = value === null || value === undefined || value === ''
  const formatted = empty ? '' : Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })
  const shown = focused ? draft : formatted
  const text = shown || placeholder
  const affixes = !empty || focused
  if (readOnly) {
    return <span className={cn('tabular-nums', className)}>{empty ? placeholder : <>{prefix}{formatted}{suffix}</>}</span>
  }
  return (
    <span className={cn('inline-flex items-baseline tabular-nums', className)}>
      {prefix && affixes && <span>{prefix}</span>}
      {/* An invisible copy of the text sizes the box, so it hugs the number in any font */}
      <span className="inline-grid">
      <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-pre border border-transparent px-0.5">{text}</span>
      <input
        type="text"
        inputMode="decimal"
        size={1}
        value={shown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onFocus={() => { setDraft(empty ? '' : String(value)); setFocused(true) }}
        onBlur={() => setFocused(false)}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
        onChange={e => {
          const raw = e.target.value.replace(/[^0-9.]/g, '')
          setDraft(raw)
          if (raw === '') onChange(null)
          else if (!Number.isNaN(Number(raw)) && !raw.endsWith('.')) onChange(Number(raw))
        }}
        className={cn(INLINE, 'col-start-1 row-start-1 w-full min-w-0 px-0.5 py-0')}
      />
      </span>
      {suffix && affixes && <span className="ml-0.5 text-ink-faint">{suffix}</span>}
    </span>
  )
}

const CUSTOM = '__custom__'

/**
 * A pick from a list that looks like its label. `options` are { id, label }.
 * With `custom`, the list ends in Custom, which turns the pick into a box to
 * type your own; a value that isn't on the list is kept and shown as itself.
 */
export function InlineSelect({ value, options, onChange, placeholder = 'Not set', className, ariaLabel, custom, customPlaceholder = 'Type your own' }) {
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const own = custom && value != null && value !== '' && !options.some(o => o.id === value)
  if (typing) {
    const done = () => {
      setTyping(false)
      const text = draft.trim()
      if (text) onChange(options.find(o => o.label.toLowerCase() === text.toLowerCase())?.id ?? text)
    }
    return (
      <input
        type="text"
        autoFocus
        value={draft}
        placeholder={customPlaceholder}
        aria-label={ariaLabel ? `${ariaLabel}, your own` : customPlaceholder}
        onChange={e => setDraft(e.target.value)}
        onBlur={done}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') { setDraft(''); setTyping(false) }
        }}
        className={cn(INLINE, '-mx-1.5 w-[calc(100%+0.75rem)] min-w-0 border-ink bg-white px-1.5 py-0.5', className)}
      />
    )
  }
  return (
    <select
      value={value ?? ''}
      aria-label={ariaLabel}
      onChange={e => {
        const v = e.target.value
        if (v === CUSTOM) { setDraft(own ? value : ''); setTyping(true); return }
        onChange(v === '' ? null : v)
      }}
      className={cn(INLINE, '-mx-1.5 cursor-pointer appearance-none px-1.5 py-0.5', !value && 'text-ink-faint', className)}
    >
      <option value="">{placeholder}</option>
      {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      {own && <option value={value}>{value}</option>}
      {custom && <option value={CUSTOM}>{own ? 'Change your own…' : 'Custom…'}</option>}
    </select>
  )
}

/** One config-driven field (text, number, percent, currency, select, toggle), inline. A select takes your own value too unless the field says `custom: false`. */
export function InlineField({ field, value, onChange, className }) {
  switch (field.type) {
    case 'select':
      return <InlineSelect value={value} options={field.options || []} onChange={onChange} custom={field.custom !== false} ariaLabel={field.label} className={className} />
    case 'toggle':
      return (
        <label className={cn('inline-flex cursor-pointer items-center gap-1.5', className)}>
          <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} className="accent-pink" />
          {value ? (field.toggleLabel || 'Yes') : 'No'}
        </label>
      )
    case 'number':
      return <InlineNumber value={value} onChange={onChange} ariaLabel={field.label} className={className} />
    case 'percent':
      return <InlineNumber value={value} onChange={onChange} suffix="%" ariaLabel={field.label} className={className} />
    case 'currency':
      return <InlineNumber value={value} onChange={onChange} prefix="$" ariaLabel={field.label} className={className} />
    default:
      return <InlineText value={value} onChange={onChange} placeholder={field.placeholder || 'Not set'} ariaLabel={field.label} className={className} />
  }
}

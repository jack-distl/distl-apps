import { Check, ChevronDown, X } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { SERVICES, SERVICE_IDS, elementServices, serviceLabel, serviceValue } from '@/lib/blueprint'

/**
 * Pick one or more services (the pink line under a card). `value` is the
 * stored form ('seo,ai_seo'); `onChange` gets the new stored form, or null.
 * The list comes from Settings; hidden services a row already has
 * stay ticked so nothing is dropped by accident.
 */
export function ServicePicker({ value, onChange, disabled = false, className }) {
  const selected = elementServices({ service: value })
  const offered = [...SERVICE_IDS, ...selected.filter(k => !SERVICE_IDS.includes(k))]
  const departments = [...new Set(offered.map(k => SERVICES[k]?.department || 'Other'))]
  const toggle = key => onChange?.(serviceValue(selected.includes(key) ? selected.filter(k => k !== key) : [...selected, key]))

  if (disabled) {
    return selected.length
      ? <span className={cn('text-sm text-pink', className)}>{selected.map(serviceLabel).join(' · ')}</span>
      : <span className={cn('text-sm text-ink-faint', className)}>No service</span>
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {selected.map(k => (
        <span key={k} className="inline-flex items-center gap-1 rounded-full border border-pink/40 bg-pink-50/60 py-0.5 pl-2.5 pr-1 text-xs font-medium text-pink">
          {serviceLabel(k)}
          <button type="button" onClick={() => toggle(k)} className="inline-flex h-4 w-4 items-center justify-center rounded-full text-pink/70 hover:bg-pink/10 hover:text-pink" aria-label={`Remove ${serviceLabel(k)}`}><X size={10} /></button>
        </span>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-7 items-center gap-1 rounded-full border border-sage-line bg-white px-2.5 text-xs text-ink-soft outline-none transition-colors hover:border-ink hover:text-ink focus-visible:ring-2 focus-visible:ring-pink/40">
          {selected.length ? 'Services' : 'Add a service'} <ChevronDown size={12} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-80 w-56 overflow-y-auto">
          {departments.map((dep, i) => (
            <div key={dep}>
              {i > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className="text-xs text-ink-faint font-normal">{dep}</DropdownMenuLabel>
              {offered.filter(k => (SERVICES[k]?.department || 'Other') === dep).map(k => (
                <DropdownMenuItem key={k} onSelect={e => { e.preventDefault(); toggle(k) }} className="flex items-center gap-2 text-sm">
                  <span className={cn('inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border', selected.includes(k) ? 'border-ink bg-ink text-white' : 'border-sage-line')}>
                    {selected.includes(k) && <Check size={11} />}
                  </span>
                  {serviceLabel(k)}
                  {SERVICES[k]?.hidden && <span className="ml-auto text-[10px] text-ink-faint">hidden</span>}
                </DropdownMenuItem>
              ))}
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

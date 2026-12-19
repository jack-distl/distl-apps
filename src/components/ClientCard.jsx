import { Pencil } from 'lucide-react'
import { Badge } from './Badge'
import { Card, CardContent } from './ui/card'
import { clientStage, STAGE_META } from '../lib/blueprint'

/** A client on the Clients page: name, the services running for them, a way to edit. */
export function ClientCard({ client, services = [], onSelect, onEdit, footer = null }) {
  const stage = clientStage(client)
  return (
    <Card className="cursor-pointer transition-colors hover:border-ink" onClick={() => onSelect?.(client)}>
      <CardContent className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-medium leading-snug text-ink">{client.name}</h3>
            <span className="text-sm text-ink-soft">{client.abbreviation}</span>
          </div>
          <div className="flex items-center gap-2">
            {stage !== 'active' && <Badge variant={STAGE_META[stage].badge}>{STAGE_META[stage].label}</Badge>}
            {onEdit && (
              <button
                onClick={e => { e.stopPropagation(); onEdit(client) }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-sage hover:text-ink"
                title="Edit client"
                aria-label={`Edit ${client.name}`}
              >
                <Pencil size={14} />
              </button>
            )}
          </div>
        </div>
        {services.length > 0 ? (
          <p className="text-sm leading-relaxed text-ink-soft">{services.join(' · ')}</p>
        ) : (
          <p className="text-sm text-ink-faint">{stage === 'prospect' ? 'Nothing recommended yet' : 'Nothing on the go yet'}</p>
        )}
        {footer && <div className="mt-3 border-t border-sage-line pt-3" onClick={e => e.stopPropagation()}>{footer}</div>}
      </CardContent>
    </Card>
  )
}

import { Plus, Camera, Flag, CheckCircle2, Circle, MessageSquare, Sparkles, ArrowDownUp, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buildJourney, shortDate } from '@/lib/blueprint'

const ICONS = {
  created: Sparkles,
  added: Plus,
  removed: Minus,
  moved: ArrowDownUp,
  status: CheckCircle2,
  next_up: Flag,
  impact: Circle,
  note: MessageSquare,
  snapshot: Camera,
  stage: Sparkles,
}

function tone(entry) {
  if (entry.kind === 'status') return entry.to_value === 'green' ? 'text-green-600' : entry.to_value === 'amber' ? 'text-amber-500' : 'text-ink-faint'
  if (entry.kind === 'next_up' || entry.kind === 'snapshot' || entry.kind === 'stage' || entry.kind === 'created') return 'text-pink'
  return 'text-ink-faint'
}

/**
 * The change log as a timeline grouped by month, read-only. Internal mode
 * (History) shows who did each thing and, for a batch of additions, which
 * items; `clientOnly` keeps what a client should read and drops the names.
 * Notes are written and edited in the Notes panel, not here.
 */
export function JourneyLog({ log, clientOnly = false, onLoadMore, canLoadMore = false, emptyText = 'Nothing recorded yet.', className, newestFirst = false }) {
  let groups = buildJourney(log, { clientOnly })
  if (newestFirst) groups = [...groups].reverse().map(g => ({ ...g, entries: [...g.entries].reverse() }))

  return (
    <div className={className}>
      {groups.length === 0 && <p className="text-sm text-ink-faint">{emptyText}</p>}

      <div className="space-y-6">
        {groups.map(g => (
          <div key={g.key}>
            <div className="flex items-center gap-3 mb-2">
              <span className="text-xs font-medium text-ink-soft">{g.label}</span>
              <span className="flex-1 h-px bg-sage-line" />
            </div>
            <ul className="space-y-2">
              {g.entries.map(e => {
                const Icon = ICONS[e.kind] || Circle
                return (
                  <li key={e.id} className="flex items-start gap-2.5">
                    <Icon size={14} className={cn('mt-0.5 shrink-0', tone(e))} />
                    <div className="flex-1 min-w-0">
                      <p className={cn('text-sm leading-relaxed whitespace-pre-wrap', e.kind === 'note' ? 'text-ink' : 'text-ink-soft')}>{e.text}</p>
                      {!clientOnly && e.titles?.length > 0 && (
                        <p className="text-xs text-ink-faint mt-0.5 line-clamp-2">{e.titles.join(', ')}</p>
                      )}
                      <p className="text-xs text-ink-faint mt-0.5">
                        {shortDate(e.created_at)}
                        {!clientOnly && e.actor_name ? ` · ${e.actor_name}` : ''}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      {canLoadMore && onLoadMore && (
        <button type="button" onClick={onLoadMore} className="mt-4 text-xs font-medium text-pink hover:text-pink-dark">Show older</button>
      )}
    </div>
  )
}

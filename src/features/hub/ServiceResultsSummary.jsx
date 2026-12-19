import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Stat, Tag } from '../../components'
import { Badge } from '../../components/ui/badge'
import { PLAN_RESULTS } from '../../lib/servicePlanner'
import { resultLabel } from '../../lib/results'
import { clientPath } from '../../lib/clientRoutes'
import { ChangeIndicator } from '../sitemap/components/Chips'
import { cn } from '../../lib/utils'

/** The result of a plan period, in the client's words. */
export function ResultBadge({ result, className }) {
  if (!result) return null
  const r = PLAN_RESULTS.find(x => x.id === result) || PLAN_RESULTS[0]
  return <Badge className={cn(r.color, className)}>{resultLabel(result)}</Badge>
}

/**
 * The high-level results behind a Blueprint item, from lib/results.js: for
 * each of its services, the latest period's headline figures and a link
 * on to the Results tab for the whole story. The same summary on the
 * team's sheet and the client's.
 */
export function ServiceResultsSummary({ services = [], client, className }) {
  if (!services.length) return null
  return (
    <div className={cn('space-y-5', className)}>
      {services.map(svc => {
        const latest = svc.latest
        if (!latest) return null
        const stats = latest.stats.slice(0, 4)
        return (
          <div key={svc.id}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-ink">{svc.label}</span>
              <Tag tone="soft" size="xs">{latest.label}</Tag>
              <ResultBadge result={latest.result} />
            </div>
            {stats.length > 0 ? (
              <div className={cn('grid gap-x-4 gap-y-3', stats.length >= 3 ? 'grid-cols-2' : 'grid-cols-2')}>
                {stats.map((s, i) => (
                  <Stat
                    key={s.key || i}
                    size="sm"
                    label={s.label}
                    value={s.value}
                    accent={!!s.accent}
                    sub={s.change ? <ChangeIndicator change={s.change} /> : s.sub}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-faint">{latest.goal ? `Working towards: ${latest.goal}` : 'Numbers follow at the first review.'}</p>
            )}
          </div>
        )
      })}
      {client && (
        <Link to={clientPath('clients', client, 'results')} className="inline-flex items-center gap-1 text-sm font-medium text-pink transition-colors hover:text-pink-dark">
          All results, period by period <ArrowRight size={14} />
        </Link>
      )}
    </div>
  )
}

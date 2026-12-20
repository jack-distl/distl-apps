import { useMemo } from 'react'
import { Plus, Flag } from 'lucide-react'
import { suggestPages } from '../../../lib/pageSuggestions'

/**
 * Under an objective's "Pages / clusters" or "Keyword group" box: the
 * sitemap pages that match what's typed there, one click to link each.
 * Shows nothing when the client has no sitemap, nothing is typed or
 * nothing matches.
 */
export function SuggestedPages({ pages, text, linkedIds = [], onLink }) {
  const suggestions = useMemo(
    () => suggestPages(pages, text, { exclude: linkedIds }),
    [pages, text, linkedIds],
  )
  if (!suggestions.length) return null

  return (
    <div className="flex flex-wrap items-center gap-1 mt-1.5">
      <span className="text-[11px] text-ink-faint mr-0.5">Suggested</span>
      {suggestions.map(pg => (
        <button
          key={pg.id}
          type="button"
          onClick={() => onLink([pg.id])}
          title={`Link ${pg.url || pg.name}`}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-pink/60 px-2 py-0.5 text-[11px] font-medium text-pink hover:bg-pink/10 hover:border-pink transition-colors"
        >
          <Plus size={9} />
          {pg.is_priority && <Flag size={9} fill="currentColor" />}
          <span className="max-w-[9rem] truncate">{pg.name}</span>
        </button>
      ))}
      {suggestions.length > 1 && (
        <button
          type="button"
          onClick={() => onLink(suggestions.map(pg => pg.id))}
          className="text-[11px] text-ink-faint hover:text-pink transition-colors ml-0.5"
        >
          Link all
        </button>
      )}
    </div>
  )
}

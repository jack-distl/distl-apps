import { useMemo, useState } from 'react'
import { ChevronDown, Flag, Search, Star } from 'lucide-react'
import { Hint } from '@/components/Hint'
import { orderedPages } from '@/lib/sitemap/tree'
import { sortedVersions, priorityKeywordIds, keywordPosition, versionPeriodLabel } from '@/lib/sitemap/perf'
import { cn } from '@/lib/utils'

/**
 * Priority keywords for this review: the list Results reports on for this
 * period. A tick per keyword, saved to this review only; "Copy to later
 * reviews" gives every later review the same list. Starts closed, showing
 * how many are on the list.
 */
export function PriorityKeywords({ sitemap, version, onSave }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [onlyTicked, setOnlyTicked] = useState(false)
  const [copied, setCopied] = useState(null)

  const ids = useMemo(() => priorityKeywordIds(version), [version])
  const later = useMemo(() => {
    const reviews = sortedVersions(sitemap).filter(v => v.type === 'review')
    return reviews.slice(reviews.findIndex(v => v.id === version.id) + 1)
  }, [sitemap, version])
  const groups = useMemo(() => {
    const { ordered } = orderedPages(sitemap.pages || [])
    return ordered.filter(p => p.keywords?.length).map(p => ({
      page: p,
      keywords: [...p.keywords].sort((a, b) => (b.is_primary - a.is_primary) || (Number(b.volume) || 0) - (Number(a.volume) || 0)),
    }))
  }, [sitemap])

  const q = query.trim().toLowerCase()
  const shown = groups
    .map(g => ({ ...g, keywords: g.keywords.filter(k => (!onlyTicked || ids.has(k.id)) && (!q || k.keyword.toLowerCase().includes(q) || g.page.name.toLowerCase().includes(q))) }))
    .filter(g => g.keywords.length)

  function toggle(id) {
    const next = new Set(ids)
    next.has(id) ? next.delete(id) : next.add(id)
    setCopied(null)
    onSave([...next])
  }
  function copyForward() {
    onSave([...ids], { carryForward: true })
    setCopied(later.length)
  }

  const names = groups.flatMap(g => g.keywords).filter(k => ids.has(k.id)).map(k => k.keyword)

  return (
    <div className="rounded-lg border border-gray-200 bg-white text-xs text-gray-500">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex w-full items-center gap-2 px-4 py-2.5 text-left">
        <Flag size={12} className="shrink-0 text-coral" fill="currentColor" />
        <b className="font-medium text-gray-700">Priority keywords for this review</b>
        <span className="min-w-0 flex-1 truncate text-gray-400">
          {ids.size ? `${ids.size}: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''}` : 'None set, so Results has no ranking for this period'}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-coral">{open ? 'Hide' : 'Edit'} <ChevronDown size={12} className={cn('transition-transform', open && 'rotate-180')} /></span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-gray-100 px-4 py-3">
          <p className="flex items-center gap-1 text-gray-500">
            Results reports this period's ranking on these keywords only, and counts how they moved since the last review. Ticks save to this review.
            <Hint>A keyword added here that wasn't on the last review's list shows as new to the list and stays out of the improvement count. Positions come from the rank tracker file for this review.</Hint>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[10rem] flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter keywords or pages" className="h-8 w-full rounded-md border border-gray-200 pl-8 pr-2 text-xs outline-none focus:border-coral" />
            </div>
            <label className="inline-flex cursor-pointer select-none items-center gap-1.5">
              <input type="checkbox" className="accent-[#E8806A]" checked={onlyTicked} onChange={e => setOnlyTicked(e.target.checked)} /> Only the ticked ones
            </label>
            {later.length > 0 && (
              <button type="button" onClick={copyForward} className="font-medium text-coral hover:text-coral-dark" title={`Give ${later.map(v => versionPeriodLabel(v) || v.name).join(', ')} this same list`}>
                Copy to later reviews ({later.length})
              </button>
            )}
            {copied != null && <span className="text-gray-400">Copied to {copied} later review{copied === 1 ? '' : 's'}.</span>}
          </div>
          <div className="max-h-80 divide-y divide-gray-100 overflow-y-auto rounded-md border border-gray-200 text-sm">
            {shown.map(g => (
              <div key={g.page.id}>
                <div className="flex items-center gap-2 bg-gray-50 px-3 py-1 text-xs">
                  {g.page.is_priority && <Flag size={10} className="text-coral" fill="currentColor" />}
                  <span className="font-medium text-charcoal">{g.page.name}</span>
                  <span className="font-mono text-[11px] text-gray-400">{g.page.url}</span>
                </div>
                {g.keywords.map(k => {
                  const pos = keywordPosition(version, k.id)
                  return (
                    <label key={k.id} className="flex cursor-pointer items-center gap-2 px-3 py-1 pl-6 hover:bg-gray-50">
                      <input type="checkbox" checked={ids.has(k.id)} onChange={() => toggle(k.id)} className="accent-[#E8806A]" />
                      {k.is_primary && <Star size={11} className="shrink-0 text-coral" fill="currentColor" />}
                      <span className="min-w-0 flex-1 truncate text-charcoal">{k.keyword}</span>
                      <span className="text-xs tabular-nums text-gray-400">{pos != null ? `Position ${pos}` : 'Not ranking'}</span>
                    </label>
                  )
                })}
              </div>
            ))}
            {!shown.length && <div className="px-3 py-6 text-center text-gray-400">No keywords match.</div>}
          </div>
        </div>
      )}
    </div>
  )
}

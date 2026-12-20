import { useState, useEffect } from 'react'
import { FolderTree } from 'lucide-react'
import { Modal } from '@/components'
import { Button } from '@/components/ui/button'
import { showUnderTargets } from '@/lib/sitemap/tidy'

/**
 * Tidy up: each folder of pages with no page of its own (/team/ when the team
 * page is /about/team/), with the page they'll be shown under, picked by
 * name where one matches. Applying sets Show under; URLs don't change.
 */
export function TidyModal({ open, onClose, sitemap, groups, onApply }) {
  const [picks, setPicks] = useState({})

  useEffect(() => {
    if (!open) return
    const next = {}
    for (const g of groups) next[g.folder] = g.suggestion?.id || ''
    setPicks(next)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = groups.filter(g => picks[g.folder])
  const count = chosen.reduce((n, g) => n + g.pages.length, 0)

  function apply() {
    for (const g of chosen) onApply(g.pages.map(p => p.id), picks[g.folder])
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Tidy up" description="Pages with no parent page sit loose on the home page. Show each group under the page it belongs to. URLs don't change.">
      {groups.length === 0 ? (
        <div className="py-6 text-center text-sm text-gray-500">
          Nothing loose: every page sits under a parent.
          <p className="mt-2 text-xs text-gray-400">To group other pages, like every service under Services, tick them in the table view and use Move under.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <ul className="max-h-80 overflow-y-auto divide-y divide-gray-100 rounded-lg border border-gray-200">
            {groups.map(g => (
              <li key={g.folder} className="px-3 py-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <FolderTree size={14} className="text-coral shrink-0" />
                  <span className="text-charcoal"><b>{g.pages.length}</b> page{g.pages.length === 1 ? '' : 's'} in <span className="font-mono text-xs">{g.folder}</span></span>
                  <span className="text-gray-400 text-xs">under</span>
                  <select
                    value={picks[g.folder] || ''}
                    onChange={e => setPicks(p => ({ ...p, [g.folder]: e.target.value }))}
                    className="h-8 max-w-[18rem] rounded-md border border-gray-200 bg-white px-2 text-xs text-charcoal"
                  >
                    <option value="">Leave them loose</option>
                    {showUnderTargets(sitemap.pages, g.pages.map(p => p.id)).map(t => (
                      <option key={t.id} value={t.id}>{t.name} ({t.url})</option>
                    ))}
                  </select>
                </div>
                <div className="mt-1 pl-6 text-xs text-gray-400 truncate">{g.pages.slice(0, 4).map(p => p.name).join(', ')}{g.pages.length > 4 ? ` and ${g.pages.length - 4} more` : ''}</div>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-400">To group other pages, like every service under Services, tick them in the table view and use Move under.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={apply} disabled={!count}>Tidy {count || ''} page{count === 1 ? '' : 's'}</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

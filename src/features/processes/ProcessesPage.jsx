import { Link, Navigate, useParams } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { useProcesses } from '../../hooks/useProcesses'
import { ProcessView } from './ProcessView'
import { cn } from '../../lib/utils'

/**
 * Retainers and processes (/processes, /processes/:key): how each retainer
 * works, the client emails, onboarding and offboarding, all in one place.
 * Internal only. Admins edit; everyone with the feature reads.
 */
export default function ProcessesPage() {
  const { key } = useParams()
  const { pages, savePage, resetPage } = useProcesses()
  if (!key) return <Navigate to={`/processes/${pages[0].key}`} replace />
  const page = pages.find(p => p.key === key)
  if (!page) return <Navigate to="/processes" replace />

  return (
    <div className="max-w-6xl">
      <div className="mb-6 flex items-center gap-2 text-sm text-ink-soft">
        <BookOpen size={16} /> Retainers and processes
      </div>
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav className="flex flex-wrap gap-1.5 lg:sticky lg:top-6 lg:block lg:space-y-1 lg:self-start" aria-label="Process pages">
          {pages.map(p => (
            <Link
              key={p.key}
              to={`/processes/${p.key}`}
              className={cn(
                'block rounded-full px-3 py-1.5 text-sm transition-colors lg:rounded-xl',
                p.key === key ? 'bg-ink text-white' : 'text-ink-soft hover:bg-white hover:text-ink'
              )}
            >
              {p.title}
            </Link>
          ))}
        </nav>
        <ProcessView page={page} onSavePage={savePage} onResetPage={resetPage} />
      </div>
    </div>
  )
}

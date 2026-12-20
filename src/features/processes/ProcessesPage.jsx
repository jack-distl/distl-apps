import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { BookOpen, ChevronDown, ChevronRight, Mail } from 'lucide-react'
import { useProcesses } from '../../hooks/useProcesses'
import { ProcessView, OPEN_EVENT } from './ProcessView'
import { cn } from '../../lib/utils'

/** The section of the page in view, so the left list can mark it. */
function useSectionInView(page) {
  const [current, setCurrent] = useState(null)
  const ids = page ? page.sections.map(s => `process-${page.key}-${s.id}`).join(' ') : ''
  useEffect(() => {
    if (!ids) return undefined
    const els = ids.split(' ').map(id => document.getElementById(id)).filter(Boolean)
    if (!els.length || typeof IntersectionObserver === 'undefined') return undefined
    const seen = new Map()
    const io = new IntersectionObserver(entries => {
      for (const e of entries) seen.set(e.target.id, e.isIntersecting)
      const first = els.find(el => seen.get(el.id))
      if (first) setCurrent(first.id)
    }, { rootMargin: '-140px 0px -55% 0px' })
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [ids])
  return current
}

/**
 * Retainers and processes (/processes, /processes/:key): how each retainer
 * works, the client emails, onboarding and offboarding, all in one place.
 * Internal only. Admins edit; everyone with the feature reads. The list on
 * the left stays put as you scroll: the open page drops down into its
 * sections, so any section is one click away from anywhere on the page.
 */
export default function ProcessesPage() {
  const { key } = useParams()
  const { pages, savePage, resetPage } = useProcesses()
  const page = pages.find(p => p.key === key)
  const current = useSectionInView(page)

  if (!key) return <Navigate to={`/processes/${pages[0].key}`} replace />
  if (!page) return <Navigate to="/processes" replace />

  const jump = (e, id) => {
    e.preventDefault()
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }))
    history.replaceState(null, '', `#${id}`)
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <div className="max-w-[96rem]">
      <div className="mb-6 flex items-center gap-2 text-sm text-ink-soft">
        <BookOpen size={16} /> Retainers and processes
      </div>
      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto" aria-label="Process pages">
          <ul className="flex flex-wrap gap-1.5 lg:block lg:space-y-1">
            {pages.map(p => {
              const open = p.key === key
              return (
                <li key={p.key}>
                  <Link
                    to={`/processes/${p.key}`}
                    className={cn(
                      'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors lg:rounded-xl',
                      open ? 'bg-ink text-white' : 'text-ink-soft hover:bg-white hover:text-ink'
                    )}
                  >
                    <span className="hidden lg:inline">{open ? <ChevronDown size={14} /> : <ChevronRight size={14} className="text-ink-faint" />}</span>
                    {p.title}
                  </Link>
                  {open && (
                    <ul className="mb-2 mt-1 hidden space-y-0.5 border-l border-sage-line pl-3 ml-4 lg:block">
                      {p.sections.map(s => {
                        const id = `process-${p.key}-${s.id}`
                        return (
                          <li key={s.id}>
                            <a
                              href={`#${id}`}
                              onClick={e => jump(e, id)}
                              className={cn(
                                'flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] leading-snug transition-colors',
                                current === id ? 'bg-white font-medium text-ink' : 'text-ink-soft hover:bg-white hover:text-ink'
                              )}
                            >
                              {s.email && <Mail size={11} className="shrink-0 text-ink-faint" />}
                              {s.title}
                            </a>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
        <ProcessView page={page} onSavePage={savePage} onResetPage={resetPage} />
      </div>
    </div>
  )
}

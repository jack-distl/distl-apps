import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { ConfirmDialog } from './ConfirmDialog'
import { cn } from '@/lib/utils'
import { useActiveServices } from '../hooks/useActiveServices'
import { useClientView } from '../hooks/useClientView'
import { useAccess } from '../hooks/useAccess'
import { clientTabs, activeTab } from '../lib/clientTools'
import { isExample, EXAMPLE_LABEL, EXAMPLE_LINE } from '../lib/blueprint'
import { resetExample } from '../lib/exampleReset'

/**
 * The row of tabs at the top of every client screen: Overview, Blueprint,
 * SEO plan, Sitemap, the plans that are running, Results, each as Team
 * access allows. One click between a client's tools. On the Example every
 * screen says so above the tabs, Client view included.
 */
export function ClientTabs({ client, className }) {
  const { pathname } = useLocation()
  const { forClient } = useActiveServices()
  const { clientView } = useClientView()
  const { can, isAdmin } = useAccess()
  if (!client) return null
  const tabs = clientTabs(client, forClient(client.id), { clientView, can })
  const current = activeTab(tabs, pathname)
  const nav = (
    <nav aria-label={`${client.name}`} className={cn('mb-6 flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-sage-line print:hidden', className)}>
      {tabs.map(t => (
        <Link
          key={t.id}
          to={t.href}
          aria-current={current === t.id ? 'page' : undefined}
          className={cn('-mb-px border-b-2 pb-2.5 text-sm transition-colors', current === t.id ? 'border-pink font-medium text-ink' : 'border-transparent text-ink-soft hover:text-ink')}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  )
  if (!isExample(client)) return nav
  return (
    <>
      <ExampleLine canReset={!clientView && isAdmin} />
      {nav}
    </>
  )
}

/**
 * The Example says what it is above its tabs. Admins can put it back as
 * shipped after a demo (lib/exampleReset.js), which replaces every change
 * made to it.
 */
function ExampleLine({ canReset }) {
  const [confirming, setConfirming] = useState(false)
  const [state, setState] = useState(null)
  async function reset() {
    setState('resetting')
    try {
      await resetExample()
      window.location.reload()
    } catch (err) {
      setState(err.message || 'Could not put the Example back.')
    }
  }
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-soft print:hidden">
      <span className="inline-flex items-center rounded-full bg-pink px-2.5 py-0.5 text-xs font-medium text-white">{EXAMPLE_LABEL}</span>
      <span>{EXAMPLE_LINE}</span>
      {canReset && (
        <button type="button" onClick={() => setConfirming(true)} disabled={state === 'resetting'} className="ml-auto inline-flex items-center gap-1 text-xs text-ink-faint transition-colors hover:text-ink disabled:opacity-50" title="Undo every change made to the Example since it was installed">
          <RotateCcw size={12} /> {state === 'resetting' ? 'Putting it back…' : 'Put it back as shipped'}
        </button>
      )}
      {state && state !== 'resetting' && <span className="w-full text-xs text-red-600">{state}</span>}
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={reset}
        title="Put the Example back as shipped?"
        message="Every change made to the Example since it was installed is replaced with the original: the Blueprint, the SEO plan, the Sitemap, the plans and their notes. Real clients are not touched."
        confirmLabel="Put it back"
      />
    </div>
  )
}

import { useState, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { RotateCcw, Plus, Loader2 } from 'lucide-react'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel } from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from './ConfirmDialog'
import { cn } from '@/lib/utils'
import { useActiveServices, invalidateActiveServices } from '../hooks/useActiveServices'
import { useClientView } from '../hooks/useClientView'
import { useAccess } from '../hooks/useAccess'
import { clientTabs, activeTab, PLANNER_SERVICES, TAB_FEATURES, plannerTabLabel } from '../lib/clientTools'
import { clientStage } from '../lib/blueprint'
import { plannerHref } from '../lib/servicePlanner'
import { addServiceToBlueprint } from '../lib/addService'
import { startChecklist } from '../hooks/useClientChecklists'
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
  const band = useBandHeight()
  if (!client) return null
  const tabs = clientTabs(client, forClient(client.id), { clientView, can })
  const current = activeTab(tabs, pathname)
  const nav = (
    <nav aria-label={`${client.name}`} className={cn('flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-sage-line print:hidden', className)}>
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
      {!clientView && <AddService client={client} tabs={tabs} can={can} />}
    </nav>
  )
  // The Example line, the tabs and the page's own tools (ClientToolbar)
  // stay under the header as the page scrolls, so you never have to go back
  // to the top to move around.
  return (
    <div ref={band} className="pointer-events-none sticky top-14 z-20 -mx-2 -mt-3 mb-6 print:static print:m-0">
      {/* The tabs get a solid background; the page's tools float clear of it */}
      <div className="pointer-events-auto bg-cream px-2 pt-3 print:p-0">
        {isExample(client) && <ExampleLine canReset={!clientView && isAdmin} />}
        {nav}
      </div>
      <div id={TOOLBAR_SLOT} className="floating-tools flex flex-wrap items-center justify-end gap-2 px-2 py-3 empty:hidden print:hidden [&>*]:pointer-events-auto" />
    </div>
  )
}

const TOOLBAR_SLOT = 'client-toolbar'

// The band's height as --client-band on the page, so panels that stick
// further down (the Sitemap's page panel) sit below it rather than under it.
function useBandHeight() {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement
    const set = () => root.style.setProperty('--client-band', `${el.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => { ro.disconnect(); root.style.removeProperty('--client-band') }
  })
  return ref
}

/**
 * A page's tools (snapshots, Export PDF and so on), shown in the sticky band
 * under the client's tabs so they follow you down the page. Renders nothing
 * until the tabs are on the page.
 */
export function ClientToolbar({ children }) {
  const [slot, setSlot] = useState(null)
  useLayoutEffect(() => { setSlot(document.getElementById(TOOLBAR_SLOT)) }, [])
  return slot ? createPortal(children, slot) : null
}

/**
 * The + at the end of the tabs: start a plan for a service the client
 * doesn't have yet. It goes on their Blueprint as On track, which is what
 * makes its tab show (lib/addService.js), then opens the new plan.
 */
function AddService({ client, tabs, can }) {
  const navigate = useNavigate()
  const [adding, setAdding] = useState(null)
  const [error, setError] = useState(null)
  const shown = new Set(tabs.map(t => t.id))
  const options = PLANNER_SERVICES.filter(id => !shown.has(id) && can(TAB_FEATURES[id]))
  if (!can('blueprint') || clientStage(client) === 'prospect' || !options.length) return null

  async function add(id) {
    setAdding(id)
    setError(null)
    try {
      await addServiceToBlueprint(client, id, plannerTabLabel(id))
      if (can('onboarding') && !isExample(client)) {
        try { await startChecklist(client.id, 'service', [id]) } catch { /* started from the Overview later */ }
      }
      invalidateActiveServices()
      navigate(plannerHref(id, client))
    } catch (err) {
      setError(err.message || 'Could not add it')
    } finally {
      setAdding(null)
    }
  }

  return (
    <div className="ml-auto flex items-center gap-2 pb-2">
      {error && <span className="text-xs text-red-600">{error}</span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" disabled={!!adding} className="inline-flex items-center gap-1 text-sm text-ink-faint transition-colors hover:text-ink disabled:opacity-50" title="Add a service to this client and their Blueprint">
            {adding ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Add
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel className="text-xs font-normal text-ink-faint">Adds it to their Blueprint as on track</DropdownMenuLabel>
          {options.map(id => (
            <DropdownMenuItem key={id} onClick={() => add(id)}>{plannerTabLabel(id)}</DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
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

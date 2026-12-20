import { useMemo, useState } from 'react'
import { LayoutTemplate, Map, ShieldCheck, Users, Plus, ChevronRight, ChevronDown, PanelLeftClose, PanelLeftOpen, Compass, SlidersHorizontal, BookOpen, BarChart3 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Separator } from './ui/separator'
import { useClients } from '../hooks/useClients'
import { findClientByRef, clientPath } from '../lib/clientRoutes'
import { useAccess } from '../hooks/useAccess'
import { useActiveServices, invalidateActiveServices } from '../hooks/useActiveServices'
import { NewClientModal } from './NewClientModal'
import { clientTabs, activeTab } from '../lib/clientTools'
import { clientStage, isExample, EXAMPLE_LABEL, EXAMPLE_LINE } from '../lib/blueprint'

const navItems = [
  { label: 'Sitemap Tool', href: '/sitemap', icon: Map, feature: 'sitemap' },
  // The SEO plan lives on each client (Clients, then its tab); its shared
  // objective templates are edited here.
  { label: 'Objective templates', href: '/okr/templates', icon: LayoutTemplate, feature: 'objective_templates' },
  { label: 'Blueprint library', href: '/blueprint/library', icon: Compass, feature: 'blueprint_library' },
  { label: 'Retainers and processes', href: '/processes', icon: BookOpen, feature: 'processes' },
  { label: 'Settings', href: '/settings', icon: SlidersHorizontal, feature: 'settings' },
  // Admins only: every client's monthly retainer, the mix and who moved
  { label: 'Retainers at a glance', href: '/admin/retainers', icon: BarChart3, adminOnly: true },
  // Admins only: who sees which features
  { label: 'Team access', href: '/admin/access', icon: ShieldCheck, adminOnly: true },
]

function isMatch(href, pathname) {
  return pathname === href || (href !== '/' && pathname.startsWith(href + '/'))
}

const CLIENT_PATH = /^\/(?:okr|sitemap|clients|paid-media|social|email|blueprint)\/([^/]+)/
const byName = (a, b) => a.name.localeCompare(b.name)

/** One client, its tabs a chevron away. */
function ClientRow({ client: c, open, current, pathname, tabsFor, onToggle, onClose }) {
  const tabs = tabsFor(c)
  const on = current ? activeTab(tabs, pathname) : null
  return (
    <li>
      <div className={cn('flex items-center rounded-md transition-colors', current ? 'text-white' : 'text-white/50 hover:bg-white/5')}>
        <button
          type="button"
          onClick={onToggle}
          title={open ? 'Hide tools' : 'Show tools'}
          aria-label={open ? `Hide ${c.name} tools` : `Show ${c.name} tools`}
          className="pl-4 pr-1 py-1.5 text-white/30 hover:text-white shrink-0"
        >
          {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </button>
        <Link
          to={tabs[0]?.href || '/clients'}
          onClick={() => onClose?.()}
          className={cn('flex-1 min-w-0 pr-2 py-1.5 text-[13px] truncate hover:text-white', current ? 'text-white' : 'text-white/50')}
        >
          {c.name}
        </Link>
      </div>
      {open && (
        <ul className="ml-6 mb-1 border-l border-white/10 pl-2 space-y-0.5">
          {tabs.map(t => (
            <li key={t.id}>
              <Link
                to={t.href}
                onClick={() => onClose?.()}
                className={cn('block truncate px-2 py-1 rounded-md text-xs transition-colors', on === t.id ? 'text-coral' : 'text-white/45 hover:text-white hover:bg-white/5')}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function ClientList({ pathname, onClose, collapsed }) {
  const { clients, addClient } = useClients()
  const { can } = useAccess()
  const { forClient } = useActiveServices()
  const navigate = useNavigate()
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [prospectsOpen, setProspectsOpen] = useState(false)
  // The Example sits above Clients and is never counted; prospects come with the Blueprint
  const examples = useMemo(() => (can('example_client') ? clients.filter(isExample).sort(byName) : []), [clients, can])
  const active = useMemo(() => clients.filter(c => c.is_active && !isExample(c)).sort(byName), [clients])
  const prospects = useMemo(() => (can('blueprint') ? clients.filter(c => clientStage(c) === 'prospect' && !isExample(c)).sort(byName) : []), [clients, can])
  const tabsFor = c => clientTabs(c, forClient(c.id), { can })
  // Auto-expand the client whose page is open
  const currentRef = pathname.match(CLIENT_PATH)?.[1] || null
  const currentId = findClientByRef(clients, currentRef)?.id || null
  const expanded = openId ?? currentId

  // Add new client sits under Clients and stays put while the list scrolls
  // In a portal, so the sidebar's own stacking doesn't sit over it
  const addModal = createPortal(
    <NewClientModal
      open={adding}
      onClose={() => setAdding(false)}
      addClient={addClient}
      onAdded={client => {
        invalidateActiveServices()
        onClose?.()
        if (client) navigate(clientPath('clients', client))
      }}
    />,
    document.body
  )

  // Collapsed rail: just the Clients link, highlighted while inside a client
  if (collapsed) {
    const on = pathname === '/clients' || !!currentId
    return (
      <div className="px-3 pb-2">
        <Link
          to="/clients"
          title={`Clients (${active.length})`}
          aria-label="Clients"
          className={cn(
            'flex items-center justify-center py-2 rounded-lg transition-colors',
            on ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
          )}
        >
          <Users className={cn('w-4 h-4', on && 'text-coral')} />
        </Link>
        <button
          type="button"
          onClick={() => setAdding(true)}
          title="Add new client"
          aria-label="Add new client"
          className="mt-1 flex w-full items-center justify-center py-1.5 rounded-lg text-white/40 transition-colors hover:bg-white/5 hover:text-white"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        {addModal}
      </div>
    )
  }

  const row = c => (
    <ClientRow
      key={c.id}
      client={c}
      open={expanded === c.id}
      current={currentId === c.id}
      pathname={pathname}
      tabsFor={tabsFor}
      onToggle={() => setOpenId(expanded === c.id ? '' : c.id)}
      onClose={onClose}
    />
  )

  return (
    <div className="px-3 pb-2 flex flex-col h-full min-h-0">
      {examples.length > 0 && (
        <div className="mb-2 shrink-0 border-b border-white/10 pb-2">
          <p className="px-3 pb-0.5 text-[10px] font-medium text-white/30" title={EXAMPLE_LINE}>{EXAMPLE_LABEL}</p>
          <ul className="space-y-0.5">{examples.map(row)}</ul>
        </div>
      )}
      <Link
        to="/clients"
        onClick={() => onClose?.()}
        className={cn(
          'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors shrink-0',
          pathname === '/clients' ? 'bg-white/10 text-white font-medium border-l-2 border-coral' : 'text-white/60 hover:bg-white/5 hover:text-white'
        )}
      >
        <Users className={cn('w-4 h-4', pathname === '/clients' && 'text-coral')} />
        Clients
        <span className="ml-auto text-[10px] text-white/30">{active.length}</span>
      </Link>
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="shrink-0 flex w-full items-center gap-2 pl-10 pr-3 py-1 rounded-lg text-xs text-white/40 transition-colors hover:bg-white/5 hover:text-white"
      >
        <Plus className="w-3 h-3" /> Add new client
      </button>
      {addModal}
      <ul className="mt-1 min-h-0 flex-1 overflow-y-auto pr-1 space-y-0.5">
        {active.map(row)}
        {!active.length && <li className="pl-4 py-1 text-xs text-white/30">No active clients</li>}
        {prospects.length > 0 && (
          <li className="mt-3 border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() => setProspectsOpen(o => !o)}
              aria-expanded={prospectsOpen}
              className="flex w-full items-center gap-2 pl-4 pr-2 py-1.5 text-xs font-medium text-white/40 transition-colors hover:text-white"
            >
              {prospectsOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              Prospects
              <span className="ml-auto text-[10px] text-white/30">{prospects.length}</span>
            </button>
            {prospectsOpen && <ul className="space-y-0.5">{prospects.map(row)}</ul>}
          </li>
        )}
      </ul>
    </div>
  )
}

export function Sidebar({ open = false, onClose, collapsed = false, onToggleCollapsed }) {
  const { pathname } = useLocation()
  const { can, isAdmin } = useAccess()

  // Sub-items (with a `parent`) only appear while inside that section;
  // features switched off for this person drop out
  const visibleItems = navItems.filter(
    item => (!item.parent || pathname.startsWith(item.parent))
      && (!item.feature || can(item.feature))
      && (!item.adminOnly || isAdmin)
  )

  // Highlight only the most specific matching nav item.
  const activeHref = visibleItems
    .filter(item => !item.disabled && isMatch(item.href, pathname))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href

  // The mobile drawer always shows in full; only the desktop sidebar collapses
  const renderContent = (collapsed) => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      {collapsed ? (
        <div className="h-14 flex items-center justify-center shrink-0">
          <img src="/logos/distl-symbol-white.svg" alt="Distl" className="h-6 w-auto" />
        </div>
      ) : (
        <div className="h-14 flex items-center px-5 shrink-0">
          <img
            src="/logos/distl-type-white.svg"
            alt="Distl"
            className="h-5 w-auto"
          />
          <span className="text-white/30 mx-2.5">|</span>
          <span className="text-white/50 text-sm">platform</span>
        </div>
      )}

      <Separator className="bg-white/10" />

      {/* Navigation */}
      <nav className="p-3 space-y-1 mt-2">
        {visibleItems.map((item) => {
          const active = item.href === activeHref
          return (
            <Link
              key={item.href}
              to={item.disabled ? '#' : item.href}
              onClick={(e) => {
                if (item.disabled) e.preventDefault()
                else onClose?.()
              }}
              title={collapsed ? (item.disabled ? `${item.label} (soon)` : item.label) : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center gap-3 py-2 rounded-lg transition-colors',
                collapsed ? 'justify-center' : item.indent ? 'pl-9 pr-3 text-[13px]' : 'px-3 text-sm',
                active
                  ? cn('bg-white/10 text-white font-medium', !collapsed && 'border-l-2 border-coral')
                  : item.disabled
                  ? 'text-white/20 cursor-not-allowed'
                  : 'text-white/60 hover:bg-white/5 hover:text-white'
              )}
            >
              <item.icon className={cn(item.indent ? 'w-3.5 h-3.5' : 'w-4 h-4', active && 'text-coral')} />
              {!collapsed && item.label}
              {!collapsed && item.disabled && (
                <span className="ml-auto text-[10px] text-white/20 font-medium">Soon</span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Clients */}
      <Separator className="bg-white/10 mx-3 w-auto" />
      <div className="flex-1 min-h-0 overflow-hidden pt-2">
        <ClientList pathname={pathname} onClose={onClose} collapsed={collapsed} />
      </div>

      {/* Footer */}
      <div className={cn('shrink-0', collapsed ? 'p-3' : 'p-4')}>
        <Separator className="bg-white/10 mb-4" />
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'w-full flex items-center gap-3 py-2 mb-3 rounded-lg text-sm text-white/40 hover:bg-white/5 hover:text-white transition-colors',
              collapsed ? 'justify-center' : 'px-3'
            )}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            {!collapsed && 'Collapse'}
          </button>
        )}
        {!collapsed && (
          <p className="text-[10px] text-white/20 text-center">
            Brand Purity. Digital Potency.
          </p>
        )}
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className={cn('hidden lg:flex fixed inset-y-0 left-0 z-40 bg-charcoal flex-col transition-[width] duration-200', collapsed ? 'w-16' : 'w-60')}>
        {renderContent(collapsed)}
      </aside>

      {/* Mobile sidebar with animation */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/50 z-40 lg:hidden"
              onClick={onClose}
            />
            <motion.aside
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 z-50 w-60 bg-charcoal flex flex-col lg:hidden"
            >
              {renderContent(false)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

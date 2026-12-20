import { Plus, Home, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Link2, Flag } from 'lucide-react'
import { motion } from 'framer-motion'
import { PageCard } from './PageCard'
import { buildVisualSilos, primaryKeyword, isHome } from '@/lib/sitemap/tree'
import { aggregatePages } from '@/lib/sitemap/perf'
import { EmptyState } from '@/components'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } }
const fadeUp = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }

function AddButton({ label, onClick, className = '' }) {
  if (!onClick) return null
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1 w-full rounded-lg border border-dashed border-gray-300 px-2 py-1.5 text-xs text-gray-400 hover:border-coral hover:text-coral transition-colors ${className}`}
    >
      <Plus size={12} /> {label}
    </button>
  )
}

function Arrow({ dir, onClick, disabled, title }) {
  const Icon = { left: ChevronLeft, right: ChevronRight, up: ChevronUp, down: ChevronDown }[dir]
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={e => { e.stopPropagation(); onClick() }}
      className="w-5 h-5 rounded-full bg-white border border-gray-200 text-gray-400 hover:text-coral hover:border-coral disabled:opacity-0 flex items-center justify-center shadow-sm"
    >
      <Icon size={12} />
    </button>
  )
}

function MovableCard({ page, moves, grouped, ...cardProps }) {
  return (
    <div className="group/card relative">
      <PageCard page={page} {...cardProps} className={cn(grouped && 'border-l-2 border-l-coral/60', cardProps.className)} />
      {grouped && (
        <span className="absolute -left-1.5 top-2 text-coral/70 bg-white rounded-full" title="Grouped here visually. URL parent is elsewhere."><Link2 size={11} /></span>
      )}
      {moves && <div className="absolute -top-2.5 right-2 hidden group-hover/card:flex gap-1">
        {moves.left && <Arrow dir="left" title="Move left" {...moves.left} />}
        {moves.up && <Arrow dir="up" title="Move up" {...moves.up} />}
        {moves.down && <Arrow dir="down" title="Move down" {...moves.down} />}
        {moves.right && <Arrow dir="right" title="Move right" {...moves.right} />}
      </div>}
    </div>
  )
}

/** Does a page pass the active filters? Home always shows. */
export function passesFilters(page, filters) {
  if (isHome(page)) return true
  if (filters.hideNoKeyword && !primaryKeyword(page)) return false
  if (filters.looseIds && !filters.looseIds.has(page.id)) return false
  return true
}

/**
 * The board. `readOnly` (Client view) drops the add buttons and move arrows. `rollup` is 'site' | 'hubs' | 'all'; `collapsed` is the set of
 * hub ids rolled up individually. Filters hide cards but roll-up totals
 * always sum every page beneath, so numbers stay true to the site.
 */
export function TreeView({ sitemap, version, selectedPageId, onSelectPage, onAddPage, onMove, filters = {}, rollup = 'all', collapsed = new Set(), onToggleCollapse, readOnly = false }) {
  const { home, silos, functional } = buildVisualSilos(sitemap.pages)
  const totalPages = sitemap.pages.length

  // Read-only: no add buttons (AddButton renders nothing without onClick), no move arrows
  const add = readOnly ? () => undefined : (defaults) => () => onAddPage(defaults)
  const movesFor = (fn) => (readOnly ? null : fn())

  if (!sitemap.pages.length) {
    return (
      <EmptyState
        icon={Home}
        title="No pages yet"
        description={readOnly ? 'This sitemap has no pages yet.' : 'Import the site or the SEO Foundations files to land the whole tree, or add a home page and build it by hand.'}
        action={readOnly ? null : <Button onClick={() => onAddPage({ url: '/', name: 'Home', status: 'keep' })}><Plus size={16} className="mr-1.5" /> Add home page</Button>}
      />
    )
  }

  const cardProps = { sitemap, version, onSelect: onSelectPage, totalPages }
  const anyPriority = sitemap.pages.some(p => p.is_priority)
  const isGrouped = p => !!p.group_parent_id
  const hasPriorityIn = (root, children) => root.is_priority || children.some(c => c.is_priority)

  // Priority-only filter keeps columns that contain a priority page
  const visibleSilos = silos.filter(({ root, children }) => (!filters.priorityOnly || hasPriorityIn(root, children))
    && (!filters.looseIds || filters.looseIds.has(root.id) || children.some(c => filters.looseIds.has(c.id))))
  const visibleFunctional = (filters.priorityOnly ? functional.filter(p => p.is_priority) : functional)
    .filter(p => !filters.looseIds || filters.looseIds.has(p.id))
  const siloRoots = silos.map(s => s.root)

  // ─── Site level: everything rolled into Home ────────────
  if (rollup === 'site') {
    const all = sitemap.pages
    const agg = aggregatePages(sitemap, version, all)
    return (
      <div className="min-w-0">
        <div className="flex justify-center">
          <div className="w-96">
            {home ? (
              <PageCard page={home} selected={home.id === selectedPageId} aggregate={agg} collapsed onToggleCollapse={() => onToggleCollapse('__site__')} {...cardProps} />
            ) : (
              <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-500 text-center">
                Whole site · {agg.pageCount} pages{version?.type === 'review' ? ` · ${agg.clicks.toLocaleString('en-AU')} clicks` : ''}
              </div>
            )}
          </div>
        </div>
        <p className="text-center text-xs text-gray-400 mt-3">Every page rolled up into Home. Click the chevron on the card, or choose Hubs or All pages above, to open it out.</p>
      </div>
    )
  }

  // Connector segments are drawn by each column: a tick up to the bar and a
  // bar segment from its centre outwards, so the line always meets the
  // neighbours and the trunk from Home whatever the column widths.
  const connectorCount = visibleSilos.length + (filters.priorityOnly || readOnly ? 0 : 1)
  const Connector = ({ index }) => (
    <>
      <div className="absolute -top-4 left-1/2 w-px h-4 bg-gray-300" />
      {connectorCount > 1 && (
        <div
          className="absolute -top-4 h-px bg-gray-300"
          style={{ left: index === 0 ? '50%' : '-1rem', right: index === connectorCount - 1 ? '50%' : '-1rem' }}
        />
      )}
    </>
  )

  return (
    <div className="min-w-0">
      {/* Home stays centred in view; the columns below centre themselves when they fit,
          and the trunk lands on the connector bar either way. */}
      <div className="flex justify-center">
        <div className="w-80">
          {home ? (
            <PageCard page={home} selected={home.id === selectedPageId} {...cardProps} />
          ) : (
            <AddButton label="Add home page" onClick={add({ url: '/', name: 'Home', status: 'keep' })} className="py-3" />
          )}
        </div>
      </div>
      <div className="flex justify-center"><div className="w-px h-6 bg-gray-300" /></div>

      {filters.priorityOnly && !anyPriority && (
        <div className="mx-auto mb-4 max-w-xl rounded-lg border border-coral/30 bg-coral-50/40 px-4 py-2.5 text-xs text-gray-600 text-center">
          <span className="inline-flex items-center gap-1"><Flag size={11} className="text-coral" fill="currentColor" /> <b className="text-charcoal">Priority keywords</b></span> is on but nothing is flagged yet. {readOnly ? 'Untick the filter to see every page.' : 'Open a page and click Priority to flag it, or untick the filter to see every page.'}
        </div>
      )}
      <div className="overflow-x-auto pb-4 -mx-1 px-1">
        <div className="w-max min-w-full flex justify-center">
          <div className="flex gap-4 items-start pt-4">
            <motion.div variants={stagger} initial="hidden" animate="show" className="flex gap-4 items-start">
              {visibleSilos.map(({ root, children }, index) => {
                const si = siloRoots.indexOf(root)
                const rolled = rollup === 'hubs' || collapsed.has(root.id)
                const shownChildren = rolled ? [] : children.filter(c => passesFilters(c, filters) && (!filters.priorityOnly || c.is_priority || root.is_priority))
                const hidden = children.length - shownChildren.length
                const agg = rolled && children.length ? aggregatePages(sitemap, version, [root, ...children]) : null
                return (
                  <motion.div key={root.id} variants={fadeUp} className={cn('shrink-0 relative rounded-xl', root.is_priority ? 'w-[19rem] bg-coral-50/40 ring-1 ring-coral/20 p-2' : 'w-72')}>
                    <Connector index={index} />
                    {root.is_priority && <div className="text-[10px] font-semibold text-coral mb-1.5 pl-1">Priority hub</div>}
                    <MovableCard
                      page={root}
                      selected={root.id === selectedPageId}
                      grouped={false}
                      aggregate={agg}
                      collapsed={rolled}
                      onToggleCollapse={children.length ? () => onToggleCollapse(root.id) : undefined}
                      moves={movesFor(() => ({
                        left: { onClick: () => onMove(root.id, -1, { siblings: siloRoots }), disabled: si === 0 },
                        right: { onClick: () => onMove(root.id, 1, { siblings: siloRoots }), disabled: si === siloRoots.length - 1 },
                      }))}
                      {...cardProps}
                    />
                    {shownChildren.length > 0 && (
                      <div className="mt-2 ml-3 pl-3 border-l border-gray-200 space-y-2">
                        {shownChildren.map(c => {
                          const ci = children.indexOf(c)
                          return (
                            <MovableCard
                              key={c.id}
                              page={c}
                              selected={c.id === selectedPageId}
                              grouped={isGrouped(c)}
                              moves={movesFor(() => ({
                                up: { onClick: () => onMove(c.id, -1, { siblings: children }), disabled: ci === 0 },
                                down: { onClick: () => onMove(c.id, 1, { siblings: children }), disabled: ci === children.length - 1 },
                              }))}
                              {...cardProps}
                            />
                          )
                        })}
                      </div>
                    )}
                    {!rolled && hidden > 0 && (
                      <div className="mt-1.5 ml-6 text-[11px] text-gray-400">{hidden} page{hidden === 1 ? '' : 's'} hidden by filters</div>
                    )}
                    {!rolled && !readOnly && (
                      <div className="mt-2 ml-3 pl-3">
                        <AddButton label="Add child" onClick={add({ parentUrl: root.url, status: 'add' })} />
                      </div>
                    )}
                  </motion.div>
                )
              })}

              {!filters.priorityOnly && !readOnly && (
                <motion.div variants={fadeUp} className="w-72 shrink-0 relative">
                  <Connector index={connectorCount - 1} />
                  <AddButton label="Add top-level page" onClick={add({ parentUrl: '/', status: 'add' })} className="py-3" />
                </motion.div>
              )}
            </motion.div>

            {/* Functional column (hidden entirely when filtering to keyword focus) */}
            {!filters.hideNoKeyword && (visibleFunctional.length > 0 || (!filters.priorityOnly && !filters.looseIds && !readOnly)) && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="w-72 shrink-0 relative ml-4 pl-4 border-l border-dashed border-gray-300">
                <div className="text-[10px] font-semibold text-gray-400 mb-2">Functional</div>
                <div className="space-y-2">
                  {visibleFunctional.map(p => {
                    const fi = functional.indexOf(p)
                    return (
                      <MovableCard
                        key={p.id}
                        page={p}
                        selected={p.id === selectedPageId}
                        grouped={false}
                        moves={movesFor(() => ({
                          up: { onClick: () => onMove(p.id, -1, { siblings: functional }), disabled: fi === 0 },
                          down: { onClick: () => onMove(p.id, 1, { siblings: functional }), disabled: fi === functional.length - 1 },
                        }))}
                        {...cardProps}
                      />
                    )
                  })}
                  {!filters.priorityOnly && <AddButton label="Add functional page" onClick={add({ parentUrl: '/', status: 'functional' })} />}
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
      {!readOnly && <p className="text-[11px] text-gray-400 mt-1">Hover a page for arrows to move it. The chevron on a hub rolls its pages up into one total. "Show under" in a page's panel groups it into another column without changing its URL.</p>}
    </div>
  )
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getPortalContainer } from '@/lib/portal'

// Where the last item was clicked, so the sheet can grow out of it. Anything
// that opens a sheet marks itself with data-detail-origin (a Blueprint card,
// a sitemap page card or row); clicks inside an open sheet (its ‹ › buttons)
// are ignored, so stepping between items swaps them in place.
let lastOrigin = null
if (typeof document !== 'undefined') {
  const remember = (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-detail-origin]') : null
    if (el && !el.closest('[role="dialog"]')) lastOrigin = { rect: el.getBoundingClientRect(), at: Date.now() }
  }
  document.addEventListener('pointerdown', remember, true)
  document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') remember(e) }, true)
}
// A sheet uses the click that opened it once. The first read marks it
// taken; another read in the same moment (React's development double
// render) still gets it, a sheet mounted later (stepping ‹ ›) does not.
function takeOrigin() {
  const o = lastOrigin
  if (!o || Date.now() - o.at > 1500) return null
  if (o.takenAt && Date.now() - o.takenAt > 100) return null
  o.takenAt = o.takenAt || Date.now()
  return o.rect
}

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
const OPEN_MS = 280
const CLOSE_MS = 200

/**
 * One item (a Blueprint card, a sitemap page) in an overlay over the page it
 * came from. It grows out of the item that was clicked to 90% of the window,
 * with the page still visible, dimmed, behind it. The X in the top right,
 * Esc, or a click outside closes it (shrinking back into the item); ‹ ›
 * (or Alt ← →) step to the previous and next item. The page underneath
 * keeps its state and scroll position.
 */
export function DetailSheet({ onClose, backLabel, title, actions, nav, children, className, label = 'Details' }) {
  const panelRef = useRef(null)
  const [origin] = useState(takeOrigin)
  // 'from': drawn at the item's size; 'open'; 'closing'
  const [phase, setPhase] = useState(origin ? 'from' : 'open')
  const [transform, setTransform] = useState(null)

  // Scale and shift that put the panel exactly over the item it opens from.
  const toOrigin = useCallback(() => {
    const panel = panelRef.current
    if (!panel || !origin) return null
    const box = panel.getBoundingClientRect()
    if (!box.width || !box.height) return null
    const sx = Math.max(origin.width / box.width, 0.05)
    const sy = Math.max(origin.height / box.height, 0.05)
    return `translate(${origin.left - box.left}px, ${origin.top - box.top}px) scale(${sx}, ${sy})`
  }, [origin])

  useLayoutEffect(() => {
    if (phase !== 'from') return
    const t = toOrigin()
    if (!t) { setPhase('open'); return }
    setTransform(t)
    // Two frames: paint at the item's size, then let the transition run.
    let raf2
    const raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(() => { setPhase('open'); setTransform(null) }) })
    return () => { cancelAnimationFrame(raf1); if (raf2) cancelAnimationFrame(raf2) }
  }, [phase, toOrigin])

  const closingRef = useRef(false)
  const close = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    const t = toOrigin()
    setPhase('closing')
    if (t) setTransform(t)
    setTimeout(() => onClose?.(), CLOSE_MS)
  }, [onClose, toOrigin])

  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented) return
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))
      // A Radix popover or select handles its own Esc first.
      if (e.key === 'Escape' && !document.querySelector('[data-radix-popper-content-wrapper], [role="listbox"], [role="menu"], [role="dialog"][data-state="open"], [role="alertdialog"]')) {
        if (typing) { e.target.blur(); return }
        close()
        return
      }
      if (typing || !nav) return
      if (e.key === 'ArrowLeft' && e.altKey && nav.hasPrev) nav.onPrev?.()
      if (e.key === 'ArrowRight' && e.altKey && nav.hasNext) nav.onNext?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close, nav])

  // The page underneath stops scrolling while the sheet is open.
  useEffect(() => {
    const el = document.documentElement
    const prev = el.style.overflow
    el.style.overflow = 'hidden'
    return () => { el.style.overflow = prev }
  }, [])

  const open = phase === 'open'
  const sheet = (
    <div className="fixed inset-0 z-[45] print:hidden">
      {/* The page stays visible behind; a click on it closes the overlay. */}
      <div
        aria-hidden="true"
        onClick={close}
        className="absolute inset-0 bg-ink/40"
        style={{ opacity: open ? 1 : 0, transition: `opacity ${phase === 'closing' ? CLOSE_MS : OPEN_MS}ms ease` }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="absolute left-[5vw] top-[5vh] flex h-[90vh] w-[90vw] flex-col overflow-hidden rounded-3xl bg-sage shadow-2xl shadow-ink/30"
        style={{
          transform: transform || 'none',
          transformOrigin: 'top left',
          transition: phase === 'from' ? 'none' : `transform ${phase === 'closing' ? CLOSE_MS : OPEN_MS}ms ${EASE}, opacity ${CLOSE_MS}ms ease`,
          opacity: phase === 'closing' && !transform ? 0 : 1,
        }}
      >
        <div
          className="flex min-h-0 flex-1 flex-col"
          style={{ opacity: open ? 1 : 0, transition: `opacity ${open ? 180 : 100}ms ease ${open ? 90 : 0}ms` }}
        >
          <div className="shrink-0 border-b border-sage-line bg-sage/95 backdrop-blur">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
              {nav && (
                <div className="flex items-center gap-1 text-xs text-ink-faint">
                  <button type="button" onClick={nav.onPrev} disabled={!nav.hasPrev} className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent" title="Previous (Alt ←)" aria-label="Previous"><ChevronLeft size={16} /></button>
                  {nav.position && <span className="tabular-nums">{nav.position}</span>}
                  <button type="button" onClick={nav.onNext} disabled={!nav.hasNext} className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent" title="Next (Alt →)" aria-label="Next"><ChevronRight size={16} /></button>
                </div>
              )}
              {(title || backLabel) && <div className="min-w-0 flex-1 truncate text-sm text-ink-faint">{title || backLabel}</div>}
              <div className="ml-auto flex items-center gap-2">
                {actions}
                <button
                  type="button"
                  onClick={close}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-ink/80"
                  title="Close (Esc)"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className={cn('mx-auto max-w-[96rem] px-4 py-6 sm:px-6 sm:py-8', className)}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return createPortal(sheet, getPortalContainer() || document.body)
}

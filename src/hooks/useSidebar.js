import { useCallback, useSyncExternalStore } from 'react'

// Whether the desktop sidebar is collapsed to its icon rail. Remembered per
// browser, like the beta switch; open by default. Small screens always use
// the slide-in drawer instead.

const KEY = 'distl.sidebar.collapsed'
const EVENT = 'distl:sidebar'

function read() {
  try { return localStorage.getItem(KEY) === '1' } catch { return false }
}

function write(on) {
  try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY) } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(cb) {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

export function useSidebar() {
  const collapsed = useSyncExternalStore(subscribe, read, () => false)
  const setCollapsed = useCallback(on => write(!!on), [])
  const toggle = useCallback(() => write(!read()), [])
  return { collapsed, setCollapsed, toggle }
}

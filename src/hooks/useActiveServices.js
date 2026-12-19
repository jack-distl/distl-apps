import { useEffect, useState } from 'react'
import { fetchBlueprintSummaries } from './useBlueprint'
import { fetchAllClientRetainers } from './useClientRetainers'
import { fetchPlanSummaries } from './useServicePlans'
import { mockClientRetainers } from '../lib/mockData'

// What each client has running, for the client tabs, the sidebar and the
// Clients page: the services green or amber on their Blueprint, their
// retainers, and the plans that exist. One fetch for every client, shared,
// and refetched after an edit to any board.

const EVENT = 'distl:active-services'
let cache = null
let inflight = null
let stale = false

async function load() {
  const [summaries, retainers, plans] = await Promise.all([
    fetchBlueprintSummaries().catch(() => null),
    fetchAllClientRetainers().catch(() => null),
    fetchPlanSummaries().catch(() => null),
  ])
  const retainersBy = retainers || mockClientRetainers || {}
  const ids = new Set([...Object.keys(summaries || {}), ...Object.keys(retainersBy), ...Object.keys(plans || {})])
  const out = {}
  for (const id of ids) {
    const s = summaries?.[id]
    out[id] = {
      hasBoard: !!s,
      active: new Set(s?.active || []),
      elements: s?.summary?.total || 0,
      summary: s?.summary || null,
      retainers: retainersBy[id] || {},
      plans: plans?.[id] || {},
    }
  }
  return out
}

function fetchOnce() {
  if (cache && !stale) return Promise.resolve(cache)
  if (!inflight) {
    stale = false
    inflight = load()
      .then(data => { cache = data; return data })
      .catch(err => { console.error('Active services error:', err); return cache || {} })
      .finally(() => { inflight = null })
  }
  return inflight
}

let invalidateTimer = null
/** A board, a plan or a retainer changed: refetch (debounced) and tell every listener. */
export function invalidateActiveServices() {
  if (typeof window === 'undefined') return
  stale = true
  clearTimeout(invalidateTimer)
  invalidateTimer = setTimeout(() => {
    fetchOnce().then(() => window.dispatchEvent(new Event(EVENT)))
  }, 800)
}

const EMPTY = { hasBoard: false, active: new Set(), elements: 0, summary: null, retainers: {}, plans: {} }

/** { loaded, forClient(id) → { hasBoard, active: Set<serviceKey>, elements, summary, retainers, plans } } */
export function useActiveServices() {
  const [data, setData] = useState(cache)
  useEffect(() => {
    let live = true
    const refresh = () => fetchOnce().then(d => { if (live) setData(d) })
    refresh()
    window.addEventListener(EVENT, refresh)
    return () => { live = false; window.removeEventListener(EVENT, refresh) }
  }, [])
  return {
    loaded: !!data,
    forClient: id => (data && id && data[id]) || EMPTY,
  }
}

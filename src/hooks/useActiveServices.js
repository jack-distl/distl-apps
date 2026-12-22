import { useEffect, useState } from 'react'
import { fetchBlueprintSummaries } from './useBlueprint'
import { fetchAllClientRetainers } from './useClientRetainers'
import { fetchPlanSummaries } from './useServicePlans'
import { mockClientRetainers } from '../lib/mockData'
import { supabase } from '../lib/supabase'
import { fetchAllRows } from '../lib/fetchAll'

// What each client has running, for the client tabs, the sidebar and the
// Clients page: the services green or amber on their Blueprint, their
// retainers, the plans that exist, and whether they have an SEO plan period,
// a sitemap or a Customer journey (so empty tabs can stay hidden). One fetch for every client,
// shared, and refetched after an edit to any board.

const EVENT = 'distl:active-services'
const NO_TOOLS = { seo_plan: false, sitemap: false, journey: false }
let cache = null
let inflight = null
let stale = false

/** { clientId: { seo_plan, sitemap, journey } }, or null without a database (every tab shows). */
async function fetchToolPresence() {
  if (!supabase) return null
  const [periods, sitemaps, audiences] = await Promise.all([
    fetchAllRows('okr_periods', 'client_id'),
    fetchAllRows('sitemaps', 'client_id'),
    // Its tab staying hidden is better than every tab showing when this one can't be read
    fetchAllRows('journey_audiences', 'client_id').catch(err => { console.error('Customer journey presence error:', err); return [] }),
  ])
  const out = {}
  for (const r of periods) (out[r.client_id] ||= {}).seo_plan = true
  for (const r of sitemaps) (out[r.client_id] ||= {}).sitemap = true
  for (const r of audiences) (out[r.client_id] ||= {}).journey = true
  return out
}

async function load() {
  const [summaries, retainers, plans, presence] = await Promise.all([
    fetchBlueprintSummaries().catch(() => null),
    fetchAllClientRetainers().catch(() => null),
    fetchPlanSummaries().catch(() => null),
    fetchToolPresence().catch(err => { console.error('Tool presence error:', err); return null }),
  ])
  const retainersBy = retainers || mockClientRetainers || {}
  const ids = new Set([...Object.keys(summaries || {}), ...Object.keys(retainersBy), ...Object.keys(plans || {}), ...Object.keys(presence || {})])
  const out = {}
  // Without the presence check (no database, or it failed) every tab shows, as before
  out[ALL] = presence ? { ...NO_TOOLS } : undefined
  for (const id of ids) {
    const s = summaries?.[id]
    out[id] = {
      hasBoard: !!s,
      active: new Set(s?.active || []),
      elements: s?.summary?.total || 0,
      goal: s?.goal || '',
      summary: s?.summary || null,
      retainers: retainersBy[id] || {},
      plans: plans?.[id] || {},
      tools: presence ? { ...NO_TOOLS, ...presence[id] } : undefined,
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

const ALL = '__tools'
// tools: null means still loading (only the fixed tabs show until it lands)
const EMPTY = { hasBoard: false, active: new Set(), elements: 0, goal: '', summary: null, retainers: {}, plans: {}, tools: null }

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
    forClient: id => {
      if (!data) return EMPTY
      return (id && data[id]) || { ...EMPTY, tools: data[ALL] }
    },
  }
}

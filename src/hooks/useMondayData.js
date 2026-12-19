import { useState, useCallback } from 'react'
import { SCOPE_OPTIONS } from '../lib/taskLibrary'
import { apiFetch } from '../lib/apiFetch'

// ─── Hook: list active client items from a service's Monday board ───
// Fetched lazily (on demand) since it hits the live Monday API. The SEO
// board when no service is named.

export function useMondayClientItems(service = 'seo') {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchItems = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/monday/clients?service=${encodeURIComponent(service)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load Monday clients')
      setItems(data.items || [])
    } catch (err) {
      console.error('useMondayClientItems error:', err)
      setError(err.message || 'Failed to load Monday clients')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [service])

  return { items, loading, error, fetchItems }
}

// ─── Hook: list active Monday staff for the AM / SEO pickers ────

export function useMondayStaff() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch('/api/monday/users')
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || `Failed to load Monday staff (HTTP ${res.status})`)
      setUsers(data?.users || [])
    } catch (err) {
      console.error('useMondayStaff error:', err)
      setError(err.message || 'Failed to load Monday staff')
      setUsers([])
    } finally {
      setLoading(false)
    }
  }, [])

  return { users, loading, error, fetchUsers }
}

// ─── Push a period's tasks to Monday as subitems ───────────────
// `service` picks the board (SEO when left out); `specialistPersonId` is the
// SEO specialist on the SEO board and the service's specialist elsewhere.

export async function pushPeriodToMonday({ service = 'seo', parentItemId, period, tasks, amPersonId, seoPersonId, specialistPersonId }) {
  const res = await apiFetch('/api/monday/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service, parentItemId, period, tasks, amPersonId, specialistPersonId: specialistPersonId || seoPersonId }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Push to Monday failed')
  return data
}

// ─── Helpers ───────────────────────────────────────────────────

// Total estimated effort for a key result (AM + SEO hours).
export function estHoursFor(kr) {
  return (Number(kr.amHours) || 0) + (Number(kr.seoHours) || 0)
}

// Objective label matching the original export: "Title — ScopeLabel: detail" (or just title).
export function objectiveLabel(obj) {
  const scopeLabel = SCOPE_OPTIONS.find(s => s.id === obj.scope)?.label
  const detail = (obj.scopeDetail || '').trim()
  return detail && scopeLabel ? `${obj.title} — ${scopeLabel}: ${detail}` : obj.title
}

// Flatten a period's objectives → key results into an ordered task list for the push endpoint.
// Subitem name keeps the original convention: "Abbreviation - Key Result - X of X".
// The objective is pushed separately into the "Objective" column.
export function buildMondayTasks(period, abbreviation = '') {
  if (!period) return []
  const tasks = []
  for (const obj of period.objectives) {
    const total = obj.keyResults.length
    const label = objectiveLabel(obj)
    obj.keyResults.forEach((kr, i) => {
      const krName = kr.description ? `${kr.task} — ${kr.description}` : kr.task
      const prefix = abbreviation ? `${abbreviation} - ` : ''
      tasks.push({
        name: `${prefix}${krName} - ${i + 1} of ${total}`,
        objectiveTitle: label,
        // Posted as an update on the subitem so the specialist has the brief
        description: kr.description || '',
        internalNotes: kr.internalNotes || '',
        hours: estHoursFor(kr),
        amHours: Number(kr.amHours) || 0,
        seoHours: Number(kr.seoHours) || 0,
        sortIndex: tasks.length,
      })
    })
  }
  return tasks
}

// Fuzzy-match a Monday parent item to the app client, so the picker can default-select.
// Dependency-free scorer: normalise, then exact > startsWith > includes > token overlap.
export function matchClientItem(items, client) {
  if (!items?.length || !client) return null

  const candidates = [client.name, client.abbreviation].filter(Boolean).map(normalise)
  let best = null
  let bestScore = 0

  for (const item of items) {
    const target = normalise(item.name)
    let score = 0
    for (const cand of candidates) {
      if (!cand) continue
      if (target === cand) score = Math.max(score, 100)
      else if (target.startsWith(cand) || cand.startsWith(target)) score = Math.max(score, 80)
      else if (target.includes(cand) || cand.includes(target)) score = Math.max(score, 60)
      else score = Math.max(score, tokenOverlap(target, cand))
    }
    if (score > bestScore) {
      bestScore = score
      best = item
    }
  }

  // Require a meaningful match before defaulting.
  return bestScore >= 40 ? best : null
}

function normalise(str) {
  return String(str)
    .toLowerCase()
    .replace(/\b(pty|ltd|inc|llc|the|group|co)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function tokenOverlap(a, b) {
  const at = new Set(a.split(' ').filter(Boolean))
  const bt = b.split(' ').filter(Boolean)
  if (!bt.length || !at.size) return 0
  const hits = bt.filter(t => at.has(t)).length
  return Math.round((hits / bt.length) * 50) // caps below the includes tier
}

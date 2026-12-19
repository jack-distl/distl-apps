import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { actorFields } from '../lib/blueprint'
import { currentPages } from './useProcesses'
import { newChecklistRow, checklistProgress } from '../lib/checklists'

// A client's onboarding checklists (client_checklists, migration 029).
// Without the database (local mock data) they live in memory for the visit.

const EVENT = 'distl:checklists'
const memory = {} // clientId: rows, when there's no database

const newestFirst = (a, b) => String(b.created_at).localeCompare(String(a.created_at))

/**
 * Start a checklist for a client. Used from Add a client (kind 'onboarding')
 * and the + on the client tabs (kind 'service'), as well as the Overview.
 * `pages` defaults to the process pages as saved (edits included).
 */
export async function startChecklist(clientId, kind, services, pages) {
  if (!pages) pages = await currentPages()
  const actor = { name: actorFields().actor_name }
  const row = newChecklistRow({ id: crypto.randomUUID(), clientId, kind, services, pages, actor })
  if (!supabase) {
    memory[clientId] = [{ ...row, created_at: new Date().toISOString() }, ...(memory[clientId] || [])]
  } else {
    const { error } = await supabase.from('client_checklists').insert(row)
    if (error) throw new Error(error.message)
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: clientId }))
  return row
}

/** { checklists, loading, error, toggle(id, itemId), remove(id), start(kind, services, pages) } */
export function useClientChecklists(clientId) {
  const [checklists, setChecklists] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchRows = useCallback(async () => {
    if (!clientId) return
    if (!supabase) { setChecklists([...(memory[clientId] || [])]); setLoading(false); return }
    const { data, error: err } = await supabase.from('client_checklists').select('*').eq('client_id', clientId)
    if (err) { setError(err.message); setLoading(false); return }
    setChecklists((data || []).sort(newestFirst))
    setError(null)
    setLoading(false)
  }, [clientId])

  useEffect(() => {
    fetchRows()
    const onChange = e => { if (!e.detail || e.detail === clientId) fetchRows() }
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [clientId, fetchRows])

  const write = useCallback(async (id, patch) => {
    setChecklists(list => list.map(c => (c.id === id ? { ...c, ...patch } : c)))
    if (!supabase) {
      memory[clientId] = (memory[clientId] || []).map(c => (c.id === id ? { ...c, ...patch } : c))
      return
    }
    const { error: err } = await supabase.from('client_checklists').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
    if (err) { setError(err.message); fetchRows() }
  }, [clientId, fetchRows])

  const toggle = useCallback((id, itemId) => {
    const row = checklists.find(c => c.id === id)
    if (!row) return
    const ticks = { ...(row.ticks || {}) }
    if (ticks[itemId]) delete ticks[itemId]
    else ticks[itemId] = { by: actorFields().actor_name, at: new Date().toISOString() }
    const { complete } = checklistProgress({ ...row, ticks })
    write(id, { ticks, completed_at: complete ? (row.completed_at || new Date().toISOString()) : null })
  }, [checklists, write])

  // Tick (on) or untick every item in a list in one go, for a whole section.
  // Ticks already there keep who ticked them and when.
  const setMany = useCallback((id, itemIds, on) => {
    const row = checklists.find(c => c.id === id)
    if (!row) return
    const ticks = { ...(row.ticks || {}) }
    const stamp = { by: actorFields().actor_name, at: new Date().toISOString() }
    for (const itemId of itemIds) {
      if (on && !ticks[itemId]) ticks[itemId] = stamp
      if (!on) delete ticks[itemId]
    }
    const { complete } = checklistProgress({ ...row, ticks })
    write(id, { ticks, completed_at: complete ? (row.completed_at || new Date().toISOString()) : null })
  }, [checklists, write])

  const remove = useCallback(async id => {
    setChecklists(list => list.filter(c => c.id !== id))
    if (!supabase) { memory[clientId] = (memory[clientId] || []).filter(c => c.id !== id); return }
    const { error: err } = await supabase.from('client_checklists').delete().eq('id', id)
    if (err) { setError(err.message); fetchRows() }
  }, [clientId, fetchRows])

  const start = useCallback((kind, services, pages) => startChecklist(clientId, kind, services, pages), [clientId])

  return { checklists, loading, error, toggle, setMany, remove, start }
}

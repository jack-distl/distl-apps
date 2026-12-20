import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { actorFields } from '../lib/blueprint'
import { snapshotToken } from '../lib/clientSnapshot'

// A client's snapshot links (client_snapshots, migration 031). Without the
// database (local mock data) they live in memory for the visit.

const memory = {} // clientId: rows, when there's no database

/** { links, loading, error, make(data), turnOff(id) }, newest first. */
export function useClientSnapshots(clientId) {
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    if (!clientId) return
    if (!supabase) { setLinks([...(memory[clientId] || [])]); setLoading(false); return }
    const { data, error: err } = await supabase
      .from('client_snapshots')
      .select('id, token, created_by, created_at, revoked_at, last_opened_at, open_count')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
    setError(err ? err.message : null)
    setLinks(data || [])
    setLoading(false)
  }, [clientId])

  useEffect(() => { load() }, [load])

  const make = useCallback(async data => {
    const row = { id: crypto.randomUUID(), token: snapshotToken(), client_id: clientId, data, created_by: actorFields().actor_name || null }
    if (!supabase) {
      memory[clientId] = [{ ...row, created_at: new Date().toISOString(), revoked_at: null, open_count: 0 }, ...(memory[clientId] || [])]
    } else {
      const { error: err } = await supabase.from('client_snapshots').insert(row)
      if (err) { setError(err.message); throw new Error(err.message) }
    }
    await load()
    return row
  }, [clientId, load])

  const turnOff = useCallback(async id => {
    const revoked_at = new Date().toISOString()
    if (!supabase) {
      memory[clientId] = (memory[clientId] || []).map(l => (l.id === id ? { ...l, revoked_at } : l))
    } else {
      const { error: err } = await supabase.from('client_snapshots').update({ revoked_at }).eq('id', id)
      if (err) { setError(err.message); return }
    }
    await load()
  }, [clientId, load])

  return { links, loading, error, make, turnOff }
}

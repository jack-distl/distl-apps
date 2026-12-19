import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { actorFields } from '../lib/blueprint'
import { PROCESS_PAGES, mergeProcessPage } from '../lib/processLibrary'

// The process pages as the app shows them: the shipped pages with any saved
// edits (process_pages, migration 029) laid over. Loaded once and shared;
// a save or reset updates every screen showing them.

const EVENT = 'distl:processes'
let saved = null // { key: row }
let loading = null

async function fetchSaved() {
  if (!supabase) return {}
  const { data, error } = await supabase.from('process_pages').select('*')
  if (error) return {} // table not there yet, or offline: the shipped pages stand
  return Object.fromEntries((data || []).map(r => [r.key, r]))
}

function load(force = false) {
  if (!force && saved) return Promise.resolve(saved)
  if (!force && loading) return loading
  loading = fetchSaved().then(rows => { saved = rows; loading = null; return rows })
  return loading
}

const merged = rows => PROCESS_PAGES.map(p => mergeProcessPage(p, rows?.[p.key]))

/** The pages as they stand now (shipped, with any saved edits loaded so far). */
export async function currentPages() {
  return merged(await load())
}

/** { pages, loading, savePage(key, { title, sections }), resetPage(key) } */
export function useProcesses() {
  const [rows, setRows] = useState(saved)
  useEffect(() => {
    let live = true
    const refresh = () => load().then(r => { if (live) setRows({ ...r }) })
    refresh()
    window.addEventListener(EVENT, refresh)
    return () => { live = false; window.removeEventListener(EVENT, refresh) }
  }, [])

  const savePage = useCallback(async (key, { title, sections }) => {
    if (!supabase) throw new Error('Saving needs the database')
    const row = { key, title, sections, updated_by_name: actorFields().actor_name, updated_at: new Date().toISOString() }
    const { error } = await supabase.from('process_pages').upsert(row, { onConflict: 'key' })
    if (error) throw new Error(error.message)
    saved = { ...(saved || {}), [key]: row }
    window.dispatchEvent(new Event(EVENT))
  }, [])

  const resetPage = useCallback(async key => {
    if (!supabase) return
    const { error } = await supabase.from('process_pages').delete().eq('key', key)
    if (error) throw new Error(error.message)
    const next = { ...(saved || {}) }
    delete next[key]
    saved = next
    window.dispatchEvent(new Event(EVENT))
  }, [])

  return { pages: merged(rows), loading: rows == null, savePage, resetPage }
}

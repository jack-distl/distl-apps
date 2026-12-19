// Loading and saving the Settings lists (platform_settings, migration 027).
//
// Every module resolves its lists when it is first imported, so main.jsx
// awaits loadPlatformSettings() before importing the app. Before anyone has
// signed in the table cannot be read, so the last lists seen are kept in
// localStorage and used instead; once signed in, AccessProvider calls
// refreshPlatformSettings(), which reloads the page if the lists changed.

import { supabase } from './supabase'
import { setPlatformLists, platformLists } from './platform'

const CACHE_KEY = 'distl.lists'

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {} } catch { return {} }
}

function writeCache(lists) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(lists)) } catch { /* private mode */ }
}

async function fetchLists() {
  if (!supabase) return null
  const { data, error } = await supabase.from('platform_settings').select('setting_key, value')
  if (error) return null
  return Object.fromEntries((data || []).filter(r => r.value != null).map(r => [r.setting_key, r.value]))
}

/** Before the app loads: the cached lists, then the saved ones if a session exists. */
export async function loadPlatformSettings() {
  setPlatformLists(readCache())
  if (!supabase) return
  try {
    const { data } = await supabase.auth.getSession()
    if (!data?.session) return
    const lists = await fetchLists()
    if (lists) { setPlatformLists(lists, true); writeCache(lists) }
  } catch { /* offline: the cache stands */ }
}

/** After signing in: fetch the lists and reload if they differ from what the app was built with. */
export async function refreshPlatformSettings() {
  const lists = await fetchLists()
  if (!lists) return
  const changed = JSON.stringify(lists) !== JSON.stringify(platformLists())
  writeCache(lists)
  setPlatformLists(lists, true)
  if (changed) window.location.reload()
}

/** Save one list (null resets it to the defaults). Admins only; RLS refuses anyone else. */
export async function savePlatformList(id, value, actor = null) {
  if (value == null) {
    const { error } = await supabase.from('platform_settings').delete().eq('setting_key', id)
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase.from('platform_settings').upsert(
      { setting_key: id, value, actor_id: actor?.id || null, actor_name: actor?.name || null },
      { onConflict: 'setting_key' },
    )
    if (error) throw new Error(error.message)
  }
  const next = { ...platformLists() }
  if (value == null) delete next[id]
  else next[id] = value
  writeCache(next)
}

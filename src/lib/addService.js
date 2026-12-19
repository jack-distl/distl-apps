// Add a service to a client from the tab row: it goes on their Blueprint
// as running (On track), so its plan tab appears (lib/clientTools.js reads
// running services off the board). The item comes from the Blueprint
// library; if the board already has one for the service, that item is
// switched to On track instead of adding a second. Logged in the journey
// like any change made on the board.

import { supabase } from './supabase'
import { generateId } from './constants'
import { ACTIVE_STATUSES, elementServices, logEntry, newElementFromLibrary, newBespokeElement } from './blueprint'
import { LIBRARY } from './blueprintLibrary'

const ok = ({ data, error }) => {
  if (error) throw new Error(error.message)
  return data
}

/** Returns the element now running the service. */
export async function addServiceToBlueprint(client, serviceKey, label = serviceKey) {
  if (!supabase) throw new Error('Adding a service needs the database')

  let board = ok(await supabase.from('blueprints').select('id').eq('client_id', client.id).maybeSingle())
  if (!board) {
    board = ok(await supabase.from('blueprints').insert({ id: generateId(), client_id: client.id, template_id: null, goal: '', summary: '' }).select('id').single())
    ok(await supabase.from('blueprint_log').insert(logEntry(board.id, 'created')))
  }

  const elements = ok(await supabase.from('blueprint_elements').select('*').eq('blueprint_id', board.id))
  const existing = elements.find(el => elementServices(el).includes(serviceKey))
  if (existing) {
    if (!ACTIVE_STATUSES.includes(existing.status)) {
      ok(await supabase.from('blueprint_elements').update({ status: 'green' }).eq('id', existing.id))
      ok(await supabase.from('blueprint_log').insert(logEntry(board.id, 'status', { element: existing, from: existing.status, to: 'green' })))
    }
    return { ...existing, status: 'green' }
  }

  const library = ok(await supabase.from('blueprint_library').select('*').order('sort_order'))
  const lib = [...(library || []), ...LIBRARY].find(l => elementServices(l).includes(serviceKey))
  const domain = lib?.domain || 'be_there'
  const inDomain = elements.filter(el => el.domain === domain)
  const sortOrder = inDomain.length ? Math.max(...inDomain.map(el => el.sort_order ?? 0)) + 1 : 0
  const row = lib
    ? newElementFromLibrary({ ...lib, id: library?.includes(lib) ? lib.id : null }, board.id, sortOrder, { status: 'green' })
    : { ...newBespokeElement(board.id, domain, label, sortOrder, { service: serviceKey }), status: 'green' }
  ok(await supabase.from('blueprint_elements').insert(row))
  ok(await supabase.from('blueprint_log').insert(logEntry(board.id, 'added', { element: row })))
  return row
}

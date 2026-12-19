// Put the Example back as shipped (lib/exampleClient.js), after a demo.
// Same steps as the WordPress build's Distl_Platform_Example::install:
// delete the Example's client row (its tools cascade with it) and any of
// the shipped rows still left, point its Blueprint at this library and
// starting point by title and name, then write every table, parents first.
// Admins only in the UI; nothing else is touched.

import { supabase } from './supabase'
import { exampleClient } from './exampleClient'

const CHUNK = 200

export async function resetExample() {
  if (!supabase) throw new Error('Not connected to the database')
  const data = exampleClient()
  const fail = (what, error) => { throw new Error(`${what}: ${error.message}`) }

  let { error } = await supabase.from('clients').delete().eq('id', data.client_id)
  if (error) fail('The old Example could not be removed', error)
  for (const t of [...data.tables].reverse()) {
    const ids = t.rows.map(r => r.id)
    for (let i = 0; i < ids.length; i += CHUNK) {
      ;({ error } = await supabase.from(t.table).delete().in('id', ids.slice(i, i + CHUNK)))
      if (error) fail(`The old Example could not be removed from ${t.table}`, error)
    }
  }

  const [{ data: library }, { data: templates }] = await Promise.all([
    supabase.from('blueprint_library').select('id, title').order('sort_order'),
    supabase.from('blueprint_templates').select('id, name'),
  ])
  const byTitle = {}
  for (const row of library || []) if (!(row.title in byTitle)) byTitle[row.title] = row.id
  const templateId = (templates || []).find(t => t.name === data.starting_point)?.id || null
  const titles = data.library_titles || {}

  let written = 0
  for (const t of data.tables) {
    let rows = t.rows
    if (t.table === 'blueprint_elements') rows = rows.map(r => ({ ...r, library_id: byTitle[titles[r.id] || r.title] || null }))
    if (t.table === 'blueprints') rows = rows.map(r => ({ ...r, template_id: templateId }))
    for (let i = 0; i < rows.length; i += CHUNK) {
      ;({ error } = await supabase.from(t.table).insert(rows.slice(i, i + CHUNK)))
      if (error) fail(`The Example could not be written to ${t.table}`, error)
      written += Math.min(CHUNK, rows.length - i)
    }
  }
  return written
}

import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { generateId } from '../lib/constants'
import { nextSortOrder, elementKind } from '../lib/blueprint'
import { mockLibrary, mockTemplates, mockTemplateElements } from '../lib/mockBlueprints'

const TEXT_FIELDS = new Set(['title', 'what', 'why', 'includes', 'name', 'description'])

/**
 * The backend library: every element Distl can put on a board, grouped by
 * column, and the starting points (templates) that pre-load a selection.
 * Edits here never touch a client's board; boards keep their own copies.
 *
 * Local state is patched first; text edits are debounced per row, everything
 * else writes straight away. `kind` is never edited: a change of services
 * writes the kind derived from them. Outside WordPress the mock library is edited in
 * memory so `pnpm dev` behaves.
 */
export function useBlueprintLibrary() {
  const [library, setLibrary] = useState([])
  const [templates, setTemplates] = useState([])
  const [templateElements, setTemplateElements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const pending = useRef(new Map())
  const timer = useRef(null)

  const fetchAll = useCallback(async () => {
    if (!supabase) {
      setLibrary([...mockLibrary])
      setTemplates([...mockTemplates])
      setTemplateElements([...mockTemplateElements])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [l, t, te] = await Promise.all([
        supabase.from('blueprint_library').select('*').order('sort_order'),
        supabase.from('blueprint_templates').select('*').order('sort_order'),
        supabase.from('blueprint_template_elements').select('*').order('sort_order'),
      ])
      for (const r of [l, t, te]) if (r.error) throw r.error
      setLibrary(l.data || [])
      setTemplates(t.data || [])
      setTemplateElements(te.data || [])
    } catch (err) {
      console.error('useBlueprintLibrary load error:', err)
      setError('Failed to load the library.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  const write = useCallback(async (fn) => {
    if (!supabase) return true
    const { error: err } = await fn()
    if (err) {
      console.error('Library save error:', err)
      setError(err.message || 'Failed to save.')
      await fetchAll()
      return false
    }
    return true
  }, [fetchAll])

  const flush = useCallback(async () => {
    const batch = [...pending.current.values()]
    pending.current.clear()
    for (const w of batch) await write(() => supabase.from(w.table).update(w.fields).eq('id', w.id))
  }, [write])

  const queue = useCallback((table, id, fields) => {
    if (!supabase) return
    const key = `${table}:${id}`
    const cur = pending.current.get(key)
    pending.current.set(key, { table, id, fields: { ...(cur?.fields || {}), ...fields } })
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 900)
  }, [flush])

  useEffect(() => () => { clearTimeout(timer.current); if (pending.current.size) flush() }, [flush])

  const mirror = (list, store) => { store.length = 0; store.push(...list) }

  // ─── Elements ─────────────────────────────────────────────
  const createElement = useCallback(async (fields) => {
    const row = {
      id: generateId(),
      domain: fields.domain,
      service: null,
      title: 'New item',
      what: '', why: '', includes: '',
      impact: 'medium',
      tags: [],
      sort_order: nextSortOrder(library, fields.domain),
      is_active: true,
      ...fields,
    }
    row.kind = elementKind(row)
    setLibrary(prev => { const next = [...prev, row]; if (!supabase) mirror(next, mockLibrary); return next })
    await write(() => supabase.from('blueprint_library').insert(row))
    return row
  }, [library, write])

  const updateElement = useCallback((id, fields) => {
    if ('service' in fields) fields = { ...fields, kind: elementKind({ service: fields.service }) }
    setLibrary(prev => { const next = prev.map(e => (e.id === id ? { ...e, ...fields } : e)); if (!supabase) mirror(next, mockLibrary); return next })
    if (!supabase) return
    if (Object.keys(fields).every(k => TEXT_FIELDS.has(k))) queue('blueprint_library', id, fields)
    else write(() => supabase.from('blueprint_library').update(fields).eq('id', id))
  }, [queue, write])

  const setElementActive = useCallback((id, isActive) => updateElement(id, { is_active: !!isActive }), [updateElement])

  const deleteElement = useCallback(async (id) => {
    setLibrary(prev => { const next = prev.filter(e => e.id !== id); if (!supabase) mirror(next, mockLibrary); return next })
    setTemplateElements(prev => { const next = prev.filter(te => te.library_id !== id); if (!supabase) mirror(next, mockTemplateElements); return next })
    await write(() => supabase.from('blueprint_library').delete().eq('id', id))
  }, [write])

  /** Put a column's elements in this order. */
  const reorderElements = useCallback((orderedIds) => {
    const order = new Map(orderedIds.map((id, i) => [id, i]))
    setLibrary(prev => { const next = prev.map(e => (order.has(e.id) ? { ...e, sort_order: order.get(e.id) } : e)); if (!supabase) mirror(next, mockLibrary); return next })
    for (const [id, i] of order) queue('blueprint_library', id, { sort_order: i })
  }, [queue])

  // ─── Starting points ──────────────────────────────────────
  const createTemplate = useCallback(async ({ name, description = '' }) => {
    const row = { id: generateId(), name, description, sort_order: templates.length, is_active: true }
    setTemplates(prev => { const next = [...prev, row]; if (!supabase) mirror(next, mockTemplates); return next })
    await write(() => supabase.from('blueprint_templates').insert(row))
    return row
  }, [templates.length, write])

  const updateTemplate = useCallback((id, fields) => {
    setTemplates(prev => { const next = prev.map(t => (t.id === id ? { ...t, ...fields } : t)); if (!supabase) mirror(next, mockTemplates); return next })
    if (!supabase) return
    if (Object.keys(fields).every(k => TEXT_FIELDS.has(k))) queue('blueprint_templates', id, fields)
    else write(() => supabase.from('blueprint_templates').update(fields).eq('id', id))
  }, [queue, write])

  const deleteTemplate = useCallback(async (id) => {
    setTemplates(prev => { const next = prev.filter(t => t.id !== id); if (!supabase) mirror(next, mockTemplates); return next })
    setTemplateElements(prev => { const next = prev.filter(te => te.template_id !== id); if (!supabase) mirror(next, mockTemplateElements); return next })
    await write(() => supabase.from('blueprint_templates').delete().eq('id', id))
  }, [write])

  /**
   * Replace a starting point's selection. `entries` is ordered:
   * [{ library_id, default_status, default_next_up }]. Written as a diff:
   * removed rows deleted, the rest upserted on (template_id, library_id).
   */
  const setTemplateSelection = useCallback(async (templateId, entries) => {
    const existing = templateElements.filter(te => te.template_id === templateId)
    const keep = new Set(entries.map(e => e.library_id))
    const removed = existing.filter(te => !keep.has(te.library_id)).map(te => te.id)
    const rows = entries.map((e, i) => {
      const prev = existing.find(te => te.library_id === e.library_id)
      return {
        id: prev?.id || generateId(),
        template_id: templateId,
        library_id: e.library_id,
        default_status: e.default_status || 'grey',
        default_next_up: !!e.default_next_up,
        sort_order: i,
      }
    })
    setTemplateElements(prev => {
      const next = [...prev.filter(te => te.template_id !== templateId), ...rows]
      if (!supabase) mirror(next, mockTemplateElements)
      return next
    })
    if (!supabase) return
    if (removed.length) await write(() => supabase.from('blueprint_template_elements').delete().in('id', removed))
    if (rows.length) await write(() => supabase.from('blueprint_template_elements').upsert(rows, { onConflict: 'template_id,library_id' }))
  }, [templateElements, write])

  const templateEntries = useCallback((templateId) =>
    templateElements.filter(te => te.template_id === templateId).sort((a, b) => a.sort_order - b.sort_order), [templateElements])

  return {
    library,
    activeLibrary: library.filter(e => e.is_active !== false && e.is_active !== 0),
    templates,
    templateElements,
    templateEntries,
    loading,
    error,
    refetch: fetchAll,
    createElement,
    updateElement,
    setElementActive,
    deleteElement,
    reorderElements,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    setTemplateSelection,
  }
}

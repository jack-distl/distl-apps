import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { uploadVisuals, deleteAttachment } from '../lib/storage'
import { generateId } from '../lib/constants'
import {
  logEntry, newElementFromLibrary, newBespokeElement, applyTemplate, snapshotFromBoard,
  nextSortOrder, boardSummary, actorFields, activeServices, elementKind,
} from '../lib/blueprint'
import { invalidateActiveServices } from './useActiveServices'
import { mockBlueprints, mockBoardFor, mockBoardIfAny } from '../lib/mockBlueprints'

const LOG_PAGE = 500
const LOGGED_FIELDS = ['status', 'next_up', 'impact']
const SNAPSHOT_COLUMNS = 'id, blueprint_id, label, element_count, actor_id, actor_name, created_at'
const NOTE_UNDO_MS = 6000

const newestFirst = (a, b) => String(b.created_at).localeCompare(String(a.created_at))

// ─── Load ───────────────────────────────────────────────────────

/** The board a client has before anyone writes to it: nothing stored yet. */
function unsavedBoard(clientId) {
  return {
    blueprint: { id: generateId(), client_id: clientId, template_id: null, goal: '', summary: '' },
    elements: [],
    attachments: [],
    log: [],
    snapshots: [],
    notes: [],
    logComplete: true,
    persisted: false,
  }
}

/**
 * One client's board. Opening a client never writes: without a blueprints
 * row the board is empty and unsaved, and the row (with its "Blueprint
 * started." log entry) is created by the first write (ensureBoard).
 */
async function loadBoard(clientId) {
  const { data: blueprint, error: bErr } = await supabase.from('blueprints').select('*').eq('client_id', clientId).maybeSingle()
  if (bErr) throw bErr
  if (!blueprint) return unsavedBoard(clientId)
  const [el, lg, sn, nt] = await Promise.all([
    supabase.from('blueprint_elements').select('*').eq('blueprint_id', blueprint.id).order('sort_order'),
    supabase.from('blueprint_log').select('*').eq('blueprint_id', blueprint.id).order('created_at', { ascending: false }).limit(LOG_PAGE),
    supabase.from('blueprint_snapshots').select(SNAPSHOT_COLUMNS).eq('blueprint_id', blueprint.id).order('created_at', { ascending: false }),
    supabase.from('blueprint_notes').select('*').eq('blueprint_id', blueprint.id).order('created_at', { ascending: false }),
  ])
  for (const r of [el, lg, sn, nt]) if (r.error) throw r.error
  const elements = el.data || []
  const ids = elements.map(e => e.id)
  const at = ids.length
    ? await supabase.from('blueprint_attachments').select('*').in('element_id', ids).order('sort_order')
    : { data: [] }
  if (at.error) throw at.error
  return { blueprint, elements, attachments: at.data || [], log: lg.data || [], snapshots: sn.data || [], notes: nt.data || [], logComplete: (lg.data || []).length < LOG_PAGE, persisted: true }
}

/** Copy the board into the mock store (arrays copied, so state is never mutated through it). */
function mirrorMock(clientId, next) {
  const store = mockBoardIfAny(clientId)
  if (!store || !next) return
  Object.assign(store, {
    blueprint: { ...next.blueprint },
    elements: [...next.elements],
    attachments: [...next.attachments],
    log: [...next.log],
    snapshots: [...next.snapshots],
    notes: [...(next.notes || [])],
  })
}

// ─── Hook ───────────────────────────────────────────────────────

/**
 * Loads and mutates one client's Blueprint. Local state is patched first;
 * text edits are debounced per row, structural changes write straight away,
 * and every change a client should see gets a log row (written after the
 * change itself, with a client-generated id so a retry is idempotent).
 * Save status mirrors the Sitemap: idle | unsaved | saving | saved | error.
 *
 * Notes are one list: internal notes live in blueprint_notes, notes the
 * client can read are the journey log's `note` rows. `notesList` merges
 * both, newest first, each with `client` true or false.
 */
export function useBlueprint(clientId) {
  const [board, setBoard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saveStatus, setSaveStatus] = useState('idle')
  const [saveError, setSaveError] = useState(null)
  const [unsavedLog, setUnsavedLog] = useState(0)

  const boardRef = useRef(null)
  boardRef.current = board
  const persisted = useRef(false)
  const ensuring = useRef(null)
  const pending = useRef(new Map())
  const flushTimer = useRef(null)
  const inflight = useRef(0)
  const savedTimer = useRef(null)
  const pendingLog = useRef([])
  const snapshotCache = useRef(new Map())

  const fetchData = useCallback(async () => {
    if (!clientId) return
    if (!supabase) {
      const store = mockBoardIfAny(clientId)
      persisted.current = !!store
      setBoard(store
        ? { blueprint: { ...store.blueprint }, elements: [...store.elements], attachments: [...store.attachments], log: [...store.log], snapshots: [...store.snapshots], notes: [...(store.notes || [])], logComplete: true, persisted: true }
        : unsavedBoard(clientId))
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const loaded = await loadBoard(clientId)
      persisted.current = loaded.persisted
      setBoard(loaded)
    } catch (err) {
      console.error('useBlueprint load error:', err)
      setError('Failed to load the Blueprint.')
    } finally {
      setLoading(false)
    }
  }, [clientId])

  useEffect(() => { fetchData() }, [fetchData])

  // ─── Write plumbing ───────────────────────────────────────
  const markSaved = useCallback(() => {
    setSaveStatus('saved')
    setSaveError(null)
    clearTimeout(savedTimer.current)
    savedTimer.current = setTimeout(() => setSaveStatus(s => (s === 'saved' ? 'idle' : s)), 2000)
  }, [])

  const failSave = useCallback((err) => {
    console.error('Blueprint save error:', err)
    setSaveError(err?.message || 'Failed to save. Your changes may not be persisted.')
    setSaveStatus('error')
  }, [])

  /** Run one write. Returns true when it succeeded (always true in mock mode). */
  const runWrite = useCallback(async (fn) => {
    if (!supabase) return true
    inflight.current++
    setSaveStatus('saving')
    try {
      const { error: err } = await fn()
      if (err) throw err
      if (inflight.current === 1 && pending.current.size === 0) markSaved()
      return true
    } catch (err) {
      failSave(err)
      return false
    } finally {
      inflight.current--
    }
  }, [markSaved, failSave])

  const flushPending = useCallback(async () => {
    if (!supabase) { pending.current.clear(); return }
    const batch = [...pending.current.values()]
    pending.current.clear()
    for (const w of batch) await runWrite(() => supabase.from(w.table).update(w.fields).eq('id', w.id))
  }, [runWrite])

  /** Debounced field update (text edits). */
  const queueUpdate = useCallback((table, id, fields) => {
    if (!supabase) return
    const key = `${table}:${id}`
    const cur = pending.current.get(key)
    pending.current.set(key, { table, id, fields: { ...(cur?.fields || {}), ...fields } })
    setSaveStatus('unsaved')
    clearTimeout(flushTimer.current)
    flushTimer.current = setTimeout(flushPending, 1200)
  }, [flushPending])

  /** Patch local state, mirroring into the mock store outside WordPress. */
  const patch = useCallback((fn) => setBoard(prev => {
    if (!prev) return prev
    const next = fn(prev)
    if (!supabase) mirrorMock(clientId, next)
    if (next.elements !== prev.elements) invalidateActiveServices()
    return next
  }), [clientId])

  /**
   * Write log rows after the change they describe. Domain write first, log
   * second, no transaction: a failed log is retried once, then parked with a
   * visible count and flushed before the next write. A lost log row is a gap
   * in the journey, never a lost edit.
   */
  const writeLogRows = useCallback(async (entries) => {
    if (!supabase || !entries.length) return true
    const { error: err } = await supabase.from('blueprint_log').upsert(entries)
    if (!err) return true
    console.error('Blueprint log error:', err)
    await new Promise(r => setTimeout(r, 1000))
    const retry = await supabase.from('blueprint_log').upsert(entries)
    if (!retry.error) return true
    pendingLog.current.push(...entries)
    setUnsavedLog(pendingLog.current.length)
    return false
  }, [])

  const flushLog = useCallback(async () => {
    if (!pendingLog.current.length) return
    const batch = pendingLog.current.splice(0)
    setUnsavedLog(0)
    await writeLogRows(batch)
  }, [writeLogRows])

  const appendLog = useCallback((entries) => {
    const list = Array.isArray(entries) ? entries : [entries]
    if (!list.length) return Promise.resolve(true)
    patch(prev => ({ ...prev, log: [...list].reverse().concat(prev.log) }))
    if (!supabase) return Promise.resolve(true)
    return flushLog().then(() => writeLogRows(list))
  }, [patch, flushLog, writeLogRows])

  /**
   * The board's row, created on the first write: adding an item, applying a
   * starting point, the goal, Where they sit, a note or a snapshot. Looks
   * first (another tab may have made it), then inserts, and logs "Blueprint
   * started." when it did. Returns the blueprint id, or null on failure.
   */
  const ensureBoard = useCallback(async () => {
    const b = boardRef.current
    if (!b) return null
    if (persisted.current) return b.blueprint.id
    if (ensuring.current) return ensuring.current
    ensuring.current = (async () => {
      const localId = b.blueprint.id
      if (!supabase) {
        persisted.current = true
        mockBoardFor(clientId, b.blueprint)
        patch(prev => ({ ...prev, persisted: true }))
        appendLog(logEntry(localId, 'created'))
        return localId
      }
      try {
        const found = await supabase.from('blueprints').select('*').eq('client_id', clientId).maybeSingle()
        if (found.error) throw found.error
        let row = found.data
        let created = false
        if (!row) {
          const cur = boardRef.current?.blueprint || b.blueprint
          const fresh = { id: localId, client_id: clientId, template_id: null, goal: cur.goal || '', summary: cur.summary || '' }
          const ins = await supabase.from('blueprints').insert(fresh).select().single()
          if (ins.error) {
            // Lost a race with another tab: use the row it made.
            const again = await supabase.from('blueprints').select('*').eq('client_id', clientId).maybeSingle()
            if (again.error || !again.data) throw ins.error
            row = again.data
          } else {
            row = ins.data || fresh
            created = true
          }
        }
        persisted.current = true
        const id = row.id
        patch(prev => {
          const swap = x => (x.blueprint_id === localId ? { ...x, blueprint_id: id } : x)
          return {
            ...prev,
            persisted: true,
            blueprint: { ...row, goal: prev.blueprint.goal || row.goal || '', summary: prev.blueprint.summary || row.summary || '' },
            elements: prev.elements.map(swap),
            log: prev.log.map(swap),
            notes: (prev.notes || []).map(swap),
            snapshots: prev.snapshots.map(swap),
          }
        })
        if (created) appendLog(logEntry(id, 'created'))
        invalidateActiveServices()
        return id
      } catch (err) {
        failSave(err)
        return null
      }
    })()
    try { return await ensuring.current } finally { ensuring.current = null }
  }, [clientId, patch, appendLog, failSave])

  useEffect(() => () => {
    clearTimeout(flushTimer.current)
    clearTimeout(savedTimer.current)
    if (pending.current.size) flushPending()
    if (pendingLog.current.length) flushLog()
  }, [flushPending, flushLog])

  useEffect(() => {
    if (saveStatus !== 'unsaved' && saveStatus !== 'saving') return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [saveStatus])

  const retrySave = useCallback(() => { setSaveError(null); flushPending(); flushLog() }, [flushPending, flushLog])

  const bpId = board?.blueprint?.id || null

  // ─── Blueprint fields ─────────────────────────────────────
  /** The goal and Where they sit. The first edit creates the board. */
  const updateBlueprint = useCallback(async (fields) => {
    patch(b => ({ ...b, blueprint: { ...b.blueprint, ...fields } }))
    const id = await ensureBoard()
    if (id) queueUpdate('blueprints', id, fields)
  }, [patch, queueUpdate, ensureBoard])

  // ─── Items ────────────────────────────────────────────────
  const addFromLibrary = useCallback(async (libItems) => {
    const id = await ensureBoard()
    const b = boardRef.current
    if (!id || !b) return []
    const items = Array.isArray(libItems) ? libItems : [libItems]
    const working = [...b.elements]
    const rows = items.map(lib => {
      const row = newElementFromLibrary(lib, id, nextSortOrder(working, lib.domain))
      working.push(row)
      return row
    })
    patch(cur => ({ ...cur, elements: [...cur.elements, ...rows] }))
    if (await runWrite(() => supabase.from('blueprint_elements').insert(rows))) {
      appendLog(rows.map(r => logEntry(id, 'added', { element: r })))
    }
    return rows
  }, [patch, runWrite, appendLog, ensureBoard])

  const addBespoke = useCallback(async (domain, title, { service = null } = {}) => {
    const id = await ensureBoard()
    const b = boardRef.current
    if (!id || !b) return null
    const row = newBespokeElement(id, domain, title, nextSortOrder(b.elements, domain), { service })
    patch(cur => ({ ...cur, elements: [...cur.elements, row] }))
    if (await runWrite(() => supabase.from('blueprint_elements').insert(row))) {
      appendLog(logEntry(id, 'added', { element: row }))
    }
    return row
  }, [patch, runWrite, appendLog, ensureBoard])

  /**
   * Change an item. status / next_up / impact write straight away and are
   * logged; text writes debounced and unlogged, so the journey stays
   * readable. A change of services also writes the derived kind.
   */
  const updateElement = useCallback((id, fields, { immediate = false } = {}) => {
    const b = boardRef.current
    const before = b?.elements.find(e => e.id === id)
    if (!before) return
    if ('service' in fields) fields = { ...fields, kind: elementKind({ service: fields.service }) }
    const logged = LOGGED_FIELDS.filter(k => k in fields && String(fields[k]) !== String(before[k]) && !(k === 'next_up' && !!fields[k] === !!before[k]))
    patch(cur => ({ ...cur, elements: cur.elements.map(e => (e.id === id ? { ...e, ...fields } : e)) }))
    const after = { ...before, ...fields }
    if (immediate || logged.length) {
      runWrite(() => supabase.from('blueprint_elements').update(fields).eq('id', id)).then(ok => {
        if (!ok || !logged.length) return
        appendLog(logged.map(k => logEntry(b.blueprint.id, k, {
          element: after,
          from: k === 'next_up' ? (before[k] ? 1 : 0) : before[k],
          to: k === 'next_up' ? (fields[k] ? 1 : 0) : fields[k],
        })))
      })
    } else {
      queueUpdate('blueprint_elements', id, fields)
    }
  }, [patch, runWrite, queueUpdate, appendLog])

  /**
   * Drop an item into a column (its own or another) with that column now in
   * the order `orderedIds`. A new column is a new domain, written and logged
   * as a move; the column is renumbered 0..n so the order sticks.
   */
  const placeElement = useCallback((id, domain, orderedIds) => {
    const b = boardRef.current
    const el = b?.elements.find(e => e.id === id)
    if (!el) return
    const moved = el.domain !== domain
    const order = new Map(orderedIds.map((eid, i) => [eid, i]))
    patch(cur => ({
      ...cur,
      elements: cur.elements.map(e => {
        if (e.id === id) return { ...e, domain, sort_order: order.get(id) ?? e.sort_order }
        return order.has(e.id) ? { ...e, sort_order: order.get(e.id) } : e
      }),
    }))
    for (const [eid, i] of order) {
      const current = b.elements.find(e => e.id === eid)
      if (eid === id) {
        const fields = moved ? { domain, sort_order: i } : { sort_order: i }
        runWrite(() => supabase.from('blueprint_elements').update(fields).eq('id', id)).then(ok => {
          if (ok && moved) appendLog(logEntry(b.blueprint.id, 'moved', { element: { ...el, ...fields }, from: el.domain, to: domain }))
        })
      } else if (current && current.sort_order !== i) {
        runWrite(() => supabase.from('blueprint_elements').update({ sort_order: i }).eq('id', eid))
      }
    }
  }, [patch, runWrite, appendLog])

  /**
   * Take an item off the board. Returns a token for undo; attachment rows
   * cascade in the database and are re-inserted on restore. Files are only
   * removed from the media library when `purgeRemoved` runs (after the undo
   * window closes).
   */
  const removeElement = useCallback(async (id) => {
    const b = boardRef.current
    const el = b?.elements.find(e => e.id === id)
    if (!el) return null
    const attachments = b.attachments.filter(a => a.element_id === id)
    const entry = logEntry(b.blueprint.id, 'removed', { element: el })
    patch(cur => ({ ...cur, elements: cur.elements.filter(e => e.id !== id), attachments: cur.attachments.filter(a => a.element_id !== id) }))
    if (await runWrite(() => supabase.from('blueprint_elements').delete().eq('id', id))) appendLog(entry)
    return { element: el, attachments, logId: entry.id }
  }, [patch, runWrite, appendLog])

  const restoreElement = useCallback(async (token) => {
    if (!token?.element) return
    const { element, attachments, logId } = token
    patch(cur => ({
      ...cur,
      elements: [...cur.elements, element].sort((a, c) => a.sort_order - c.sort_order),
      attachments: [...cur.attachments, ...attachments],
      log: cur.log.filter(l => l.id !== logId),
    }))
    const { created_at, updated_at, ...row } = element
    if (await runWrite(() => supabase.from('blueprint_elements').insert(row))) {
      if (attachments.length) await runWrite(() => supabase.from('blueprint_attachments').insert(attachments.map(({ created_at: c, ...a }) => a)))
      if (supabase) supabase.from('blueprint_log').delete().eq('id', logId).then(() => {})
    }
  }, [patch, runWrite])

  const deleteMedia = useCallback(path => deleteAttachment(path), [])

  /** After the undo window: delete the files a removed item carried. */
  const purgeRemoved = useCallback((token) => {
    for (const a of token?.attachments || []) if (a.kind === 'file' && a.storage_path) deleteMedia(a.storage_path)
  }, [deleteMedia])

  // ─── Starting points ──────────────────────────────────────
  const applyStartingPoint = useCallback(async (template, templateElements, library) => {
    const id = await ensureBoard()
    if (!id) return []
    const rows = applyTemplate(template, templateElements, library, id)
    if (!rows.length) return []
    patch(cur => ({ ...cur, elements: [...cur.elements, ...rows], blueprint: { ...cur.blueprint, template_id: template.id } }))
    if (await runWrite(() => supabase.from('blueprint_elements').insert(rows))) {
      runWrite(() => supabase.from('blueprints').update({ template_id: template.id }).eq('id', id))
      appendLog(rows.map(r => logEntry(id, 'added', { element: r })))
    }
    return rows
  }, [patch, runWrite, appendLog, ensureBoard])

  // ─── Attachments ──────────────────────────────────────────
  const nextAttachmentOrder = (b, elementId) => {
    const list = b.attachments.filter(a => a.element_id === elementId)
    return list.length ? Math.max(...list.map(a => a.sort_order ?? 0)) + 1 : 0
  }

  const addLink = useCallback(async (elementId, { title, url }) => {
    const b = boardRef.current
    if (!b) return null
    const row = { id: generateId(), element_id: elementId, kind: 'link', title: title || '', url, thumb_url: null, media_id: null, storage_path: null, mime: null, size: null, sort_order: nextAttachmentOrder(b, elementId) }
    patch(cur => ({ ...cur, attachments: [...cur.attachments, row] }))
    await runWrite(() => supabase.from('blueprint_attachments').insert(row))
    return row
  }, [patch, runWrite])

  /**
   * Upload an image or PDF to Supabase Storage and attach it: images are
   * shrunk to WebP and a PDF becomes one image per page (lib/storage.js
   * uploadVisuals). Throws with the server's message on refusal, or to say
   * a long PDF's later pages were left off.
   */
  const addFile = useCallback(async (elementId, file) => {
    if (!boardRef.current || !file) return null
    const { uploaded, skipped } = await uploadVisuals(file, `blueprint/${elementId}`)
    const rows = []
    let order = nextAttachmentOrder(boardRef.current, elementId)
    for (const u of uploaded) {
      const row = { id: generateId(), element_id: elementId, kind: 'file', title: u.filename || file.name, url: u.url, thumb_url: u.thumb_url || null, media_id: null, storage_path: u.storage_path || null, mime: u.mime || null, size: u.size || null, sort_order: order++ }
      patch(cur => ({ ...cur, attachments: [...cur.attachments, row] }))
      const ok = await runWrite(() => supabase.from('blueprint_attachments').insert(row))
      if (!ok && row.storage_path) deleteMedia(row.storage_path)
      rows.push(row)
    }
    if (skipped) throw new Error(`Only the first ${uploaded.length} pages of ${file.name} were added`)
    return rows[0] || null
  }, [patch, runWrite, deleteMedia])

  const updateAttachment = useCallback((id, fields) => {
    patch(cur => ({ ...cur, attachments: cur.attachments.map(a => (a.id === id ? { ...a, ...fields } : a)) }))
    queueUpdate('blueprint_attachments', id, fields)
  }, [patch, queueUpdate])

  const removeAttachment = useCallback(async (id) => {
    const a = boardRef.current?.attachments.find(x => x.id === id)
    if (!a) return
    patch(cur => ({ ...cur, attachments: cur.attachments.filter(x => x.id !== id) }))
    if (await runWrite(() => supabase.from('blueprint_attachments').delete().eq('id', id))) {
      if (a.kind === 'file' && a.storage_path) deleteMedia(a.storage_path)
    }
  }, [patch, runWrite, deleteMedia])

  // ─── Notes ────────────────────────────────────────────────
  // One list, two stores: a note the client can read is a journey `note`
  // row in blueprint_log (it shows in the client view and the PDF's
  // journey); a team-only note is a blueprint_notes row. Moving a note
  // between the two creates it in the other store, keeping its author and
  // date, and deletes it from this one.

  /** Save a note. `client` false (the default) keeps it for the team. */
  const addNote = useCallback(async (text, { client = false } = {}) => {
    const body = (text || '').trim()
    if (!body) return null
    const id = await ensureBoard()
    if (!id) return null
    if (client) {
      const entry = logEntry(id, 'note', { note: body })
      appendLog(entry)
      return entry
    }
    const now = new Date().toISOString()
    const row = { id: generateId(), blueprint_id: id, body, ...actorFields(), created_at: now, updated_at: now }
    patch(cur => ({ ...cur, notes: [row, ...(cur.notes || [])] }))
    await runWrite(() => supabase.from('blueprint_notes').insert(row))
    return row
  }, [ensureBoard, appendLog, patch, runWrite])

  const updateNote = useCallback(async (note, text) => {
    const body = (text || '').trim()
    if (!note || !body) return
    if (note.client) {
      patch(cur => ({ ...cur, log: cur.log.map(l => (l.id === note.id ? { ...l, note: body } : l)) }))
      await runWrite(() => supabase.from('blueprint_log').update({ note: body }).eq('id', note.id))
      return
    }
    const updated_at = new Date().toISOString()
    patch(cur => ({ ...cur, notes: (cur.notes || []).map(n => (n.id === note.id ? { ...n, body, updated_at } : n)) }))
    await runWrite(() => supabase.from('blueprint_notes').update({ body, updated_at }).eq('id', note.id))
  }, [patch, runWrite])

  /** Take a note off the list; returns an undo that puts it back. The delete runs when the undo window closes. */
  const removeNote = useCallback((note) => {
    const b = boardRef.current
    if (!b || !note) return null
    const table = note.client ? 'blueprint_log' : 'blueprint_notes'
    const row = note.client ? b.log.find(l => l.id === note.id) : (b.notes || []).find(n => n.id === note.id)
    if (!row) return null
    patch(cur => (note.client
      ? { ...cur, log: cur.log.filter(l => l.id !== note.id) }
      : { ...cur, notes: (cur.notes || []).filter(n => n.id !== note.id) }))
    let undone = false
    const timer = setTimeout(() => { if (!undone) runWrite(() => supabase.from(table).delete().eq('id', note.id)) }, NOTE_UNDO_MS)
    return () => {
      undone = true
      clearTimeout(timer)
      patch(cur => (note.client
        ? { ...cur, log: [...cur.log, row].sort(newestFirst) }
        : { ...cur, notes: [...(cur.notes || []), row].sort(newestFirst) }))
    }
  }, [patch, runWrite])

  /** Move a note between "Client can read" and "Team only". */
  const setNoteClient = useCallback(async (note, client) => {
    const b = boardRef.current
    if (!b || !note || !!note.client === !!client) return
    const actor = { actor_id: note.actor_id ?? null, actor_name: note.actor_name || null }
    if (client) {
      const source = (b.notes || []).find(n => n.id === note.id)
      if (!source) return
      const entry = { ...logEntry(b.blueprint.id, 'note', { note: source.body }), ...actor, created_at: source.created_at }
      patch(cur => ({ ...cur, notes: (cur.notes || []).filter(n => n.id !== note.id), log: [...cur.log, entry].sort(newestFirst) }))
      if (!supabase) return
      if (await runWrite(() => supabase.from('blueprint_log').upsert(entry))) {
        runWrite(() => supabase.from('blueprint_notes').delete().eq('id', note.id))
      } else {
        patch(cur => ({ ...cur, notes: [...(cur.notes || []), source].sort(newestFirst), log: cur.log.filter(l => l.id !== entry.id) }))
      }
      return
    }
    const source = b.log.find(l => l.id === note.id)
    if (!source) return
    const row = { id: generateId(), blueprint_id: b.blueprint.id, body: source.note || '', ...actor, created_at: source.created_at, updated_at: new Date().toISOString() }
    patch(cur => ({ ...cur, log: cur.log.filter(l => l.id !== note.id), notes: [...(cur.notes || []), row].sort(newestFirst) }))
    if (!supabase) return
    if (await runWrite(() => supabase.from('blueprint_notes').insert(row))) {
      runWrite(() => supabase.from('blueprint_log').delete().eq('id', note.id))
    } else {
      patch(cur => ({ ...cur, notes: (cur.notes || []).filter(n => n.id !== row.id), log: [...cur.log, source].sort(newestFirst) }))
    }
  }, [patch, runWrite])

  /** Older log rows, another page at a time. */
  const loadOlderLog = useCallback(async () => {
    const b = boardRef.current
    if (!b || !supabase || b.logComplete || !persisted.current) return
    const { data, error: err } = await supabase.from('blueprint_log').select('*').eq('blueprint_id', b.blueprint.id).order('created_at', { ascending: false }).range(b.log.length, b.log.length + LOG_PAGE - 1)
    if (err) { console.error(err); return }
    const rows = data || []
    setBoard(prev => (prev ? { ...prev, log: [...prev.log, ...rows], logComplete: rows.length < LOG_PAGE } : prev))
  }, [])

  /** A prospect became a client (or any other stage move): one line in the journey. No board yet, nothing to log. */
  const logStageChange = useCallback((from, to) => {
    if (!bpId || from === to || !persisted.current) return
    appendLog(logEntry(bpId, 'stage', { from, to }))
  }, [bpId, appendLog])

  // ─── Snapshots ────────────────────────────────────────────
  const createSnapshot = useCallback(async (label) => {
    const id = await ensureBoard()
    const b = boardRef.current
    if (!id || !b) return null
    const snapshot = snapshotFromBoard(b.blueprint, b.elements, b.attachments)
    const entry = logEntry(id, 'snapshot', { to: label })
    const row = { id: generateId(), blueprint_id: id, label: label || 'Snapshot', element_count: b.elements.length, snapshot, actor_id: entry.actor_id, actor_name: entry.actor_name }
    const { snapshot: _json, ...summary } = row
    const listed = { ...summary, created_at: new Date().toISOString() }
    snapshotCache.current.set(row.id, snapshot)
    patch(cur => ({ ...cur, snapshots: [listed, ...cur.snapshots] }))
    if (!supabase) { const store = mockBoardIfAny(clientId); if (store) store.snapshotData[row.id] = snapshot }
    if (await runWrite(() => supabase.from('blueprint_snapshots').insert(row))) appendLog(entry)
    return listed
  }, [clientId, patch, runWrite, appendLog, ensureBoard])

  const loadSnapshot = useCallback(async (id) => {
    if (snapshotCache.current.has(id)) return snapshotCache.current.get(id)
    let snapshot = null
    if (!supabase) {
      snapshot = mockBoardIfAny(clientId)?.snapshotData?.[id] || null
    } else {
      const { data, error: err } = await supabase.from('blueprint_snapshots').select('snapshot').eq('id', id).single()
      if (err) { console.error(err); return null }
      snapshot = typeof data?.snapshot === 'string' ? JSON.parse(data.snapshot) : data?.snapshot || null
    }
    if (snapshot) snapshotCache.current.set(id, snapshot)
    return snapshot
  }, [clientId])

  const deleteSnapshot = useCallback((id) => {
    snapshotCache.current.delete(id)
    patch(cur => ({ ...cur, snapshots: cur.snapshots.filter(s => s.id !== id) }))
    if (!supabase) { const store = mockBoardIfAny(clientId); if (store) delete store.snapshotData[id] }
    runWrite(() => supabase.from('blueprint_snapshots').delete().eq('id', id))
  }, [clientId, patch, runWrite])

  const log = board?.log || []
  const notes = board?.notes || []
  /** Every note, both stores, newest first: { id, client, body, actor_id, actor_name, created_at, updated_at }. */
  const notesList = useMemo(() => [
    ...notes.map(n => ({ id: n.id, client: false, body: n.body, actor_id: n.actor_id ?? null, actor_name: n.actor_name, created_at: n.created_at, updated_at: n.updated_at || null })),
    ...log.filter(l => l.kind === 'note' && l.note).map(l => ({ id: l.id, client: true, body: l.note, actor_id: l.actor_id ?? null, actor_name: l.actor_name, created_at: l.created_at, updated_at: null })),
  ].sort(newestFirst), [notes, log])

  const summary = useMemo(() => boardSummary(board?.elements || []), [board?.elements])

  return {
    board,
    blueprint: board?.blueprint || null,
    elements: board?.elements || [],
    attachments: board?.attachments || [],
    log,
    logComplete: board?.logComplete ?? true,
    snapshots: board?.snapshots || [],
    notes: notesList,
    persisted: !!board?.persisted,
    summary,
    loading,
    error,
    saveStatus,
    saveError,
    unsavedLog,
    retrySave,
    refetch: fetchData,
    updateBlueprint,
    addFromLibrary,
    addBespoke,
    updateElement,
    placeElement,
    removeElement,
    restoreElement,
    purgeRemoved,
    applyStartingPoint,
    addLink,
    addFile,
    updateAttachment,
    removeAttachment,
    addNote,
    updateNote,
    removeNote,
    setNoteClient,
    loadOlderLog,
    logStageChange,
    createSnapshot,
    loadSnapshot,
    deleteSnapshot,
  }
}

/**
 * Log a stage change on a client's board without opening it (the Clients page
 * moving a prospect to active). No board yet means nothing to log.
 */
export async function recordStageChange(clientId, from, to) {
  if (!clientId || from === to) return
  if (!supabase) {
    const store = mockBlueprints[clientId]
    if (store) store.log = [logEntry(store.blueprint.id, 'stage', { from, to }), ...store.log]
    return
  }
  const { data, error } = await supabase.from('blueprints').select('id').eq('client_id', clientId).maybeSingle()
  if (error || !data?.id) return
  const { error: logErr } = await supabase.from('blueprint_log').upsert(logEntry(data.id, 'stage', { from, to }))
  if (logErr) console.error('recordStageChange error:', logErr)
}

// ─── Summaries for the Clients page and the sidebar ─────────────

const PAGE = 1000
async function fetchAllRows(table, columns) {
  const out = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + PAGE - 1)
    if (error) throw error
    out.push(...(data || []))
    if (!data || data.length < PAGE) return out
  }
}

/**
 * Every client's board at a glance: { [clientId]: { blueprintId, goal, summary, active, lastActivity } }.
 * Last activity comes from the items, because only the row being written
 * refreshes its updated_at.
 */
export async function fetchBlueprintSummaries() {
  if (!supabase) {
    const out = {}
    for (const [clientId, b] of Object.entries(mockBlueprints)) {
      out[clientId] = { blueprintId: b.blueprint.id, goal: b.blueprint.goal, summary: boardSummary(b.elements), active: [...activeServices(b.elements)], lastActivity: b.blueprint.updated_at }
    }
    return out
  }
  try {
    const [bps, els] = await Promise.all([
      fetchAllRows('blueprints', 'id, client_id, goal, updated_at'),
      fetchAllRows('blueprint_elements', 'blueprint_id, status, next_up, impact, domain, service, updated_at'),
    ])
    const byBp = {}
    for (const e of els) (byBp[e.blueprint_id] ||= []).push(e)
    const out = {}
    for (const bp of bps) {
      const list = byBp[bp.id] || []
      const last = [bp.updated_at, ...list.map(e => e.updated_at)].filter(Boolean).sort().pop() || null
      out[bp.client_id] = { blueprintId: bp.id, goal: bp.goal || '', summary: boardSummary(list), active: [...activeServices(list)], lastActivity: last }
    }
    return out
  } catch (err) {
    console.error('fetchBlueprintSummaries error:', err)
    return null
  }
}

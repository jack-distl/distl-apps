import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchClientPlans } from './useServicePlans'
import { invalidateActiveServices } from './useActiveServices'
import { mockPlans } from '../lib/mockPlans'
import { mockBoardIfAny } from '../lib/mockBlueprints'
import { mockJourneyFor } from '../lib/mockJourneys'
import { getService } from '../lib/servicePlanner'
import { buildCustomerJourney, newAudience, newMessage, withMessage } from '../lib/customerJourney'

const EMPTY = { audiences: [], messages: [] }

/** A client's audiences and messages. Throws when the read fails. */
export async function fetchJourney(clientId) {
  if (!clientId) return EMPTY
  if (!supabase) {
    const store = mockJourneyFor(clientId)
    return { audiences: [...store.audiences], messages: [...store.messages] }
  }
  const { data: audiences, error } = await supabase.from('journey_audiences').select('*').eq('client_id', clientId).order('sort_order')
  if (error) throw error
  if (!audiences?.length) return EMPTY
  const { data: messages, error: mErr } = await supabase.from('journey_messages').select('*').in('audience_id', audiences.map(a => a.id)).order('sort_order')
  if (mErr) throw mErr
  return { audiences, messages: messages || [] }
}

/** The Blueprint's items, for what carries a message. */
async function fetchElements(clientId) {
  if (!supabase) return mockBoardIfAny(clientId)?.elements || []
  const { data: board, error } = await supabase.from('blueprints').select('id').eq('client_id', clientId).maybeSingle()
  if (error) throw error
  if (!board) return []
  const { data, error: eErr } = await supabase.from('blueprint_elements').select('id, title, status, next_up, domain, service, sort_order').eq('blueprint_id', board.id).order('sort_order')
  if (eErr) throw eErr
  return data || []
}

/**
 * One client's Customer journey, with the plans and the Blueprint behind it
 * (they decide what's live). Text saves a moment after typing stops, adding
 * and removing straight away. saveStatus: idle | unsaved | saving | saved | error.
 */
export function useCustomerJourney(client) {
  const clientId = client?.id ?? null
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [saveStatus, setSaveStatus] = useState('idle')
  const [saveError, setSaveError] = useState(null)
  const pending = useRef(new Map())
  const timer = useRef(null)
  const inflight = useRef(0)
  const dataRef = useRef(null)
  dataRef.current = data

  const load = useCallback(async () => {
    if (!clientId) return
    setError(null)
    setData(null)
    try {
      const [journey, plans, elements] = await Promise.all([fetchJourney(clientId), fetchClientPlans(clientId), fetchElements(clientId)])
      setData({ ...journey, plans, elements })
    } catch (err) {
      console.error('Customer journey load error:', err)
      setError('The Customer journey didn’t load.')
    }
  }, [clientId])
  useEffect(() => { load() }, [load])

  const patch = useCallback(fn => setData(prev => {
    if (!prev) return prev
    const next = { ...prev, ...fn(prev) }
    if (!supabase) Object.assign(mockJourneyFor(clientId), { audiences: next.audiences, messages: next.messages })
    return next
  }), [clientId])

  const run = useCallback(async fn => {
    if (!supabase) return true
    inflight.current++
    setSaveStatus('saving')
    let ok = true
    try {
      const res = await fn()
      if (res?.error) throw res.error
      setSaveError(null)
    } catch (err) {
      ok = false
      console.error('Customer journey save error:', err)
      setSaveError(err?.message || 'That didn’t save.')
    }
    inflight.current--
    if (!ok) setSaveStatus('error')
    else if (!inflight.current) setSaveStatus(pending.current.size ? 'unsaved' : 'saved')
    return ok
  }, [])

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    const batch = [...pending.current.entries()]
    pending.current.clear()
    for (const [key, w] of batch) {
      const ok = await run(() => supabase.from(w.table).update(w.fields).eq('id', w.id))
      // Keep what didn't save for Retry, under anything typed since
      if (!ok) pending.current.set(key, { ...w, fields: { ...w.fields, ...pending.current.get(key)?.fields } })
    }
  }, [run])

  const queue = useCallback((table, id, fields) => {
    if (!supabase) return
    const key = `${table}:${id}`
    pending.current.set(key, { table, id, fields: { ...pending.current.get(key)?.fields, ...fields } })
    setSaveStatus('unsaved')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 1000)
  }, [flush])

  useEffect(() => () => { if (pending.current.size) flush() }, [flush])
  useEffect(() => {
    if (saveStatus !== 'unsaved' && saveStatus !== 'saving') return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [saveStatus])

  // ─── Audiences ──────────────────────────────────────────
  const addAudience = useCallback(async name => {
    const row = newAudience(clientId, name, dataRef.current?.audiences)
    patch(d => ({ audiences: [...d.audiences, row] }))
    const ok = await run(() => supabase.from('journey_audiences').insert(row))
    if (!ok) { patch(d => ({ audiences: d.audiences.filter(a => a.id !== row.id) })); return null }
    invalidateActiveServices()
    return row
  }, [clientId, patch, run])

  const updateAudience = useCallback((id, fields) => {
    patch(d => ({ audiences: d.audiences.map(a => (a.id === id ? { ...a, ...fields } : a)) }))
    queue('journey_audiences', id, fields)
  }, [patch, queue])

  const updateStage = useCallback((id, stage, fields) => {
    const audience = dataRef.current?.audiences.find(a => a.id === id)
    if (!audience) return
    updateAudience(id, { stages: { ...audience.stages, [stage]: { ...audience.stages?.[stage], ...fields } } })
  }, [updateAudience])

  const removeAudience = useCallback(async id => {
    const before = dataRef.current
    pending.current.delete(`journey_audiences:${id}`)
    patch(d => ({ audiences: d.audiences.filter(a => a.id !== id), messages: d.messages.filter(m => m.audience_id !== id) }))
    const ok = await run(() => supabase.from('journey_audiences').delete().eq('id', id))
    if (!ok) patch(() => ({ audiences: before.audiences, messages: before.messages }))
    else invalidateActiveServices()
  }, [patch, run])

  // ─── Messages ───────────────────────────────────────────
  const addMessage = useCallback(async (audienceId, stage, text) => {
    const row = newMessage(audienceId, stage, text, dataRef.current?.messages)
    patch(d => ({ messages: [...d.messages, row] }))
    const ok = await run(() => supabase.from('journey_messages').insert(row))
    if (!ok) { patch(d => ({ messages: d.messages.filter(m => m.id !== row.id) })); return null }
    return row
  }, [patch, run])

  const updateMessage = useCallback((id, fields) => {
    patch(d => ({ messages: d.messages.map(m => (m.id === id ? { ...m, ...fields } : m)) }))
    queue('journey_messages', id, fields)
  }, [patch, queue])

  const removeMessage = useCallback(async id => {
    const row = dataRef.current?.messages.find(m => m.id === id)
    pending.current.delete(`journey_messages:${id}`)
    patch(d => ({ messages: d.messages.filter(m => m.id !== id) }))
    const ok = await run(() => supabase.from('journey_messages').delete().eq('id', id))
    if (!ok && row) patch(d => ({ messages: [...d.messages, row] }))
    return ok ? row : null
  }, [patch, run])

  const restoreMessage = useCallback(async row => {
    patch(d => ({ messages: [...d.messages, row] }))
    await run(() => supabase.from('journey_messages').insert(row))
  }, [patch, run])

  /** Link a message to something that carries it (a plan item or a Blueprint item), or take it off. */
  const setCarrier = useCallback(async (message, carrier, on) => {
    if (carrier.type === 'blueprint') {
      const row = dataRef.current?.messages.find(m => m.id === message.id)
      const ids = (row?.element_ids || []).filter(id => id !== carrier.id)
      updateMessage(message.id, { element_ids: on ? [...ids, carrier.id] : ids })
      return
    }
    const change = item => {
      const service = Object.entries(dataRef.current?.plans || {}).find(([, list]) => list.some(p => p.id === carrier.planId))?.[0]
      const hasStage = !!getService(service)?.itemKinds.find(k => k.kind === item.kind)?.fields.some(f => f.key === 'stage')
      return withMessage(item.detail, message, on, { hasStage })
    }
    const setLocal = detailOf => patch(d => ({
      plans: Object.fromEntries(Object.entries(d.plans).map(([service, list]) => [service, list.map(p => (p.id !== carrier.planId ? p : { ...p, items: p.items.map(i => (i.id === carrier.id ? { ...i, detail: detailOf(i) } : i)) }))])),
    }))
    const before = Object.values(dataRef.current?.plans || {}).flat().flatMap(p => p.items).find(i => i.id === carrier.id)
    if (!before) return
    const detail = change(before)
    setLocal(() => detail)
    if (!supabase) {
      const item = Object.values(mockPlans[clientId] || {}).flat().flatMap(p => p.items).find(i => i.id === carrier.id)
      if (item) item.detail = detail
      return
    }
    // Read the item again first, so an edit made on the plan since this page opened is kept
    const ok = await run(async () => {
      const fresh = await supabase.from('service_plan_items').select('kind, detail').eq('id', carrier.id).single()
      if (fresh.error) return fresh
      return supabase.from('service_plan_items').update({ detail: change(fresh.data) }).eq('id', carrier.id).select('id').single()
    })
    if (!ok) setLocal(() => before.detail)
  }, [clientId, patch, run, updateMessage])

  const journey = useMemo(() => (data && client ? buildCustomerJourney({ client, ...data }) : null), [data, client])

  return {
    loading: !data && !error, error, reload: load, journey, saveStatus, saveError, retry: flush,
    addAudience, updateAudience, updateStage, removeAudience,
    addMessage, updateMessage, removeMessage, restoreMessage, setCarrier,
  }
}

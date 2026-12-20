import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { uploadVisuals, deleteAttachment } from '../lib/storage'
import { mockPlans } from '../lib/mockPlans'

// ─── DB ↔ Frontend Conversion ─────────────────────────────────

const asObject = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})

function planFromDb(row) {
  return {
    id: row.id,
    service: row.service,
    startMonth: row.start_month,
    startYear: row.start_year,
    endMonth: row.end_month,
    endYear: row.end_year,
    tier: row.tier ?? null,
    goal: row.goal || '',
    strategy: row.strategy || '',
    summary: row.summary || '',
    aim: row.aim || null,
    expectation: row.expectation || '',
    result: row.result || 'pending',
    retainer: row.retainer ?? null,
    mediaSpend: row.media_spend ?? null,
    settings: asObject(row.settings),
    isPublished: !!row.is_published,
    items: [],
    metrics: [],
    log: [],
    attachments: [],
  }
}

function planToDb(plan, clientId) {
  return {
    id: plan.id,
    client_id: clientId,
    service: plan.service,
    start_month: plan.startMonth,
    start_year: plan.startYear,
    end_month: plan.endMonth,
    end_year: plan.endYear,
    tier: plan.tier ?? null,
    goal: plan.goal || '',
    strategy: plan.strategy || '',
    summary: plan.summary || '',
    // Only sent once set, so saves keep working on a database without migration 031.
    ...(plan.aim || plan.expectation ? { aim: plan.aim || null, expectation: plan.expectation || '' } : {}),
    result: plan.result || 'pending',
    retainer: plan.retainer ?? null,
    media_spend: plan.mediaSpend ?? null,
    settings: asObject(plan.settings),
    is_published: !!plan.isPublished,
  }
}

const itemFromDb = row => ({
  id: row.id,
  kind: row.kind,
  title: row.title || '',
  description: row.description || '',
  detail: asObject(row.detail),
  status: row.status || 'planned',
})
const itemToDb = (item, planId, i) => ({
  id: item.id, plan_id: planId, kind: item.kind, title: item.title || '',
  description: item.description || '', detail: asObject(item.detail), status: item.status || 'planned', sort_order: i,
})

const num = v => (v === null || v === undefined || v === '' ? null : Number(v))
const metricFromDb = row => ({
  id: row.id,
  label: row.label || '',
  unit: row.unit || 'number',
  target: num(row.target),
  actual: num(row.actual),
  lowerIsBetter: !!row.lower_is_better,
  isPrimary: !!row.is_primary,
  note: row.note || '',
})
const metricToDb = (m, planId, i) => ({
  id: m.id, plan_id: planId, label: m.label || '', unit: m.unit || 'number',
  target: num(m.target), actual: num(m.actual), lower_is_better: !!m.lowerIsBetter,
  is_primary: !!m.isPrimary, note: m.note || '', sort_order: i,
})

const logFromDb = row => ({ id: row.id, kind: row.kind, body: row.body || '', isClient: row.is_client !== false })
const logToDb = (e, planId, i) => ({ id: e.id, plan_id: planId, kind: e.kind, body: e.body || '', is_client: e.isClient !== false, sort_order: i })

// The visuals: attachment rows keep their column names on both sides.
const attachmentFromDb = row => ({
  id: row.id, kind: row.kind || 'file', title: row.title || '', url: row.url, thumb_url: row.thumb_url || null,
  media_id: row.media_id ?? null, storage_path: row.storage_path || null, mime: row.mime || null, size: row.size ?? null, sort_order: row.sort_order ?? 0,
})
const attachmentToDb = (a, planId, i) => ({
  id: a.id, plan_id: planId, kind: a.kind || 'file', title: a.title || '', url: a.url, thumb_url: a.thumb_url || null,
  media_id: a.media_id ?? null, storage_path: a.storage_path || null, mime: a.mime || null, size: a.size ?? null, sort_order: i,
})

// Replace a plan's children in one table: delete rows that went away, upsert the rest.
async function syncChildren(table, planId, rows) {
  const { data: existing } = await supabase.from(table).select('id').eq('plan_id', planId)
  const keep = new Set(rows.map(r => r.id))
  const removed = (existing || []).map(r => r.id).filter(id => !keep.has(id))
  if (removed.length) {
    const { error } = await supabase.from(table).delete().in('id', removed)
    if (error) throw error
  }
  if (rows.length) {
    const { error } = await supabase.from(table).upsert(rows)
    if (error) throw error
  }
}

/** Write a whole plan tree (plan, items, metrics, log) for a client. */
async function persistPlan(clientId, plan) {
  const { error: pErr } = await supabase.from('service_plans').upsert(planToDb(plan, clientId))
  if (pErr) throw pErr
  await syncChildren('service_plan_items', plan.id, plan.items.map((it, i) => itemToDb(it, plan.id, i)))
  await syncChildren('service_plan_metrics', plan.id, plan.metrics.map((m, i) => metricToDb(m, plan.id, i)))
  await syncChildren('service_plan_log', plan.id, plan.log.map((e, i) => logToDb(e, plan.id, i)))
  await syncChildren('service_plan_attachments', plan.id, (plan.attachments || []).map((a, i) => attachmentToDb(a, plan.id, i)))
}

/** Upload an image or PDF for a plan. Throws with the reason when refused. */
/** Upload one dropped file as small images: { uploaded: [...], skipped }. */
export const uploadPlanFile = (planId, file) => uploadVisuals(file, `plans/${planId}`)

/** Delete an uploaded file once nothing shows it any more. Quiet on failure. */
export const deletePlanMedia = path => deleteAttachment(path)

// ─── Hook ─────────────────────────────────────────────────────

/**
 * Every plan for one client and one service, newest first, with its items,
 * metrics and log. Mirrors useOkrData: local state is the source of truth
 * while editing and savePlan writes the whole tree.
 */
export function useServicePlans(clientId, serviceId) {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const fetchData = useCallback(async () => {
    if (!clientId || !serviceId) { setPlans([]); setLoading(false); return }
    if (!supabase) {
      setPlans((mockPlans[clientId]?.[serviceId] || []).map(p => ({ ...p, attachments: p.attachments || [] })))
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const { data: planRows, error: pErr } = await supabase
        .from('service_plans').select('*')
        .eq('client_id', clientId).eq('service', serviceId)
        .order('start_year', { ascending: false }).order('start_month', { ascending: false })
      if (pErr) throw pErr
      if (!planRows?.length) { setPlans([]); return }

      const planIds = planRows.map(p => p.id)
      const [items, metrics, log, attachments] = await Promise.all([
        supabase.from('service_plan_items').select('*').in('plan_id', planIds).order('sort_order'),
        supabase.from('service_plan_metrics').select('*').in('plan_id', planIds).order('sort_order'),
        supabase.from('service_plan_log').select('*').in('plan_id', planIds).order('sort_order'),
        supabase.from('service_plan_attachments').select('*').in('plan_id', planIds).order('sort_order'),
      ])
      for (const r of [items, metrics, log, attachments]) if (r.error) throw r.error

      setPlans(planRows.map(row => {
        const plan = planFromDb(row)
        plan.items = (items.data || []).filter(r => r.plan_id === row.id).map(itemFromDb)
        plan.metrics = (metrics.data || []).filter(r => r.plan_id === row.id).map(metricFromDb)
        plan.log = (log.data || []).filter(r => r.plan_id === row.id).map(logFromDb)
        plan.attachments = (attachments.data || []).filter(r => r.plan_id === row.id).map(attachmentFromDb)
        return plan
      }))
    } catch (err) {
      console.error('useServicePlans fetch error:', err)
      setError(err?.message || 'Failed to load plans.')
    } finally {
      setLoading(false)
    }
  }, [clientId, serviceId])

  useEffect(() => { fetchData() }, [fetchData])

  const savePlan = useCallback(async (plan) => {
    if (!supabase) {
      setPlans(prev => prev.some(p => p.id === plan.id) ? prev.map(p => p.id === plan.id ? plan : p) : [plan, ...prev])
      return
    }
    setSaving(true)
    try {
      await persistPlan(clientId, plan)
    } finally {
      setSaving(false)
    }
  }, [clientId])

  const setPublished = useCallback(async (planId, isPublished) => {
    setPlans(prev => prev.map(p => p.id === planId ? { ...p, isPublished } : p))
    if (!supabase) return
    const { error: err } = await supabase.from('service_plans').update({ is_published: isPublished }).eq('id', planId)
    if (err) {
      setPlans(prev => prev.map(p => p.id === planId ? { ...p, isPublished: !isPublished } : p))
      throw err
    }
  }, [])

  const removePlan = useCallback(async (planId) => {
    setPlans(prev => prev.filter(p => p.id !== planId))
    if (!supabase) return
    const { error: err } = await supabase.from('service_plans').delete().eq('id', planId)
    if (err) throw err
  }, [])

  return { plans, setPlans, loading, error, saving, savePlan, setPublished, removePlan, refetch: fetchData }
}

/**
 * Every plan a client has, across every service, with its children:
 * { [service]: plans[] } newest first. For Results and the Blueprint's
 * item sheets, which read every plan at once.
 */
export async function fetchClientPlans(clientId) {
  if (!clientId) return {}
  if (!supabase) {
    const out = {}
    for (const [service, list] of Object.entries(mockPlans[clientId] || {})) out[service] = list.map(p => ({ ...p, attachments: p.attachments || [] }))
    return out
  }
  const { data: planRows, error } = await supabase
    .from('service_plans').select('*').eq('client_id', clientId)
    .order('start_year', { ascending: false }).order('start_month', { ascending: false })
  if (error) { console.error('fetchClientPlans error:', error); return {} }
  if (!planRows?.length) return {}
  const planIds = planRows.map(p => p.id)
  const [items, metrics, log] = await Promise.all([
    supabase.from('service_plan_items').select('*').in('plan_id', planIds).order('sort_order'),
    supabase.from('service_plan_metrics').select('*').in('plan_id', planIds).order('sort_order'),
    supabase.from('service_plan_log').select('*').in('plan_id', planIds).order('sort_order'),
  ])
  for (const r of [items, metrics, log]) if (r.error) { console.error('fetchClientPlans error:', r.error); return {} }
  const out = {}
  for (const row of planRows) {
    const plan = planFromDb(row)
    plan.items = (items.data || []).filter(r => r.plan_id === row.id).map(itemFromDb)
    plan.metrics = (metrics.data || []).filter(r => r.plan_id === row.id).map(metricFromDb)
    plan.log = (log.data || []).filter(r => r.plan_id === row.id).map(logFromDb)
    ;(out[plan.service] ||= []).push(plan)
  }
  return out
}

/**
 * The latest plan per client per service, for the client tabs and the Blueprint:
 * { [clientId]: { [service]: { label fields… } } }. Null in mock mode.
 */
export async function fetchPlanSummaries(services = null) {
  if (!supabase) {
    const out = {}
    for (const [clientId, byService] of Object.entries(mockPlans)) {
      for (const [service, list] of Object.entries(byService)) {
        if (services && !services.includes(service)) continue
        const p = list[0]
        if (!p) continue
        out[clientId] = out[clientId] || {}
        out[clientId][service] = summarise(p, list.length)
      }
    }
    return out
  }
  let q = supabase.from('service_plans')
    .select('id, client_id, service, start_month, start_year, end_month, end_year, is_published, goal, result, media_spend, tier')
    .order('start_year', { ascending: false }).order('start_month', { ascending: false })
  if (services?.length) q = q.in('service', services)
  const { data, error } = await q
  if (error) { console.error('fetchPlanSummaries error:', error); return null }
  const out = {}
  const counts = {}
  for (const row of data || []) {
    const key = `${row.client_id}|${row.service}`
    counts[key] = (counts[key] || 0) + 1
    out[row.client_id] = out[row.client_id] || {}
    if (!out[row.client_id][row.service]) out[row.client_id][row.service] = summarise(planFromDb(row), 0)
  }
  for (const [key, n] of Object.entries(counts)) {
    const [clientId, service] = key.split('|')
    out[clientId][service].count = n
  }
  return out
}

function summarise(p, count) {
  return {
    id: p.id, startMonth: p.startMonth, startYear: p.startYear, endMonth: p.endMonth, endYear: p.endYear,
    isPublished: p.isPublished, goal: p.goal, result: p.result, mediaSpend: p.mediaSpend, tier: p.tier, count,
  }
}

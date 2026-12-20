import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { mockClients, mockClientRetainers } from '../lib/mockData'
import { SERVICES as PLAN_SERVICES } from '../lib/servicePlanner'
import { buildRetainerGlance } from '../lib/retainerGlance'

// Everything Retainers at a glance reads, in one go: clients, their
// retainers, and every SEO plan and plan period that carries a retainer.
// Read only. Admins see every row (RLS), which is who this page is for.

async function load() {
  if (!supabase) {
    return { clients: mockClients, retainers: mockClientRetainers || {}, periods: [] }
  }
  const [c, r, okr, plans] = await Promise.all([
    supabase.from('clients').select('id, name, stage, is_active, is_example, created_at').order('name'),
    supabase.from('client_retainers').select('client_id, service_type, monthly_amount'),
    supabase.from('okr_periods').select('client_id, start_month, start_year, end_month, end_year, seo_retainer'),
    supabase.from('service_plans').select('client_id, service, start_month, start_year, end_month, end_year, retainer'),
  ])
  const err = c.error || r.error || okr.error || plans.error
  if (err) throw err
  const retainers = {}
  for (const row of r.data || []) (retainers[row.client_id] ||= {})[row.service_type] = row.monthly_amount
  const span = row => ({ clientId: row.client_id, startYear: row.start_year, startMonth: row.start_month, endYear: row.end_year, endMonth: row.end_month })
  const periods = [
    ...(okr.data || []).map(row => ({ ...span(row), key: 'seo', plan: 'seo', retainer: row.seo_retainer })),
    ...(plans.data || []).map(row => ({ ...span(row), key: PLAN_SERVICES[row.service]?.retainerKey, plan: row.service, retainer: row.retainer })),
  ]
  return { clients: c.data || [], retainers, periods }
}

/** { glance, loading, error } */
export function useRetainerGlance() {
  const [state, setState] = useState({ glance: null, loading: true, error: null })
  useEffect(() => {
    let live = true
    load()
      .then(data => { if (live) setState({ glance: buildRetainerGlance(data), loading: false, error: null }) })
      .catch(error => { console.error('Retainers at a glance:', error); if (live) setState({ glance: null, loading: false, error }) })
    return () => { live = false }
  }, [])
  return state
}

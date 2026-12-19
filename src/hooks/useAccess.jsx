import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { memberHas } from '../lib/features'

// What the signed-in person can see: their team_members row (role and own
// switches) and the Everyone switches. Admins see everything. With no
// Supabase (local dev on mock data) everything is on.

const AccessContext = createContext({ loading: false, isAdmin: true, can: () => true, member: null, reload: () => {} })

export function AccessProvider({ user, children }) {
  const [member, setMember] = useState(null)
  const [everyone, setEveryone] = useState({})
  const [loading, setLoading] = useState(!!supabase)
  const email = (user?.email || '').toLowerCase()

  const load = useCallback(async () => {
    if (!supabase || !email) { setLoading(false); return }
    const [{ data: me }, { data: rows }] = await Promise.all([
      supabase.from('team_members').select('id, email, name, role, features').ilike('email', email).maybeSingle(),
      supabase.from('platform_features').select('key, everyone'),
    ])
    setMember(me || null)
    setEveryone(Object.fromEntries((rows || []).map(r => [r.key, r.everyone])))
    setLoading(false)
  }, [email])

  useEffect(() => {
    load()
    if (supabase && email) supabase.rpc('touch_last_seen').then(() => {}, () => {})
  }, [load, email])

  const value = useMemo(() => {
    if (!supabase) return { loading: false, isAdmin: true, can: () => true, member: null, everyone: {}, reload: load }
    return {
      loading,
      member,
      everyone,
      isAdmin: member?.role === 'admin',
      can: key => memberHas(member, key, everyone),
      reload: load,
    }
  }, [loading, member, everyone, load])

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>
}

/** { loading, isAdmin, can(featureKey), member, reload } */
export function useAccess() {
  return useContext(AccessContext)
}

/** Renders its children only when the person has the feature. */
export function Feature({ name, children, fallback = null }) {
  const { can } = useAccess()
  return can(name) ? children : fallback
}

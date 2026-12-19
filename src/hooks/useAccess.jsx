import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { memberHas } from '../lib/features'
import { setPlatformUser, listsFromServer } from '../lib/platform'
import { refreshPlatformSettings } from '../lib/platformSettings'
import { LoadingSpinner } from '../components/LoadingSpinner'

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
    // The modules shared with the WordPress build read the person through
    // getPlatform() (Settings, the Blueprint's journey log).
    setPlatformUser({
      id: user?.id || email,
      email,
      name: me?.name || user?.user_metadata?.name || email,
      canManageClients: me?.role === 'admin',
    })
    setMember(me || null)
    setEveryone(Object.fromEntries((rows || []).map(r => [r.key, r.everyone])))
    setLoading(false)
  }, [email, user?.id, user?.user_metadata?.name])

  useEffect(() => {
    load()
    if (supabase && email) supabase.rpc('touch_last_seen').then(() => {}, () => {})
    // Signed in after the app loaded: the Settings lists could not be read then.
    if (supabase && email && !listsFromServer()) refreshPlatformSettings()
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

  // Wait for the person's row, so nothing renders with the wrong switches.
  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }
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

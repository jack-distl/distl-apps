import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { memberHas } from '../lib/features'
import { setPlatformUser, listsFromServer } from '../lib/platform'
import { refreshPlatformSettings } from '../lib/platformSettings'
import { LoadingSpinner } from '../components/LoadingSpinner'

// What the signed-in person can see: their team_members row (role and own
// switches) and the Everyone switches. Admins see everything. With no
// Supabase (local dev on mock data) everything is on.
//
// Team view: an admin can switch the whole UI to what the team sees, to
// check the switches or to show the team the platform without logging in
// as someone else. 'team' is a member with no switches of their own (so the
// Everyone switches); a member's id is that person exactly. It only changes
// what the UI shows: the admin's own database access stays as it is.
// Remembered per browser, like Client view.

const VIEW_AS_KEY = 'distl.viewAs'
function readViewAs() {
  try { return localStorage.getItem(VIEW_AS_KEY) || '' } catch { return '' }
}
function writeViewAs(v) {
  try { v ? localStorage.setItem(VIEW_AS_KEY, v) : localStorage.removeItem(VIEW_AS_KEY) } catch { /* private mode */ }
}

const TEAM_MEMBER = { role: 'member', features: {} }

const AccessContext = createContext({
  loading: false, isAdmin: true, realIsAdmin: true, can: () => true, member: null, reload: () => {},
  viewAs: '', setViewAs: () => {}, viewingAs: null, people: [],
})

export function AccessProvider({ user, children }) {
  const [member, setMember] = useState(null)
  const [everyone, setEveryone] = useState({})
  const [loading, setLoading] = useState(!!supabase)
  const [viewAs, setViewAsState] = useState(readViewAs)
  const [people, setPeople] = useState([])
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
    // Admins can look at the platform as any member (Team view)
    if (me?.role === 'admin') {
      const { data: team } = await supabase.from('team_members').select('id, email, name, role, features').order('name')
      setPeople((team || []).filter(p => p.role !== 'admin'))
    } else {
      setPeople([])
    }
    setLoading(false)
  }, [email, user?.id, user?.user_metadata?.name])

  const setViewAs = useCallback(v => { writeViewAs(v || ''); setViewAsState(v || '') }, [])

  useEffect(() => {
    load()
    if (supabase && email) supabase.rpc('touch_last_seen').then(() => {}, () => {})
    // Signed in after the app loaded: the Settings lists could not be read then.
    if (supabase && email && !listsFromServer()) refreshPlatformSettings()
  }, [load, email])

  const value = useMemo(() => {
    if (!supabase) return { loading: false, isAdmin: true, realIsAdmin: true, can: () => true, member: null, everyone: {}, reload: load, viewAs: '', setViewAs: () => {}, viewingAs: null, people: [] }
    const realIsAdmin = member?.role === 'admin'
    // Who the UI is drawn for: the signed-in person, or (Team view) the team
    // or one member. A member who has gone falls back to the team.
    let viewingAs = null
    if (realIsAdmin && viewAs) {
      const person = viewAs === 'team' ? null : people.find(p => p.id === viewAs)
      viewingAs = person ? { ...person, role: 'member' } : TEAM_MEMBER
    }
    const shown = viewingAs || member
    // The shared modules (Settings, the Example reset) ask getPlatform()
    // whether the person can manage clients: follow Team view there too.
    // Set here, not in an effect, so they read it in this same render.
    if (member) {
      setPlatformUser({
        id: user?.id || email,
        email,
        name: member.name || user?.user_metadata?.name || email,
        canManageClients: shown?.role === 'admin',
      })
    }
    return {
      loading,
      member,
      everyone,
      realIsAdmin,
      isAdmin: shown?.role === 'admin',
      can: key => memberHas(shown, key, everyone),
      reload: load,
      viewAs: realIsAdmin ? viewAs : '',
      setViewAs,
      viewingAs,
      people,
    }
  }, [loading, member, everyone, load, viewAs, setViewAs, people, email, user?.id, user?.user_metadata?.name])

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

/** { loading, isAdmin, realIsAdmin, can(featureKey), member, reload, viewAs, setViewAs, viewingAs, people } */
export function useAccess() {
  return useContext(AccessContext)
}

/** Renders its children only when the person has the feature. */
export function Feature({ name, children, fallback = null }) {
  const { can } = useAccess()
  return can(name) ? children : fallback
}

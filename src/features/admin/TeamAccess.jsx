import { useCallback, useEffect, useMemo, useState } from 'react'
import { ShieldCheck, UserPlus, Check } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { apiFetch } from '../../lib/apiFetch'
import { FEATURES, FEATURE_GROUPS, everyoneHas, memberHas } from '../../lib/features'
import { useAccess } from '../../hooks/useAccess'
import { LoadingSpinner } from '../../components'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { cn } from '../../lib/utils'

// Team access (/admin/access, admins only): one switch per feature per
// person. "Everyone" is what someone gets unless their own switch says
// otherwise; a dot marks a person who differs from Everyone. Admins see
// everything, so their column is fixed on.

function Toggle({ on, onChange, disabled, title, differs }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      title={title}
      onClick={() => onChange?.(!on)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
        on ? 'bg-coral' : 'bg-gray-200',
        disabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90',
      )}
    >
      <span className={cn('inline-block h-4 w-4 rounded-full bg-white shadow transition-transform', on ? 'translate-x-[18px]' : 'translate-x-0.5')} />
      {differs && <span className="absolute -right-2 -top-1 h-2 w-2 rounded-full bg-charcoal" aria-hidden="true" />}
    </button>
  )
}

function lastSeen(ts) {
  if (!ts) return 'Not signed in yet'
  const days = Math.floor((Date.now() - new Date(ts).getTime()) / 86400000)
  if (days <= 0) return 'Seen today'
  if (days === 1) return 'Seen yesterday'
  return `Seen ${days} days ago`
}

export default function TeamAccess() {
  const { member: me, reload: reloadMine } = useAccess()
  const [people, setPeople] = useState([])
  const [everyone, setEveryone] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [newEmail, setNewEmail] = useState('')
  const [newName, setNewName] = useState('')
  const [sendInvite, setSendInvite] = useState(true)
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState(null)

  const load = useCallback(async () => {
    if (!supabase) { setError('Team access needs Supabase; it isn’t available on mock data.'); setLoading(false); return }
    const [{ data: rows, error: e1 }, { data: feats, error: e2 }] = await Promise.all([
      supabase.from('team_members').select('id, email, name, role, features, last_seen_at, created_at').order('created_at'),
      supabase.from('platform_features').select('key, everyone'),
    ])
    if (e1 || e2) setError((e1 || e2).message)
    setPeople(rows || [])
    setEveryone(Object.fromEntries((feats || []).map(r => [r.key, r.everyone])))
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // Admins first, then everyone else by name
  const sorted = useMemo(() => [...people].sort((a, b) =>
    (a.role === 'admin' ? 0 : 1) - (b.role === 'admin' ? 0 : 1)
    || (a.name || a.email).localeCompare(b.name || b.email)
  ), [people])

  async function setEveryoneFeature(key, on) {
    setEveryone(prev => ({ ...prev, [key]: on }))
    const { error: e } = await supabase.from('platform_features')
      .upsert({ key, everyone: on, updated_at: new Date().toISOString() })
    if (e) { setError(e.message); load() }
    reloadMine()
  }

  async function setPersonFeature(person, key, on) {
    const features = { ...(person.features || {}) }
    // Same as Everyone: drop the person's own switch so they follow Everyone
    if (on === everyoneHas(key, everyone)) delete features[key]
    else features[key] = on
    setPeople(prev => prev.map(p => (p.id === person.id ? { ...p, features } : p)))
    const { error: e } = await supabase.from('team_members').update({ features }).eq('id', person.id)
    if (e) { setError(e.message); load() }
  }

  async function resetPerson(person) {
    setPeople(prev => prev.map(p => (p.id === person.id ? { ...p, features: {} } : p)))
    const { error: e } = await supabase.from('team_members').update({ features: {} }).eq('id', person.id)
    if (e) { setError(e.message); load() }
  }

  async function setRole(person, role) {
    setPeople(prev => prev.map(p => (p.id === person.id ? { ...p, role } : p)))
    const { error: e } = await supabase.from('team_members').update({ role }).eq('id', person.id)
    if (e) { setError(e.message); load() }
  }

  async function addPerson(e) {
    e.preventDefault()
    const email = newEmail.trim().toLowerCase()
    if (!email || !email.includes('@')) return
    setAdding(true)
    setError(null)
    setNote(null)
    const exists = people.some(p => p.email.toLowerCase() === email)
    if (!exists) {
      const { error: e1 } = await supabase.from('team_members').insert({ email, name: newName.trim(), role: 'member' })
      if (e1) { setError(e1.message); setAdding(false); return }
    }
    if (sendInvite) {
      const res = await apiFetch('/api/admin/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name: newName.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) setError(`${exists ? '' : 'Added, but '}the invite didn’t send: ${data.error || `HTTP ${res.status}`}`)
      else setNote(data.alreadyRegistered ? `${email} can already sign in, so no invite was needed.` : `Invite sent to ${email}.`)
    } else if (!exists) {
      setNote(`Added ${email}. They’ll need a login before they can sign in.`)
    }
    setNewEmail('')
    setNewName('')
    setAdding(false)
    load()
  }

  if (loading) return <div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div>

  return (
    <div className="max-w-6xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-charcoal flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-coral" /> Team access
        </h1>
        <p className="text-sm text-gray-500 mt-1 max-w-2xl">
          Choose what each person sees. Everyone is the starting point; switch a feature on or off for one person and a dot shows they differ.
          Admins see everything.
        </p>
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}
      {note && <div className="mb-4 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm text-charcoal">{note}</div>}

      <form onSubmit={addPerson} className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <label className="flex-1 min-w-[220px] text-xs text-gray-500">
          Email
          <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="name@distl.com.au" className="mt-1" />
        </label>
        <label className="w-48 text-xs text-gray-500">
          Name
          <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Optional" className="mt-1" />
        </label>
        <label className="flex items-center gap-2 text-sm text-charcoal h-9">
          <input type="checkbox" checked={sendInvite} onChange={e => setSendInvite(e.target.checked)} className="accent-coral" />
          Email them an invite
        </label>
        <Button type="submit" disabled={adding || !newEmail.trim()}>
          <UserPlus size={15} className="mr-1.5" /> {adding ? 'Adding…' : 'Add person'}
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 align-bottom">
              <th className="sticky left-0 bg-white text-left font-medium text-gray-500 px-4 py-3 min-w-[240px]">Feature</th>
              <th className="px-3 py-3 text-center font-semibold text-charcoal min-w-[90px]">Everyone</th>
              {sorted.map(p => {
                const isMe = me && p.email.toLowerCase() === me.email.toLowerCase()
                const custom = Object.keys(p.features || {}).length > 0
                return (
                  <th key={p.id} className="px-3 py-3 text-center font-normal min-w-[130px]">
                    <div className="font-semibold text-charcoal truncate max-w-[150px] mx-auto" title={p.email}>{p.name || p.email.split('@')[0]}</div>
                    <div className="text-[11px] text-gray-400 truncate max-w-[150px] mx-auto" title={p.email}>{p.email}</div>
                    <div className="text-[11px] text-gray-400">{lastSeen(p.last_seen_at)}</div>
                    <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px]">
                      {p.role === 'admin' ? (
                        <button
                          type="button"
                          disabled={isMe}
                          onClick={() => setRole(p, 'member')}
                          title={isMe ? 'You can’t remove your own admin access' : 'Make them a standard user'}
                          className="rounded-full bg-coral/10 px-2 py-0.5 text-coral font-medium disabled:cursor-default"
                        >Admin</button>
                      ) : (
                        <button type="button" onClick={() => setRole(p, 'admin')} title="Let them see everything and manage Team access" className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-500 hover:text-charcoal">Make admin</button>
                      )}
                      {custom && p.role !== 'admin' && (
                        <button type="button" onClick={() => resetPerson(p)} title="Clear their own switches so they follow Everyone" className="text-gray-400 hover:text-coral underline">Reset</button>
                      )}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {FEATURE_GROUPS.map(group => {
              const feats = FEATURES.filter(f => f.group === group.id)
              if (!feats.length) return null
              return [
                <tr key={group.id} className="bg-cream/60">
                  <td colSpan={2 + sorted.length} className="sticky left-0 px-4 py-2 text-[11px] uppercase tracking-wider text-gray-400 font-medium">{group.label}</td>
                </tr>,
                ...feats.map(f => (
                  <tr key={f.key} className="border-t border-gray-50">
                    <td className="sticky left-0 bg-white px-4 py-2.5">
                      <div className="text-charcoal font-medium flex items-center gap-2">
                        {f.label}
                        {f.beta && <span className="rounded-full bg-charcoal px-1.5 py-0.5 text-[10px] text-white">Beta</span>}
                      </div>
                      <div className="text-xs text-gray-400">{f.description}</div>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Toggle on={everyoneHas(f.key, everyone)} onChange={on => setEveryoneFeature(f.key, on)} title={`${f.label} for everyone`} />
                    </td>
                    {sorted.map(p => (
                      <td key={p.id} className="px-3 py-2.5 text-center">
                        {p.role === 'admin' ? (
                          <Check size={16} className="inline text-coral/60" aria-label="Admins see everything" />
                        ) : (
                          <Toggle
                            on={memberHas(p, f.key, everyone)}
                            differs={f.key in (p.features || {})}
                            onChange={on => setPersonFeature(p, f.key, on)}
                            title={`${f.label} for ${p.name || p.email}`}
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                )),
              ]
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-gray-400 max-w-2xl">
        Switching a feature off hides it in the app for that person. New features built for testing arrive here marked Beta and start off for Everyone, so only the people you switch on see them.
      </p>
    </div>
  )
}

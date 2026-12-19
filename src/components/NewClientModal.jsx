import { useState } from 'react'
import { Modal } from './Modal'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { supabase } from '../lib/supabase'
import { HOURLY_RATE } from '../lib/constants'
import { useAccess } from '../hooks/useAccess'
import { startChecklist } from '../hooks/useClientChecklists'
import { addServiceToBlueprint } from '../lib/addService'
import { CHECKLIST_SERVICES } from '../lib/checklists'
import { PLANNER_SERVICES, plannerTabLabel } from '../lib/clientTools'

export function generateAbbreviation(name) {
  return name
    .split(/\s+/)
    .filter(w => w.length > 0)
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 5)
}

const STAGE_OPTIONS = [
  { id: 'active', label: 'Client', help: 'A signed client: their Blueprint, plus the plans and tools for the work they have with us.' },
  { id: 'prospect', label: 'Prospect', help: 'Being pitched. Gets a Blueprint; stays out of the client list until you move them across.' },
]

/**
 * Add a client or a prospect, from the Clients page. `addClient` comes from
 * useClients; `onAdded(client, seoRetainer)` fires after the client (and its
 * SEO retainer, when set) is saved. The abbreviation is made from the name;
 * change it later in Edit client if it needs to be different.
 */
export function NewClientModal({ open, onClose, addClient, onAdded, initialStage = 'active', allowStage = true }) {
  const [name, setName] = useState('')
  const [abbreviation, setAbbreviation] = useState('')
  const [stage, setStage] = useState(initialStage)
  const [seoRetainer, setSeoRetainer] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [openedWith, setOpenedWith] = useState(initialStage)
  const [services, setServices] = useState([])
  const { can } = useAccess()
  const toggleService = id => setServices(list => (list.includes(id) ? list.filter(s => s !== id) : [...list, id]))

  // Follow the caller's default when the modal is reopened for a different purpose
  if (open && openedWith !== initialStage) { setOpenedWith(initialStage); setStage(initialStage) }

  function reset() {
    setName(''); setAbbreviation(''); setSeoRetainer(''); setServices([]); setSaving(false); setError(null); setStage(initialStage)
  }
  function close() { onClose(); reset() }

  function handleNameChange(value) {
    setName(value)
    setAbbreviation(generateAbbreviation(value))
  }

  const isProspect = stage === 'prospect'

  // A new client's services go on their Blueprint as running (so the plan
  // tabs show), and the onboarding checklist starts with them. Neither
  // stops the client being added if it fails.
  async function startOnboarding(client) {
    if (can('blueprint')) {
      for (const id of services.filter(s => PLANNER_SERVICES.includes(s))) {
        try { await addServiceToBlueprint(client, id, plannerTabLabel(id)) } catch { /* added from the tabs later */ }
      }
    }
    if (can('onboarding')) {
      try { await startChecklist(client.id, 'onboarding', services) } catch { /* started from the Overview later */ }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    setError(null)
    try {
      const abbr = (abbreviation.trim() || generateAbbreviation(name.trim()) || name.trim().slice(0, 3)).toUpperCase().slice(0, 5)
      const client = await addClient({ name: name.trim(), abbreviation: abbr, stage })
      const amount = isProspect ? 0 : Number(seoRetainer) || 0
      if (client && amount > 0 && supabase) {
        await supabase.from('client_retainers').upsert(
          { client_id: client.id, service_type: 'seo', monthly_amount: amount },
          { onConflict: 'client_id,service_type' }
        )
      }
      if (client && !isProspect) await startOnboarding(client)
      onAdded?.(client, amount)
      close()
    } catch {
      setError('Something went wrong adding the client. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title={isProspect ? 'Add a prospect' : 'Add a client'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">{error}</div>}
        {allowStage && (
          <div>
            <div className="inline-flex h-10 items-center rounded-full border border-sage-line bg-white p-1">
              {STAGE_OPTIONS.map(o => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setStage(o.id)}
                  className={`inline-flex h-8 items-center rounded-full px-4 text-sm font-medium transition-colors ${stage === o.id ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-ink-faint">{STAGE_OPTIONS.find(o => o.id === stage)?.help}</p>
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-ink mb-1">{isProspect ? 'Business name' : 'Client name'}</label>
          <Input id="new-client-name" type="text" value={name} onChange={e => handleNameChange(e.target.value)} placeholder="e.g. Swan River Brewing" required autoFocus />
        </div>
        {!isProspect && (
          <div>
            <label htmlFor="new-client-seo" className="block text-sm font-medium text-ink mb-1">SEO retainer <span className="font-normal text-ink-faint">(optional)</span></label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">$</span>
              <Input id="new-client-seo" type="number" value={seoRetainer} onChange={e => setSeoRetainer(e.target.value)} min={0} placeholder="Per month" className="pl-7" />
            </div>
            <p className="text-xs text-ink-faint mt-1">{Number(seoRetainer) > 0 ? `About ${Math.round(Number(seoRetainer) / HOURLY_RATE)} hours a month at $${HOURLY_RATE}/hr. ` : ''}Other retainers go in Edit client.</p>
          </div>
        )}
        {!isProspect && can('onboarding') && (
          <div>
            <span className="block text-sm font-medium text-ink mb-1">Starting on <span className="font-normal text-ink-faint">(optional)</span></span>
            <div className="flex flex-wrap gap-1.5">
              {CHECKLIST_SERVICES.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleService(s.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${services.includes(s.id) ? 'border-ink bg-ink text-white' : 'border-ink/25 bg-white text-ink-soft hover:border-ink hover:text-ink'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-faint mt-1">Starts their onboarding checklist on the Overview, with the set-up steps for each.</p>
          </div>
        )}
        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" className="flex-1" onClick={close}>Cancel</Button>
          <Button type="submit" className="flex-1" disabled={saving || !name.trim()}>
            {saving ? 'Adding...' : isProspect ? 'Add prospect' : 'Add client'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

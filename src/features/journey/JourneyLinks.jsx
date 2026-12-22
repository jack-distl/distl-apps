// The Customer journey from the other side: the messages a campaign (or any
// plan item) or a Blueprint item carries, shown on its own card and linking
// back to the stage it belongs to. Wrap a client's page in JourneyLinks and
// use CarriedMessages on each card.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAccess } from '../../hooks/useAccess'
import { fetchJourney } from '../../hooks/useCustomerJourney'
import { mockJourneyFor } from '../../lib/mockJourneys'
import { itemMessages, journeyHref, messageOptions, withMessage } from '../../lib/customerJourney'
import { InlineSelect } from '../../components/Inline'
import { cn } from '../../lib/utils'

const JourneyContext = createContext(null)

export function JourneyLinks({ client, children }) {
  const { can } = useAccess()
  const on = can('customer_journey')
  const clientId = client?.id ?? null
  const [data, setData] = useState(null)
  useEffect(() => {
    if (!on || !clientId) { setData(null); return }
    let live = true
    fetchJourney(clientId).then(d => { if (live) setData(d) }).catch(err => console.error('Customer journey links error:', err))
    return () => { live = false }
  }, [on, clientId])

  /** Link a Blueprint item to a message, or take it off. Saves straight away. */
  const setElement = useCallback(async (messageId, elementId, add) => {
    const row = data?.messages.find(m => m.id === messageId)
    if (!row) return
    const rest = (row.element_ids || []).filter(id => id !== elementId)
    const element_ids = add ? [...rest, elementId] : rest
    const put = ids => setData(d => ({ ...d, messages: d.messages.map(m => (m.id === messageId ? { ...m, element_ids: ids } : m)) }))
    put(element_ids)
    if (!supabase) {
      const m = mockJourneyFor(clientId).messages.find(x => x.id === messageId)
      if (m) m.element_ids = element_ids
      return
    }
    const { error } = await supabase.from('journey_messages').update({ element_ids }).eq('id', messageId)
    if (error) { console.error('Customer journey link error:', error); put(row.element_ids || []) }
  }, [data, clientId])

  const value = useMemo(() => {
    if (!data?.audiences.length) return null
    return {
      client,
      options: messageOptions(data.audiences, data.messages),
      forElement: id => data.messages.filter(m => (m.element_ids || []).includes(id)).map(m => m.id),
      setElement,
    }
  }, [data, client, setElement])

  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>
}

export const useJourneyLinks = () => useContext(JourneyContext)

/** The messages something carries, each linking to its place on the Customer journey, with a pick for the team. */
function Messages({ ids, onAdd, onRemove, label, className }) {
  const { client, options } = useJourneyLinks()
  const carried = options.filter(o => ids.includes(o.id))
  const rest = onAdd ? options.filter(o => !ids.includes(o.id)) : []
  if (!carried.length && !rest.length) return null
  return (
    <div className={className}>
      {label && <p className="mb-1.5 text-xs text-ink-faint">{label}</p>}
      {carried.length > 0 && (
        <ul className="space-y-2">
          {carried.map(o => (
            <li key={o.id} className="group/m flex items-start gap-2 text-sm">
              <Link to={journeyHref(client, { audience: o.audienceId, stage: o.stage, message: o.id })} className="min-w-0 flex-1 text-ink hover:text-pink" title="Open it on the Customer journey">
                <span className="block leading-snug">“{o.message}”</span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-ink-faint">{o.audience}, {o.stageLabel} <ArrowRight size={11} /></span>
              </Link>
              {onRemove && (
                <button type="button" onClick={() => onRemove(o)} className="mt-0.5 shrink-0 text-sage-deep opacity-0 hover:text-red-700 focus:opacity-100 group-hover/m:opacity-100" aria-label="Take this message off"><X size={12} /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <InlineSelect
          value={null}
          options={rest.map(o => ({ id: o.id, label: `${o.audience}, ${o.stageLabel}: ${o.message}` }))}
          onChange={id => { const o = rest.find(x => x.id === id); if (o) onAdd(o) }}
          placeholder={carried.length ? 'Add another message' : 'Pick the message it carries'}
          ariaLabel="Message from the Customer journey"
          className={cn('w-full max-w-full truncate text-xs', carried.length > 0 && 'mt-1.5')}
        />
      )}
    </div>
  )
}

/** On a plan item's card. With `onUpdate` the team picks the message; without it, it's read only. */
export function ItemMessages({ item, kindConfig, onUpdate, className }) {
  const links = useJourneyLinks()
  if (!links) return null
  const hasStage = !!kindConfig?.fields.some(f => f.key === 'stage')
  const change = on => o => onUpdate({ detail: withMessage(item.detail, o, on, { hasStage }) })
  return <Messages ids={itemMessages(item)} label="What it says" onAdd={onUpdate && change(true)} onRemove={onUpdate && change(false)} className={className} />
}

/** On a Blueprint item, as a card of its own. */
export function ElementMessages({ element, readOnly = false }) {
  const links = useJourneyLinks()
  if (!links) return null
  const ids = links.forElement(element.id)
  if (!links.options.some(o => ids.includes(o.id)) && (readOnly || !links.options.length)) return null
  return (
    <section className="rounded-3xl border border-sage-line bg-white p-5 sm:p-6">
      <h3 className="mb-3 text-base font-medium text-ink">What it says</h3>
      <Messages ids={ids} onAdd={readOnly ? null : o => links.setElement(o.id, element.id, true)} onRemove={readOnly ? null : o => links.setElement(o.id, element.id, false)} />
    </section>
  )
}

// Customer journey: who a client is talking to, what they say to them at
// each stage, and what carries it. The stages are the plans' own list
// (FUNNEL_STAGES, worded in Settings), so a campaign and a message use the
// same words. Whether a message is live is worked out, never typed:
//
//   Live      something running carries it: a live campaign or other plan
//             item, a Blueprint item On track or Ready for a lift, or a
//             place outside the app that the team typed in
//   Planned   something is lined up to carry it: a plan item that isn't
//             live yet, or a Blueprint item flagged Next move
//   To try    nothing carries it yet. A Blueprint item at Later is what
//             could, so it's suggested, not counted
//
// A stage with nothing live or planned is a gap, and gaps always show to
// the client: the point is that we know about them (Jack, Dec 2026).

import { FUNNEL_STAGES, ITEM_STATUSES, SERVICES, SERVICE_IDS, optionLabel, plannerHref } from './servicePlanner.js'
import { ACTIVE_STATUSES, isNextMove, statusLabel } from './blueprint.js'
import { currentPeriod } from './clientSummary.js'
import { clientPath } from './clientRoutes.js'
import { generateId } from './constants.js'

export const JOURNEY_STAGES = FUNNEL_STAGES
export const MAX_AUDIENCES = 4

/** Where someone is before the first stage, and after each one. */
export const FIRST_STOP = 'Doesn’t know you'
const STOP_AFTER = {
  awareness: 'Knows the name',
  consideration: 'Weighing you up',
  conversion: 'Customer',
  retention: 'Comes back, sends others',
}
export const journeyStops = () => [FIRST_STOP, ...JOURNEY_STAGES.map(s => STOP_AFTER[s.id] || s.label)]

export const MESSAGE_STATUS = {
  live: { label: 'Live' },
  planned: { label: 'Planned' },
  try: { label: 'To try' },
}
const RANK = { live: 0, planned: 1, try: 2 }

export const lines = text => String(text || '').split('\n').map(s => s.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean)
const bySort = (a, b) => (a.sort_order || 0) - (b.sort_order || 0)

export const itemMessages = item => (Array.isArray(item?.detail?.messages) ? item.detail.messages : [])

/** A stage's label, e.g. "Get known". */
export const stageLabel = id => JOURNEY_STAGES.find(s => s.id === id)?.label || id

/** A client's Customer journey, optionally at one audience, stage and message. */
export function journeyHref(client, { audience, stage, message } = {}) {
  const q = new URLSearchParams()
  if (audience) q.set('audience', audience)
  if (stage) q.set('stage', stage)
  if (message) q.set('message', message)
  const query = q.toString()
  return `${clientPath('clients', client, 'journey')}${query ? `?${query}` : ''}`
}

/** The Blueprint with one item open. */
export const blueprintItemHref = (client, elementId) => `${clientPath('clients', client, 'blueprint')}?item=${elementId}`

/**
 * What can carry a message: each service's current plan's items (ended ones
 * left out), then the Blueprint's items.
 * [{ key, type, id, label, source, state: 'live'|'planned'|'later', stateLabel, stage, messages, href, feature }]
 */
export function journeyCarriers({ client, plans = {}, elements = [] } = {}, { now = new Date() } = {}) {
  const out = []
  for (const serviceId of SERVICE_IDS) {
    const cur = currentPeriod(plans[serviceId], now)
    if (!cur) continue
    const source = SERVICES[serviceId].label
    for (const item of cur.period.items || []) {
      if (item.status === 'ended') continue
      const live = item.status === 'live' && cur.when !== 'next'
      out.push({
        key: `plan:${item.id}`, type: 'plan', id: item.id, planId: cur.period.id,
        label: item.title || 'Untitled', source,
        state: live ? 'live' : 'planned', stateLabel: optionLabel(ITEM_STATUSES, item.status === 'live' && !live ? 'planned' : item.status || 'planned'),
        stage: item.detail?.stage || null, messages: itemMessages(item),
        href: `${plannerHref(serviceId, client)}?period=${encodeURIComponent(cur.period.id)}`,
        feature: `plan_${serviceId}`,
      })
    }
  }
  for (const el of elements) {
    const running = ACTIVE_STATUSES.includes(el.status)
    const next = isNextMove(el)
    out.push({
      key: `blueprint:${el.id}`, type: 'blueprint', id: el.id,
      label: el.title || 'Untitled', source: 'Blueprint',
      state: running ? 'live' : next ? 'planned' : 'later',
      stateLabel: !running && next ? 'Next move' : statusLabel(el.status),
      stage: null, messages: null,
      href: blueprintItemHref(client, el.id), feature: 'blueprint',
    })
  }
  return out
}

/** What carries one message, running things first. */
export function carriersOf(message, carriers) {
  const elementIds = new Set(message.element_ids || [])
  const linked = carriers.filter(c => (c.type === 'plan' ? c.messages.includes(message.id) : elementIds.has(c.id)))
  const places = lines(message.places).map((label, i) => ({ key: `place:${i}`, type: 'place', label, source: null, state: 'live', stateLabel: null, href: null }))
  const order = { live: 0, planned: 1, later: 2 }
  return [...linked, ...places].sort((a, b) => order[a.state] - order[b.state])
}

export function messageStatus(carriers) {
  if (carriers.some(c => c.state === 'live')) return 'live'
  if (carriers.some(c => c.state === 'planned')) return 'planned'
  return 'try'
}

/**
 * The whole journey, ready to draw: each audience with its stages in order,
 * each stage with its messages (what's live first) and whether it's a gap.
 */
export function buildCustomerJourney({ client, audiences = [], messages = [], plans = {}, elements = [] } = {}, opts) {
  const carriers = journeyCarriers({ client, plans, elements }, opts)
  const stops = journeyStops()
  return {
    carriers,
    stops,
    audiences: [...audiences].sort(bySort).map(audience => ({
      ...audience,
      momentList: lines(audience.moments),
      stageList: JOURNEY_STAGES.map((stage, i) => {
        const text = audience.stages?.[stage.id] || {}
        const list = messages
          .filter(m => m.audience_id === audience.id && m.stage === stage.id)
          .sort(bySort)
          .map(m => {
            const all = carriersOf(m, carriers)
            return { ...m, status: messageStatus(all), carriers: all.filter(c => c.state !== 'later'), could: all.filter(c => c.state === 'later') }
          })
          .sort((a, b) => RANK[a.status] - RANK[b.status])
        const status = list[0]?.status || 'try'
        return {
          id: stage.id,
          label: stage.label,
          from: stops[i],
          to: stops[i + 1],
          thinking: text.thinking || '',
          holdBack: text.hold_back || '',
          signal: text.signal || '',
          nextStep: text.next_step || '',
          messages: list,
          lead: list[0] || null,
          status,
          gap: status === 'try',
        }
      }),
    })),
  }
}

/** What the client reads as the next move for a stage nothing carries yet. */
export function nextMoveText(stage) {
  if (stage.nextStep) return stage.nextStep
  const could = [...new Set(stage.messages.flatMap(m => m.could.map(c => c.label)))]
  if (could.length) return could.join(', ')
  return stage.messages.length ? 'Work out where this one runs.' : 'The next one to work out.'
}

/**
 * Every message as the plans and the Blueprint list it:
 * { id, message, stage, stageLabel, audience, audienceId }, by audience then stage.
 */
export function messageOptions(audiences = [], messages = []) {
  const stageAt = id => { const i = JOURNEY_STAGES.findIndex(s => s.id === id); return i < 0 ? 99 : i }
  const sorted = [...audiences].sort(bySort)
  return sorted.flatMap(a => messages
    .filter(m => m.audience_id === a.id && (m.message || '').trim())
    .sort((x, y) => stageAt(x.stage) - stageAt(y.stage) || bySort(x, y))
    .map(m => ({ id: m.id, message: m.message, stage: m.stage, stageLabel: stageLabel(m.stage), audience: a.name || 'Untitled', audienceId: a.id })))
}

/** A plan item's detail with a message added or taken off. The first message sets the item's stage when it has none. */
export function withMessage(detail, message, on, { hasStage = false } = {}) {
  const cur = Array.isArray(detail?.messages) ? detail.messages : []
  const next = { ...(detail || {}), messages: on ? [...new Set([...cur, message.id])] : cur.filter(id => id !== message.id) }
  if (on && hasStage && !next.stage) next.stage = message.stage
  return next
}

const nextSort = list => list.reduce((n, x) => Math.max(n, (x.sort_order || 0) + 1), 0)

export const newAudience = (clientId, name, audiences = []) => ({
  id: generateId(), client_id: clientId, name, who: '', moments: '', stages: {}, sort_order: nextSort(audiences),
})

export const newMessage = (audienceId, stage, message, messages = []) => ({
  id: generateId(), audience_id: audienceId, stage, message, proof: '', places: '', element_ids: [],
  sort_order: nextSort(messages.filter(m => m.audience_id === audienceId && m.stage === stage)),
})

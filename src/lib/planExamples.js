// Example plans for each service: a plausible, complete draft the team can
// start from and edit, rather than a blank page. Used by the "Start from an
// example" button in an empty planner.
//
// Examples are never shared, their goal starts with "Example:", and
// settings.example is set. The planner will not share an example with the
// client until the goal has been rewritten (isExamplePlan, withGoal). After
// that the strategy, the cards and the notes shown to the client travel with
// it, so everything but the team-only notes is written in the client's words.

import { createBlankPlan, getService } from './servicePlanner.js'
import { generateId } from './constants.js'

const item = (kind, title, description, detail = {}, status = 'planned') => ({ id: generateId(), kind, title, description, detail, status })
const metric = (label, unit, target, opts = {}) => ({ id: generateId(), label, unit, target, actual: null, lowerIsBetter: !!opts.lowerIsBetter, isPrimary: !!opts.primary, note: opts.note || '' })
const log = (kind, body, isClient = true) => ({ id: generateId(), kind, body, isClient })

const round = (n, to = 10) => Math.round(n / to) * to

const TEMPLATES = {
  google_ads({ retainer, spend }) {
    const budget = spend || (retainer >= 4000 ? 12000 : retainer >= 2500 ? 6000 : 3000)
    const cpl = budget >= 10000 ? 60 : budget >= 5000 ? 75 : 90
    return {
      tier: budget >= 10000 ? 3 : budget >= 5000 ? 2 : 1,
      mediaSpend: budget,
      goal: `Example: ${round(budget / cpl, 5)} enquiries this quarter at or under $${cpl} each`,
      strategy: 'Keep searches for the business name in their own campaign, so the main budget goes on people who have not found us yet. Run one search campaign per core service, closely matched to the searches that bring enquiries, and let Google set the bids once each campaign has 30 enquiries behind it. Show ads again to people who visited the site but did not get in touch.',
      settings: { benchmarking: false, example: true },
      items: [
        item('campaign', 'Brand search', 'Catches people already searching for the business by name; cheap, and they are ready to talk.', { stage: 'conversion', type: 'search', audience: 'Service area · searches for the business name', share: 10 }, 'live'),
        item('campaign', 'Core service · Search', 'Ads on the searches for the main service.', { stage: 'conversion', type: 'search', audience: 'Service area · people looking for the service', share: 45 }, 'live'),
        item('campaign', 'Secondary service · Search', 'The second service line, with its own landing page.', { stage: 'conversion', type: 'search', audience: 'Service area · people looking for the service', share: 25 }),
        item('campaign', 'Follow-up ads for past visitors', 'Banner and YouTube ads for people who visited in the last 30 days without getting in touch.', { stage: 'consideration', type: 'display', audience: 'Site visitors, 30 days', share: 20 }),
      ],
      metrics: [
        metric('Leads', 'number', round(budget / cpl, 5), { primary: true, note: 'Form fills plus tracked calls over 60 seconds.' }),
        metric('Cost per lead', 'currency', cpl, { lowerIsBetter: true }),
        metric('Share of searches we showed up for', 'percent', 60, { note: 'Not counting searches for the business name.' }),
      ],
      log: [
        log('action', 'Account rebuilt into three parts: searches for the business name, the core service, and follow-up ads, each with its own landing page.'),
        log('recommendation', 'Check the searches that trigger the ads every fortnight for the first month, and block the ones that waste money, before raising the budget.'),
        log('recommendation', 'Replace this example with the real plan: goal, budget, campaigns, targets. Everything is editable.', false),
      ],
    }
  },

  paid_social({ retainer, spend }) {
    const budget = spend || (retainer >= 4500 ? 8000 : retainer >= 3000 ? 5000 : 3000)
    const cpl = budget >= 8000 ? 45 : budget >= 5000 ? 60 : 80
    return {
      tier: budget >= 8000 ? 3 : budget >= 5000 ? 2 : 1,
      mediaSpend: budget,
      goal: `Example: ${round(budget / cpl, 5)} enquiries from Facebook and Instagram this quarter at under $${cpl} each`,
      strategy: 'Four weeks of reaching new people and sending them to the site first, so the platform learns who responds, then add enquiry ads for the people who have already shown interest. New ads every three weeks from the quarterly shoot; the client supplies offers and seasonal timing.',
      settings: { creatives: budget >= 8000 ? 30 : budget >= 5000 ? 20 : 10, benchmarking: true, example: true },
      items: [
        item('campaign', 'Awareness · Reels', 'Short reels to a broad audience in the service area.', { stage: 'awareness', type: 'meta', audience: 'Adults 25–60 · service area', share: 35 }, 'live'),
        item('campaign', 'Consideration · Traffic', 'Carousels of work and reviews for people who watched the videos, and people like them.', { stage: 'consideration', type: 'instagram', audience: 'Watched a quarter of a video · people like past customers', share: 25 }),
        item('campaign', 'Conversion · Lead form', 'Enquiry forms inside Facebook and Instagram for people who already know us, once the first month is done.', { stage: 'conversion', type: 'meta', audience: 'Engaged in the last 90 days · site visitors', share: 40 }),
      ],
      metrics: [
        metric('Leads', 'number', round(budget / cpl, 5), { primary: true }),
        metric('Cost per lead', 'currency', cpl, { lowerIsBetter: true }),
        metric('Conversions', 'number', round(budget / cpl / 4, 1), { note: 'Booked jobs from those leads, as reported by the client.' }),
      ],
      log: [
        log('action', 'Tracking installed on the site so every enquiry is counted; the first campaign is live while the platform learns.'),
        log('recommendation', 'Brief the next round of ads from which openings held people’s attention in the first fortnight.'),
        log('recommendation', 'Replace this example with the real plan. Benchmarking is ticked because a new account has no target yet.', false),
      ],
    }
  },

  organic_social({ retainer }) {
    const posts = retainer >= 6000 ? 14 : retainer >= 4000 ? 12 : 8
    return {
      tier: retainer >= 6000 ? 3 : retainer >= 4000 ? 2 : 1,
      goal: 'Example: Make Instagram the channel people check before they buy, and grow it 20% over the half-year',
      strategy: 'Instagram carries the brand; Facebook is for events and the community. Shoots feed a bank of reels and stills, the specialist posts on a fixed rhythm, and the client supplies stories from the floor.',
      settings: { postsPerMonth: posts, shoots: retainer >= 4000 ? 'quarterly' : 'biannual', tone: 'Warm, plain-spoken, confident', example: true },
      items: [
        item('channel', 'Instagram', 'The brand channel.', { platform: 'instagram', goal: 'Grow followers 20% with engagement above 4%', cadence: Math.round(posts * 0.65) }, 'live'),
        item('channel', 'Facebook', 'Events, community, reviews.', { platform: 'facebook', goal: 'Fill events; a steady stream of reviews', cadence: Math.round(posts * 0.35) }, 'live'),
        item('pillar', 'Our work', 'Finished projects and products, before and after.', { share: 40, formats: 'Reels, carousels' }, 'live'),
        item('pillar', 'The people', 'The team, the founders, the regulars.', { share: 25, formats: 'Reels, stories' }, 'live'),
        item('pillar', 'Behind the scenes', 'How it is made, what a day looks like.', { share: 20, formats: 'Stories, reels' }, 'live'),
        item('pillar', 'Offers and events', 'Promotions, launches, open days.', { share: 15, formats: 'Stills, stories, events' }, 'live'),
      ],
      metrics: [
        metric('Instagram followers', 'number', 5000, { primary: true, note: 'Set the target from the count at the start of the period.' }),
        metric('Engagement rate', 'percent', 4),
        metric('Organic reach', 'number', 40000, { note: 'Monthly average.' }),
      ],
      log: [
        log('action', 'Profiles refreshed: bios, highlights, cover images aligned to the strategy deck.'),
        log('recommendation', 'Weight the second quarter towards reels; they reach three times further than stills for most accounts.'),
        log('recommendation', 'Replace this example with the real strategy from the workshop and deck.', false),
      ],
    }
  },

  email({ retainer }) {
    const campaigns = retainer >= 4000 ? 3 : retainer >= 2000 ? 2 : 1
    return {
      tier: retainer >= 4000 ? 3 : retainer >= 2000 ? 2 : 1,
      goal: 'Example: Get the welcome and win-back emails running and lift newsletter click rate to 3%',
      strategy: 'Two automatic email series do the steady work in the background; the monthly sends stay short and lead with one thing. The list is split into groups before the first send so nobody gets everything.',
      settings: { audience: 'b2c', esp: 'mailchimp', campaignsPerMonth: campaigns, templates: campaigns, example: true },
      items: [
        item('flow', 'Welcome series', 'Who we are, what to expect, one clear next step.', { trigger: 'New subscriber', emails: 3 }, 'live'),
        item('flow', 'Win-back', 'Three emails for contacts quiet for six months.', { trigger: 'No open or click in 180 days', emails: 3 }),
        item('campaign', 'Monthly newsletter', 'One lead story, one offer, one piece of proof.', { segment: 'Opened or clicked in the last 90 days' }, 'live'),
        item('campaign', 'Seasonal launch', 'The quarter’s main promotion, with a follow-up to people who did not open it.', { segment: 'All subscribers' }),
      ],
      metrics: [
        metric('Click rate', 'percent', 3, { primary: true }),
        metric('Open rate', 'percent', 40),
        metric('List growth', 'number', 300, { note: 'Net new subscribers over the quarter.' }),
        metric('Unsubscribe rate', 'percent', 0.3, { lowerIsBetter: true }),
      ],
      log: [
        log('action', 'Templates built and approved; welcome flow live.'),
        log('recommendation', 'After the first two sends, move the main button in the newsletter up to where people see it without scrolling.'),
        log('recommendation', 'Replace this example with the real programme: platform, flows, segments, targets.', false),
      ],
    }
  },
}

/**
 * A complete example draft for a service, shaped to what we know about the
 * client (monthly retainer for the service, media budget if known).
 */
export function buildExamplePlan(serviceId, { retainer = 0, spend = null } = {}) {
  const service = getService(serviceId)
  const build = TEMPLATES[serviceId]
  if (!service || !build) return null
  const base = createBlankPlan(serviceId)
  const t = build({ retainer: Number(retainer) || 0, spend: spend ? Number(spend) : null })
  return {
    ...base,
    ...t,
    retainer: retainer > 0 ? Number(retainer) : null,
    mediaSpend: t.mediaSpend ?? null,
    isPublished: false,
    result: 'pending',
    summary: '',
  }
}

const EXAMPLE_GOAL = /^\s*example\s*:/i

/** An example that has not been rewritten yet. It cannot be shared with the client. */
export const isExamplePlan = plan => !!plan?.settings?.example || EXAMPLE_GOAL.test(plan?.goal || '')

/**
 * The patch for a new goal. Writing a real goal (not empty, not "Example: …")
 * drops the example flag, so the plan can then be shared.
 */
export function withGoal(plan, goal) {
  if (!plan?.settings?.example || !goal.trim() || EXAMPLE_GOAL.test(goal)) return { goal }
  const { example, ...settings } = plan.settings
  return { goal, settings }
}

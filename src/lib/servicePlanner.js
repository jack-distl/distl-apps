// The Service Planner: one engine, one config per marketing service.
//
// Distl's retainer services follow the same rhythm, written up in the Monday
// docs "[Service] - Retainer Pricing & Workflow": a set-up month, a tiered
// retainer, a goal set for the period (a quarter for paid media and email,
// half a year for organic social), a structure the specialist builds
// (campaigns, content pillars, automations), and a monthly/quarterly review
// that answers the same three questions every time: are we on track, what
// was actioned and what was the impact, what do we recommend next.
//
// The SEO plan already does this for SEO. These configs describe the
// equivalent for the other services so a single planner (features/planner)
// can render each one: the internal editor, the client view and the
// long-term record of goals against outcomes. Everything client-facing here
// is deliberately about strategy and results, never dates or task execution;
// Monday keeps doing that.
//
// Vocabulary is kept in step with the Monday boards ("Tier 1/2/3", "Monthly
// Media Budget", "Posts/Month", "Channel/s") so the two never disagree.
// Internally a plan covers a "period"; client copy names the cadence
// ("quarter", "half-year": `periodNoun`).
//
// Tier, retainer, media budget and the plan settings (`settingsFields`) sit
// in one collapsed "Commercials and settings" row. Only the media budget and
// the benchmarking flag reach the client view.

import { getPeriodLabel, calculatePeriodMonths, generateId } from './constants.js'
import { clientSlug } from './clientRoutes.js'
import { resolveList } from './optionLists.js'

// ─── Shared vocab ─────────────────────────────────────────────

// Keys are fixed; the words in these three lists are editable in Settings.
const fromKeys = list => list.map(({ key, ...m }) => ({ id: key, ...m }))

// The stages of the customer journey: campaigns are grouped by them and the
// Customer journey tab lays its messages out along them, in the same words.
export const FUNNEL_STAGES = fromKeys(resolveList('planner.funnel_stages', [
  { key: 'awareness', label: 'Get known', hint: 'Reach new people who match the audience.' },
  { key: 'consideration', label: 'Get considered', hint: 'Bring interested people to the site or profile.' },
  { key: 'conversion', label: 'Get chosen', hint: 'Turn interest into enquiries, bookings or sales.' },
  { key: 'retention', label: 'Get passed on', hint: 'Keep existing customers buying and referring.' },
]))

const ITEM_STATUS_COLORS = { planned: 'bg-sage text-ink-soft', live: 'bg-green-50 text-green-700', paused: 'bg-amber-50 text-amber-700', ended: 'bg-sage text-ink-faint' }
export const ITEM_STATUSES = fromKeys(resolveList('planner.item_statuses', [
  { key: 'planned', label: 'Planned' },
  { key: 'live', label: 'Live' },
  { key: 'paused', label: 'Paused' },
  { key: 'ended', label: 'Ended' },
])).map(s => ({ ...s, color: ITEM_STATUS_COLORS[s.id] }))

const RESULT_COLORS = { pending: 'bg-sage text-ink-soft', met: 'bg-green-50 text-green-700', partial: 'bg-amber-50 text-amber-700', missed: 'bg-red-50 text-red-700' }
export const PLAN_RESULTS = fromKeys(resolveList('planner.results', [
  { key: 'pending', label: 'In progress', client: 'In progress' },
  { key: 'met', label: 'Goal met', client: 'Goal met' },
  { key: 'partial', label: 'Partly met', client: 'Partly met' },
  { key: 'missed', label: 'Short of the goal', client: 'Short of the goal' },
])).map(r => ({ ...r, color: RESULT_COLORS[r.id] }))

// The tiers from the Monday workflow docs. The planner records which one a
// client is on; what each tier includes and costs lives in the doc (`doc`).
const TIERS = [{ tier: 1 }, { tier: 2 }, { tier: 3 }]

// The review questions every service asks, straight from the workflow docs.
// Each note has its own "shown to the client" switch (isClient).
export const LOG_KINDS = [
  { id: 'action', label: 'What we did', prompt: 'What was actioned this period?', client: true },
  { id: 'outcome', label: 'What happened', prompt: 'What was the impact? Did we meet the goal, and what drove that?', client: true },
  { id: 'recommendation', label: "What's next", prompt: 'Recommended improvements for the coming period.', client: true },
]

// Notes written before the notes were simplified used a fourth, internal-only
// kind. They are still shown to the team, under the question named here, and
// never to the client; new notes cannot use it.
export const LEGACY_LOG_KINDS = { learning: 'outcome' }

export const METRIC_UNITS = [
  { id: 'number', label: '#' },
  { id: 'currency', label: '$' },
  { id: 'percent', label: '%' },
  { id: 'multiple', label: '×' },
]

const PLATFORM_TYPES = {
  google_ads: ['Search', 'Shopping', 'Performance Max', 'Display', 'YouTube', 'Demand Gen'],
  paid_social: ['Meta', 'Instagram', 'Pinterest', 'LinkedIn', 'TikTok'],
}

const SOCIAL_PLATFORMS = ['Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'Pinterest', 'YouTube', 'X']

const asOptions = list => list.map(v => ({ id: v.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label: v }))

// ─── Per-service configs ──────────────────────────────────────

const paidCampaignKind = service => ({
  kind: 'campaign',
  label: 'Campaign',
  plural: 'Campaigns',
  hint: 'How the account is structured. One card per campaign the specialist runs; the stage is what the client view groups by, and the same four stages run along the Customer journey.',
  groupBy: 'stage',
  // Campaigns can carry their own targets, which add up into the account's.
  targets: true,
  fields: [
    { key: 'stage', label: 'Stage', type: 'select', options: FUNNEL_STAGES, client: true },
    { key: 'type', label: 'Type', type: 'select', options: asOptions(PLATFORM_TYPES[service]), client: true },
    { key: 'audience', label: 'Targeting', type: 'text', placeholder: 'e.g. Perth metro, in-market for renovations', client: true },
    { key: 'share', label: 'Budget share', type: 'percent', client: true },
  ],
})

const PAID_METRICS = [
  { label: 'Conversions', unit: 'number' },
  { label: 'Cost per conversion', unit: 'currency', lowerIsBetter: true },
  { label: 'Leads', unit: 'number' },
  { label: 'Cost per lead', unit: 'currency', lowerIsBetter: true },
  { label: 'Conversion value', unit: 'currency' },
  { label: 'Return on ad spend (ROAS)', unit: 'multiple' },
  { label: 'Impression share', unit: 'percent' },
]

const PAID_GOAL_EXAMPLES = [
  'Match last quarter’s leads',
  'Match last quarter’s purchase value',
  '200 conversions this quarter',
  '$50,000 in purchase conversion value',
]

export const SERVICES = {
  google_ads: {
    id: 'google_ads',
    label: 'Google Ads',
    app: 'paid-media',
    retainerKey: 'google_ads',
    periodMonths: 3,
    periodNoun: 'quarter',
    accent: 'blue',
    intro: 'A quarterly conversion goal, the campaign structure built to reach it, and how it went.',
    goalPlaceholder: 'e.g. Match last quarter’s leads at a lower cost per lead',
    goalExamples: PAID_GOAL_EXAMPLES,
    goalHint: 'The conversion goal is mandatory for specialist direction. New accounts without a data-driven target spend the first 3 months benchmarking. Tier 3 sets the goal monthly; Tiers 1 and 2 quarterly.',
    strategyLabel: 'Strategy',
    strategyPlaceholder: 'The approach for this quarter in a few sentences: bidding strategy, staggered start, landing pages, seasonality the client flagged.',
    budget: { spend: true, retainer: true, spendLabel: 'Monthly media budget', spendHint: 'What the client spends on media each month, not the retainer. Shown to the client as Media budget / month. Recommended $2k–10k (Tier 1), $5k–50k (Tier 2), $10k–50k+ (Tier 3).' },
    tiers: TIERS,
    settingsFields: [
      { key: 'benchmarking', label: 'Benchmarking period', type: 'toggle', hint: 'Tick when this is one of the first 3 months of a new account and the numbers set the baseline rather than chase a target.' },
    ],
    itemKinds: [paidCampaignKind('google_ads')],
    // The AM / specialist split of the hours, from the DM Client Health Check board.
    hours: { am: 0.3, specialistLabel: 'Specialist' },
    metricPresets: PAID_METRICS,
    clientCopy: { structure: 'Campaign structure', scoreboard: 'The numbers', review: 'The quarter in review', history: 'Quarter by quarter' },
  },

  paid_social: {
    id: 'paid_social',
    label: 'Paid social',
    app: 'paid-media',
    retainerKey: 'social_media',
    periodMonths: 3,
    periodNoun: 'quarter',
    accent: 'purple',
    intro: 'A quarterly conversion goal, the full-funnel campaign plan built to reach it, the creative it needs, and how it went.',
    goalPlaceholder: 'e.g. 200 conversions at under $60 each',
    goalExamples: PAID_GOAL_EXAMPLES,
    goalHint: 'The conversion goal is mandatory for specialist direction. New accounts spend the first 3 months benchmarking. Tier 1 accounts with several objectives start staggered: 4 weeks of awareness/traffic, then conversions.',
    strategyLabel: 'Strategy',
    strategyPlaceholder: 'The approach for this quarter: funnel stages, audiences, creative rotation, seasonality the client flagged.',
    budget: { spend: true, retainer: true, spendLabel: 'Monthly media budget', spendHint: 'What the client spends on media each month, not the retainer. Shown to the client as Media budget / month. Recommended $2k–10k (Tier 1), $5k–50k (Tiers 2 and 3).' },
    tiers: TIERS,
    settingsFields: [
      { key: 'creatives', label: 'Creatives this quarter', type: 'number', hint: 'Healthy rotation needs a steady flow of new ads: at least 10, 20 or 30 a quarter by tier.' },
      { key: 'benchmarking', label: 'Benchmarking period', type: 'toggle', hint: 'Tick when this is one of the first 3 months of a new account.' },
    ],
    itemKinds: [paidCampaignKind('paid_social')],
    // The AM / specialist split of the hours, from the DM Client Health Check board.
    hours: { am: 0.3, specialistLabel: 'Specialist' },
    metricPresets: PAID_METRICS,
    clientCopy: { structure: 'Campaign structure', scoreboard: 'The numbers', review: 'The quarter in review', history: 'Quarter by quarter' },
  },

  organic_social: {
    id: 'organic_social',
    label: 'Organic social',
    app: 'social',
    retainerKey: 'social_media',
    periodMonths: 6,
    periodNoun: 'half-year',
    accent: 'pink',
    intro: 'Channel goals set for the half-year, the content pillars and cadence that serve them, and how the channels moved.',
    goalPlaceholder: 'e.g. Establish Instagram as the go-to channel for our trade audience',
    goalExamples: ['Grow Instagram followers 20% while lifting engagement rate', 'Build a consistent LinkedIn presence for the leadership team', 'Turn Facebook into the community channel for the shopping centre'],
    goalHint: 'Channel goals are set annually (Tier 1) or every six months (Tiers 2 and 3), out of the workshop and strategy deck.',
    strategyLabel: 'Strategy',
    strategyPlaceholder: 'The strategy from the deck in a few sentences: audience, voice, what each platform is for, how shoots feed the calendar.',
    budget: { spend: false, retainer: true },
    tiers: TIERS,
    settingsFields: [
      { key: 'postsPerMonth', label: 'Posts per month', type: 'number', hint: '6–8, 10–12 or 12–16 by tier, across all channels.' },
      { key: 'shoots', label: 'Content shoots', type: 'select', options: [
        { id: 'biannual', label: 'Photo and video every six months' },
        { id: 'quarterly', label: 'Quarterly photo + video' },
        { id: 'client', label: 'Client supplied' },
      ] },
      { key: 'tone', label: 'Tone of voice', type: 'text', placeholder: 'e.g. Warm, plain-spoken, a little cheeky' },
    ],
    itemKinds: [
      {
        kind: 'channel',
        label: 'Channel',
        plural: 'Channels',
        hint: 'One per platform we post to, with what that channel is for.',
        targets: true,
        fields: [
          { key: 'platform', label: 'Platform', type: 'select', options: asOptions(SOCIAL_PLATFORMS), client: true },
          { key: 'goal', label: 'Channel goal', type: 'text', placeholder: 'e.g. Reach homeowners 35–55 in Perth’s northern suburbs', client: true },
          { key: 'cadence', label: 'Posts per month', type: 'number', client: true },
        ],
      },
      {
        kind: 'pillar',
        label: 'Content pillar',
        plural: 'Content pillars',
        hint: 'The three to five themes every post belongs to, from the strategy deck.',
        fields: [
          { key: 'share', label: 'Share of content', type: 'percent', client: true },
          { key: 'formats', label: 'Formats', type: 'text', placeholder: 'Reels, carousels, stories', client: true },
        ],
      },
    ],
    // The AM / specialist split of the hours, from the DM Client Health Check board.
    hours: { am: 0.3, specialistLabel: 'Specialist' },
    metricPresets: [
      { label: 'Followers', unit: 'number' },
      { label: 'Follower growth', unit: 'percent' },
      { label: 'Organic reach', unit: 'number' },
      { label: 'Engagement rate', unit: 'percent' },
      { label: 'Engagements', unit: 'number' },
      { label: 'Profile visits', unit: 'number' },
      { label: 'Website clicks', unit: 'number' },
    ],
    clientCopy: { structure: 'Channels and content pillars', scoreboard: 'How the channels moved', review: 'The half-year in review', history: 'Half-year by half-year' },
  },

  email: {
    id: 'email',
    label: 'Email',
    app: 'email',
    retainerKey: 'email',
    periodMonths: 3,
    periodNoun: 'quarter',
    accent: 'amber',
    intro: 'What the email programme is for this quarter, the automations that run in the background, the campaign themes, and what the list did.',
    goalPlaceholder: 'e.g. Recover 5% of abandoned carts and lift newsletter click rate to 3%',
    goalExamples: ['Launch the welcome and abandoned-cart flows and get them converting', 'Grow the list 15% and hold unsubscribes under 0.3%', 'Lift click rate to 3% with tighter segmentation'],
    goalHint: 'Quarterly reviews compile 3-month trends, best content, send-time and subject-line learnings, and plan the next 3 months of campaigns.',
    strategyLabel: 'Strategy',
    strategyPlaceholder: 'The programme in a few sentences: who we email, how often, what the automations do, what the campaigns are for.',
    budget: { spend: false, retainer: true },
    tiers: TIERS,
    settingsFields: [
      { key: 'audience', label: 'Audience', type: 'select', options: [{ id: 'b2c', label: 'B2C' }, { id: 'b2b', label: 'B2B' }] },
      { key: 'esp', label: 'Email platform', type: 'select', options: asOptions(['Mailchimp', 'Klaviyo', 'Campaign Monitor', 'HubSpot', 'ActiveCampaign', 'Other']) },
      { key: 'campaignsPerMonth', label: 'Campaigns per month', type: 'number', hint: '1, 2 or 3 by tier.' },
      { key: 'templates', label: 'Custom templates', type: 'number', hint: '1, 2 or 3 modular Stripo templates by tier.' },
    ],
    itemKinds: [
      {
        kind: 'flow',
        label: 'Automation',
        plural: 'Automations',
        hint: 'The flows that run on their own once built: welcome series, abandoned cart, post-purchase, lead nurture, renewals.',
        targets: true,
        fields: [
          { key: 'trigger', label: 'Trigger', type: 'text', placeholder: 'e.g. New subscriber · Cart abandoned 1h', client: true },
          { key: 'emails', label: 'Emails in flow', type: 'number', client: true },
        ],
      },
      {
        kind: 'campaign',
        label: 'Campaign theme',
        plural: 'Campaign themes',
        hint: 'What the one-off sends this quarter are about (launches, seasonal, events), without the calendar.',
        fields: [
          { key: 'segment', label: 'Segment', type: 'text', placeholder: 'e.g. Engaged 90 days · Past purchasers', client: true },
        ],
      },
    ],
    // The AM / specialist split of the hours, from the DM Client Health Check board.
    hours: { am: 1, specialistLabel: 'Specialist' },
    metricPresets: [
      { label: 'Open rate', unit: 'percent' },
      { label: 'Click rate', unit: 'percent' },
      { label: 'Conversions', unit: 'number' },
      { label: 'Revenue from email', unit: 'currency' },
      { label: 'List growth', unit: 'number' },
      { label: 'Unsubscribe rate', unit: 'percent', lowerIsBetter: true },
    ],
    clientCopy: { structure: 'Automations and campaigns', scoreboard: 'What the list did', review: 'The quarter in review', history: 'Quarter by quarter' },
  },
}

export const SERVICE_IDS = Object.keys(SERVICES)

// The route groups. Every planner page is the same screen; these only decide
// the URL (/paid-media/:client/:service, /social/:client, /email/:client).
// Paid media carries the service in the path because it has two.
export const PLANNER_APPS = [
  {
    id: 'paid-media',
    name: 'Paid media plan',
    short: 'Paid Media',
    description: 'Quarterly conversion goals, campaign structure, media budget and outcomes for Google Ads and Paid social.',
    services: ['google_ads', 'paid_social'],
    href: '/paid-media',
  },
  {
    id: 'social',
    name: 'Organic social plan',
    short: 'Social',
    description: 'Channel goals, content pillars and cadence for Organic social, and how the channels moved.',
    services: ['organic_social'],
    href: '/social',
  },
  {
    id: 'email',
    name: 'Email plan',
    short: 'Email',
    description: 'The email programme by quarter: automations, campaign themes, list metrics and what we learned.',
    services: ['email'],
    href: '/email',
  },
]

export const getService = id => SERVICES[id] || null
export const getPlannerApp = id => PLANNER_APPS.find(a => a.id === id) || null

/** Route to a client's plan for a service (a client, or a URL segment). Single-service apps omit the service segment. */
export function plannerHref(serviceId, client) {
  const service = getService(serviceId)
  if (!service) return '/'
  const app = getPlannerApp(service.app)
  const base = `${app.href}/${clientSlug(client)}`
  return app.services.length > 1 ? `${base}/${serviceId}` : base
}

// ─── Helpers ─────────────────────────────────────────────────

export function optionLabel(options, id) {
  // A value that isn't on the list is one the team typed (Custom): show it as is.
  return (options || []).find(o => o.id === id)?.label || (id == null ? '' : String(id))
}

export function planPeriodLabel(plan) {
  return getPeriodLabel(plan.startMonth, plan.startYear, plan.endMonth, plan.endYear)
}

export function planMonths(plan) {
  return calculatePeriodMonths(plan.startMonth, plan.startYear, plan.endMonth, plan.endYear)
}

/** Format a metric value for its unit; null/undefined render as an em dash. */
export function formatMetric(value, unit) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '—'
  const n = Number(value)
  switch (unit) {
    case 'currency':
      return '$' + (Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
    case 'percent':
      return `${Number.isInteger(n) ? n : n.toFixed(1)}%`
    case 'multiple':
      return `${Number.isInteger(n) ? n : n.toFixed(1)}×`
    default:
      return Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 1 })
  }
}

/**
 * Where a metric landed against its target: 'met', 'close' (within 10%),
 * 'missed', or null when either number is missing. Honours lowerIsBetter.
 */
export function metricStatus(metric) {
  const t = metric.target, a = metric.actual
  if (t === null || t === undefined || a === null || a === undefined || t === '' || a === '') return null
  const target = Number(t), actual = Number(a)
  if (Number.isNaN(target) || Number.isNaN(actual)) return null
  const good = metric.lowerIsBetter ? actual <= target : actual >= target
  if (good) return 'met'
  if (target === 0) return 'missed'
  const gap = Math.abs(actual - target) / Math.abs(target)
  return gap <= 0.1 ? 'close' : 'missed'
}

/** Percentage of the target reached, capped for display (0–150). Null without both numbers. */
export function metricProgress(metric) {
  const t = Number(metric.target), a = Number(metric.actual)
  if (metric.target == null || metric.actual == null || metric.target === '' || metric.actual === '' || Number.isNaN(t) || Number.isNaN(a) || t === 0) return null
  const raw = metric.lowerIsBetter ? (t / a) * 100 : (a / t) * 100
  if (!Number.isFinite(raw)) return null
  return Math.max(0, Math.min(150, raw))
}

/** The metric a plan leads with: the one flagged primary, else the first. */
export function primaryMetric(plan) {
  const metrics = plan?.metrics || []
  return metrics.find(m => m.isPrimary) || metrics[0] || null
}

/** Suggest a plan result from its metrics when the team has not set one. */
export function suggestResult(plan) {
  const statuses = (plan.metrics || []).map(metricStatus).filter(Boolean)
  if (!statuses.length) return 'pending'
  if (statuses.every(s => s === 'met')) return 'met'
  if (statuses.every(s => s === 'missed')) return 'missed'
  return 'partial'
}

/** Group items of a kind by a field (e.g. campaigns by funnel stage), in option order. */
export function groupItems(items, kindConfig) {
  const list = items.filter(i => i.kind === kindConfig.kind)
  if (!kindConfig.groupBy) return [{ id: 'all', label: null, items: list }]
  const field = kindConfig.fields.find(f => f.key === kindConfig.groupBy)
  const groups = (field?.options || []).map(o => ({ id: o.id, label: o.label, hint: o.hint, items: list.filter(i => i.detail?.[kindConfig.groupBy] === o.id) }))
  const rest = list.filter(i => !field?.options.some(o => o.id === i.detail?.[kindConfig.groupBy]))
  // A stage the team typed themselves gets a group of its own, in the order first used.
  const own = [...new Set(rest.map(i => i.detail?.[kindConfig.groupBy]).filter(v => typeof v === 'string' && v.trim()))]
  own.forEach(v => groups.push({ id: `own-${v}`, label: v, items: rest.filter(i => i.detail?.[kindConfig.groupBy] === v) }))
  const unset = rest.filter(i => !own.includes(i.detail?.[kindConfig.groupBy]))
  if (unset.length) groups.push({ id: 'other', label: 'Other', items: unset })
  return groups.filter(g => g.items.length)
}

/** Log entries of a kind, client-facing ones only when asked. */
export function logEntries(plan, kind, clientOnly = false) {
  return (plan.log || []).filter(e => e.kind === kind && (!clientOnly || e.isClient !== false))
}

/** True for a note of a retired kind: shown to the team, never to the client. */
export const isLegacyNote = entry => Object.prototype.hasOwnProperty.call(LEGACY_LOG_KINDS, entry?.kind)

/** The notes the team sees under one review question, legacy notes included. */
export function notesFor(log, kind) {
  return (log || []).filter(e => e.kind === kind || LEGACY_LOG_KINDS[e.kind] === kind)
}

/**
 * The long-term record: every published plan (or every plan, internally)
 * oldest first, with its period label, result and headline metric.
 */
export function planHistory(plans, { publishedOnly = false } = {}) {
  return [...plans]
    .filter(p => !publishedOnly || p.isPublished)
    .sort((a, b) => (a.startYear - b.startYear) || (a.startMonth - b.startMonth))
    .map(p => {
      const metric = primaryMetric(p)
      return {
        id: p.id,
        label: planPeriodLabel(p),
        goal: p.goal,
        result: p.result || 'pending',
        isPublished: p.isPublished,
        metric: metric ? { label: metric.label, target: formatMetric(metric.target, metric.unit), actual: formatMetric(metric.actual, metric.unit), status: metricStatus(metric) } : null,
      }
    })
}

/** A new, empty plan starting this month and running the service's period length. */
export function createBlankPlan(serviceId, { startMonth, startYear } = {}) {
  const service = getService(serviceId)
  const now = new Date()
  const sm = startMonth || now.getMonth() + 1
  const sy = startYear || now.getFullYear()
  const span = (service?.periodMonths || 3) - 1
  const endIndex = sm - 1 + span
  return {
    id: generateId(),
    service: serviceId,
    startMonth: sm,
    startYear: sy,
    endMonth: (endIndex % 12) + 1,
    endYear: sy + Math.floor(endIndex / 12),
    tier: null,
    goal: '',
    strategy: '',
    summary: '',
    result: 'pending',
    retainer: null,
    mediaSpend: null,
    settings: {},
    isPublished: false,
    items: [],
    metrics: [],
    log: [],
    attachments: [],
  }
}

/**
 * The next period after `plan`. Carries over the strategy, the commercials
 * and settings (the hours buffers too), and (by default) the structure and
 * the targets; starts with
 * no goal, no actuals, no notes, no visuals, no result or summary, not
 * shared.
 */
export function rolloverPlan(plan, { keepItems = true, keepMetrics = true } = {}) {
  const months = planMonths(plan)
  const items = keepItems ? plan.items.map(i => ({ ...i, id: generateId() })) : []
  const startIndex = plan.endYear * 12 + (plan.endMonth - 1) + 1
  const endIndex = startIndex + months - 1
  return {
    ...plan,
    id: generateId(),
    startMonth: (startIndex % 12) + 1,
    startYear: Math.floor(startIndex / 12),
    endMonth: (endIndex % 12) + 1,
    endYear: Math.floor(endIndex / 12),
    goal: '',
    summary: '',
    result: 'pending',
    isPublished: false,
    items,
    metrics: keepMetrics ? plan.metrics.map(m => ({ ...m, id: generateId(), actual: null, note: '' })) : [],
    log: [],
    attachments: [],
  }
}

// ─── Visuals ─────────────────────────────────────────────────
// The screenshots on a plan: the ads, the posts, the emails. Stored in
// service_plan_attachments, uploaded through the Blueprint's upload route,
// and shown to the client as a gallery.

export const VISUAL_ACCEPT = '.jpg,.jpeg,.png,.gif,.webp,.pdf,image/jpeg,image/png,image/gif,image/webp,application/pdf'

/** A caption from a file name: "meta-ad-kitchens_v2.png" → "Meta ad kitchens v2". */
export function captionFromFilename(name) {
  const base = String(name || '').replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : ''
}

/** An attachment row for an uploaded file, appended after the plan's others. */
export function createAttachment(plan, uploaded, file) {
  const list = plan?.attachments || []
  return {
    id: generateId(),
    kind: 'file',
    title: captionFromFilename(uploaded?.filename || file?.name),
    url: uploaded.url,
    thumb_url: uploaded.thumb_url || null,
    media_id: null,
    storage_path: uploaded.storage_path || null,
    mime: uploaded.mime || file?.type || null,
    size: uploaded.size || file?.size || null,
    sort_order: list.length ? Math.max(...list.map(a => a.sort_order ?? 0)) + 1 : 0,
  }
}

export function createItem(kindConfig) {
  const detail = {}
  for (const f of kindConfig.fields) {
    if (f.type === 'select' && f.options?.length && kindConfig.groupBy === f.key) detail[f.key] = f.options[0].id
  }
  return { id: generateId(), kind: kindConfig.kind, title: '', description: '', detail, status: 'planned' }
}

export function createMetric(preset = {}) {
  return {
    id: generateId(),
    label: preset.label || '',
    unit: preset.unit || 'number',
    target: null,
    actual: null,
    lowerIsBetter: !!preset.lowerIsBetter,
    isPrimary: false,
    note: '',
  }
}

/** A new note under one of the review questions (never a legacy kind). */
export function createLogEntry(kind) {
  const k = LOG_KINDS.find(x => x.id === kind) || LOG_KINDS.find(x => x.id === LEGACY_LOG_KINDS[kind]) || LOG_KINDS[0]
  return { id: generateId(), kind: k.id, body: '', isClient: true }
}

// ─── Targets per campaign, channel or flow ───────────────────
//
// A plan's metrics are its account-wide targets. A campaign (or channel, or
// flow) can carry targets of its own in `detail.targets`, shaped like a
// metric. Where an account target has the same name and adds up (a count, or
// money where more is better), it becomes the total of the campaigns' targets
// and actuals, so some clients run one account-wide goal and others a goal
// per campaign that adds up to it. Cost and rate targets never add up: they
// stay per campaign beside the account's own.

/** The item kind whose cards carry targets (campaigns, channels, flows), or null. */
export const targetKind = service => service?.itemKinds?.find(k => k.targets) || null

export const itemTargets = item => (Array.isArray(item?.detail?.targets) ? item.detail.targets : [])

/** True for a target that adds up across campaigns. */
export const isAdditiveMetric = m => m?.unit === 'number' || (m?.unit === 'currency' && !m?.lowerIsBetter)

const sameLabel = (a, b) => {
  const x = String(a || '').trim().toLowerCase()
  return !!x && x === String(b || '').trim().toLowerCase()
}

/** The campaigns' targets that add up into one account metric: { count, target, actual } or null. */
export function metricRollup(metric, items) {
  if (!isAdditiveMetric(metric)) return null
  const parts = []
  for (const item of items || []) for (const t of itemTargets(item)) if (sameLabel(t.label, metric.label)) parts.push(t)
  if (!parts.length) return null
  const has = v => v !== null && v !== undefined && v !== ''
  const sum = key => (parts.some(t => has(t[key])) ? parts.reduce((total, t) => total + (Number(t[key]) || 0), 0) : null)
  return { count: parts.length, target: sum('target'), actual: sum('actual') }
}

/** The plan with every account metric that adds up from its campaigns set to their totals. */
export function syncRollups(plan) {
  const items = plan.items || []
  let changed = false
  const metrics = (plan.metrics || []).map(m => {
    const r = metricRollup(m, items)
    if (!r || (r.target === m.target && r.actual === m.actual)) return m
    changed = true
    return { ...m, target: r.target, actual: r.actual }
  })
  return changed ? { ...plan, metrics } : plan
}

/** What a campaign's budget share comes to: { month, period } in dollars, or null without a media budget. */
export function itemSpend(plan, item, shareKey = 'share') {
  const share = Number(item?.detail?.[shareKey]) || 0
  const budget = Number(plan?.mediaSpend) || 0
  if (!budget || !share) return null
  const month = Math.round(budget * share / 100)
  return { month, period: month * planMonths(plan) }
}

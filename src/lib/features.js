// Every feature an admin can switch on or off per person (Team access,
// /admin/access). Admins always see everything.
//
// A feature is on for a person when their own switch says so; with no
// switch of their own they follow "Everyone" (platform_features.everyone),
// which starts on, or off for a `beta` feature. So a new feature built for
// testing goes in here with `beta: true`: it ships hidden, and Jack turns
// it on for the people trying it, then for Everyone when it is ready.
//
// The database mirrors this with has_feature(key) (migration 025), for
// locking down a beta app's tables as well as hiding it.

export const FEATURE_GROUPS = [
  { id: 'apps', label: 'Apps' },
  { id: 'okr', label: 'SEO plan' },
  { id: 'sitemap', label: 'Sitemap' },
  { id: 'plans', label: 'Plans' },
  { id: 'general', label: 'Everywhere' },
]

export const FEATURES = [
  { key: 'seo_plan', group: 'apps', label: 'SEO plan', description: 'The SEO plan tab on every client' },
  { key: 'sitemap', group: 'apps', label: 'Sitemap', description: 'The Sitemap Tool and the Sitemap tab on every client' },
  { key: 'objective_templates', group: 'apps', label: 'Objective templates', description: 'Editing the shared objective templates' },
  // Moved across from the WordPress build (December 2026): beta until Jack switches them on for Everyone
  { key: 'blueprint', group: 'apps', label: 'Blueprint', description: 'The Blueprint tab on every client, and prospects', beta: true },
  { key: 'blueprint_library', group: 'apps', label: 'Blueprint library', description: 'Editing what Distl can put on a Blueprint, and the starting points', beta: true },
  { key: 'customer_journey', group: 'apps', label: 'Customer journey', description: 'The Customer journey tab on every client and prospect: who we’re talking to, what we say at each stage, and what carries it', beta: true },
  { key: 'results', group: 'apps', label: 'Results', description: 'The Results tab on every client', beta: true },
  { key: 'settings', group: 'apps', label: 'Settings', description: 'The lists and wording page (only admins can change it)', beta: true },
  { key: 'processes', group: 'apps', label: 'Retainers and processes', description: 'How each retainer works, the client emails and onboarding, plus Process on every plan (only admins edit)', beta: true },
  { key: 'onboarding', group: 'apps', label: 'Onboarding checklists', description: 'Tick-off checklists when a client starts or adds a service', beta: true },
  { key: 'snapshot', group: 'apps', label: 'Client snapshot', description: 'A one-page link for a client, no login: their goal, retainer, each service’s plan and results, and what’s next', beta: true },
  { key: 'client_hub', group: 'apps', label: 'Client hub', description: 'Client logins at /hub instead of Monday links: their requests from Monday and a form to send new ones. Plus the Client hub page on each client to set it up', beta: true },
  { key: 'example_client', group: 'apps', label: 'Example client', description: 'The made-up Example above Clients, for demos', beta: true },

  { key: 'future_tasks', group: 'okr', label: 'Future tasks', description: 'The Future tasks tab in the SEO plan' },
  { key: 'monday_push', group: 'okr', label: 'Push to Monday', description: 'Sending a period’s tasks to the Monday board' },

  { key: 'sitemap_keywords', group: 'sitemap', label: 'Keyword Research', description: 'The Keyword Research tab' },
  { key: 'sitemap_urls', group: 'sitemap', label: 'URL Architecture', description: 'The URL Architecture tab' },
  { key: 'sitemap_templates', group: 'sitemap', label: 'Templates', description: 'The page templates tab' },
  { key: 'sitemap_copy', group: 'sitemap', label: 'Copywriting', description: 'The Copywriting tab and the copywriting brief import and export' },
  { key: 'sitemap_remake', group: 'sitemap', label: 'Remake SEO Foundations', description: 'Deleting a whole sitemap and starting again' },

  { key: 'plan_google_ads', group: 'plans', label: 'Google Ads', description: 'The Google Ads plan tab', beta: true },
  { key: 'plan_paid_social', group: 'plans', label: 'Paid social', description: 'The Paid social plan tab', beta: true },
  { key: 'plan_organic_social', group: 'plans', label: 'Organic social', description: 'The Organic social plan tab', beta: true },
  { key: 'plan_email', group: 'plans', label: 'Email', description: 'The Email plan tab', beta: true },

  { key: 'client_view', group: 'general', label: 'Client view', description: 'The Client view switch in the header' },
  { key: 'assistant', group: 'general', label: 'Pip the space penguin', description: 'Ask Pip anything about the platform, bottom right, and he takes you there', beta: true },
  { key: 'sprinkles', group: 'general', label: 'Sprinkles', description: 'The ice cream switch bottom right: sprinkles on every click, piling up', beta: true },
  { key: 'claude_connector', group: 'general', label: 'Claude connector', description: 'Use the app from Claude: read clients, plans and processes, and workshop changes that save only after a yes', beta: true },
  { key: 'karts', group: 'general', label: 'Bumper karts', description: 'Drive a kart round the screen with the arrow keys, Pip in the passenger seat (visual only, nothing changes)', beta: true },
]

export const featureByKey = key => FEATURES.find(f => f.key === key) || null

/** On for everyone unless the row says otherwise; a beta starts off. */
export function everyoneHas(key, everyoneRows = {}) {
  if (key in everyoneRows) return !!everyoneRows[key]
  return !featureByKey(key)?.beta
}

/**
 * Does a person have a feature? `member` is their team_members row (or
 * null), `everyoneRows` is { key: boolean } from platform_features.
 */
export function memberHas(member, key, everyoneRows = {}) {
  if (member?.role === 'admin') return true
  const own = member?.features || {}
  if (key in own) return !!own[key]
  return everyoneHas(key, everyoneRows)
}

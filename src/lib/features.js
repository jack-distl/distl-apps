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
  { id: 'general', label: 'Everywhere' },
]

export const FEATURES = [
  { key: 'seo_plan', group: 'apps', label: 'SEO plan', description: 'The SEO plan tab on every client' },
  { key: 'sitemap', group: 'apps', label: 'Sitemap', description: 'The Sitemap Tool and the Sitemap tab on every client' },
  { key: 'objective_templates', group: 'apps', label: 'Objective templates', description: 'Editing the shared objective templates' },

  { key: 'future_tasks', group: 'okr', label: 'Future tasks', description: 'The Future tasks tab in the SEO plan' },
  { key: 'monday_push', group: 'okr', label: 'Push to Monday', description: 'Sending a period’s tasks to the Monday board' },

  { key: 'sitemap_keywords', group: 'sitemap', label: 'Keyword Research', description: 'The Keyword Research tab' },
  { key: 'sitemap_urls', group: 'sitemap', label: 'URL Architecture', description: 'The URL Architecture tab' },
  { key: 'sitemap_templates', group: 'sitemap', label: 'Templates', description: 'The page templates tab' },
  { key: 'sitemap_copy', group: 'sitemap', label: 'Copywriting', description: 'The Copywriting tab and the copywriting brief import and export' },
  { key: 'sitemap_remake', group: 'sitemap', label: 'Remake SEO Foundations', description: 'Deleting a whole sitemap and starting again' },

  { key: 'client_view', group: 'general', label: 'Client view', description: 'The Client view switch in the header' },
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

// Tidying a sitemap: pages whose URL folder has no page of its own (all the
// /team/<name>/ profiles when the team page is /about/team/) fall back to the
// home page and land as a row of loose top-level pages. These helpers find
// them, grouped by folder, and suggest the page they belong under, matched on
// the folder's name. Applying a suggestion sets "Show under"
// (group_parent_id): the board groups them, the URLs never change.

import { buildHierarchy, normaliseUrl, urlSegments, isHome } from './tree.js'

const ALIASES = {
  team: ['our-team', 'the-team', 'people', 'our-people', 'meet-the-team', 'staff'],
  people: ['team', 'our-team', 'our-people'],
  services: ['what-we-do', 'our-services', 'service'],
  service: ['services', 'our-services'],
  work: ['works', 'our-work', 'case-studies', 'portfolio', 'projects'],
  works: ['work', 'our-work', 'case-studies', 'portfolio', 'projects'],
  projects: ['our-projects', 'portfolio', 'work', 'works'],
  'case-studies': ['work', 'works', 'our-work', 'portfolio'],
  blog: ['news', 'insights', 'articles'],
  news: ['blog', 'insights', 'articles', 'media'],
  insights: ['blog', 'news', 'articles'],
  locations: ['location', 'areas', 'service-areas', 'where-we-work'],
  location: ['locations', 'areas', 'service-areas'],
  products: ['shop', 'our-products', 'product'],
  product: ['products', 'shop'],
  careers: ['jobs', 'join-us', 'work-with-us'],
  jobs: ['careers', 'join-us'],
}

/** A page whose slug matches the folder name (or a common alias), shallowest first. */
export function suggestParentFor(folderSlug, pages, { exclude = new Set() } = {}) {
  const want = String(folderSlug || '').toLowerCase()
  const names = [want, want.endsWith('s') ? want.slice(0, -1) : want + 's', ...(ALIASES[want] || [])]
  let best = null
  let bestScore = Infinity
  for (const p of pages) {
    if (exclude.has(p.id) || isHome(p)) continue
    const segs = urlSegments(p.url)
    const slug = segs[segs.length - 1]
    const rank = names.indexOf(slug)
    const byName = rank < 0 && names.includes(String(p.name || '').trim().toLowerCase().replace(/\s+/g, '-')) ? names.length : -1
    const r = rank >= 0 ? rank : byName
    if (r < 0) continue
    const score = r * 10 + segs.length
    if (score < bestScore) { best = p; bestScore = score }
  }
  return best
}

/**
 * Loose pages: not home, more than one URL segment, no page at any ancestor
 * path, and not already shown under another page. Grouped by their top
 * missing folder ('/team/'), biggest first.
 * Pages need id, url, name; group_parent_id is honoured.
 * Returns [{ folder, slug, pages, suggestion }]
 */
export function looseFolders(pages) {
  const h = buildHierarchy(pages)
  const groups = new Map()
  for (const p of h.pages) {
    if (isHome(p) || p.group_parent_id) continue
    const segs = urlSegments(p.url)
    if (segs.length < 2) continue
    const parent = h.parentOf(p)
    if (parent && !isHome(parent)) continue
    const folder = '/' + segs[0] + '/'
    if (!groups.has(folder)) groups.set(folder, { folder, slug: segs[0], pages: [] })
    groups.get(folder).pages.push(p)
  }
  return [...groups.values()]
    .map(g => ({ ...g, suggestion: suggestParentFor(g.slug, h.pages, { exclude: new Set(g.pages.map(p => p.id)) }) }))
    .sort((a, b) => b.pages.length - a.pages.length || a.folder.localeCompare(b.folder))
}

/** Ids of every loose page, for the No parent filter. */
export function loosePageIds(pages) {
  return new Set(looseFolders(pages).flatMap(g => g.pages.map(p => p.id)))
}

/** Pages a page can be shown under: anything but home, itself and what already sits beneath it. */
export function showUnderTargets(pages, selectedIds) {
  const ids = new Set(selectedIds)
  const h = buildHierarchy(pages)
  // Exclude anything shown under a selected page, so a page can't end up under itself
  const blocked = new Set(ids)
  let grew = true
  while (grew) {
    grew = false
    for (const p of h.pages) {
      if (blocked.has(p.id)) continue
      const vp = p.group_parent_id || h.parentOf(p)?.id
      if (vp && blocked.has(vp)) { blocked.add(p.id); grew = true }
    }
  }
  return h.pages
    .filter(p => !isHome(p) && !blocked.has(p.id))
    .sort((a, b) => normaliseUrl(a.url).localeCompare(normaliseUrl(b.url)))
}

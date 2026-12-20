// Suggest sitemap pages for an SEO objective from what's typed in its
// "Pages / clusters" or "Keyword group" box. Pure, so it can be tested.
//
// The box is free text ("homepage, product pages", "branded keywords",
// "bathroom renos"), split into phrases on commas, "and", "&" and "/". Each
// phrase is matched word by word against a page's name, its URL path and its
// keyword cluster. A page counts when every word of a phrase is found on it;
// pages matching on the name beat the URL, which beats keywords.

const STOP = new Set([
  'page', 'pages', 'the', 'a', 'an', 'our', 'all', 'of', 'for', 'to', 'in', 'on',
  'with', 'any', 'some', 'main', 'key', 'keyword', 'keywords', 'group', 'cluster',
  'clusters', 'site', 'website', 'e', 'g', 'eg', 'etc', 'plus', 'section', 'sections',
])

// Plain-English stems, good enough for "products" / "product", "services" /
// "service", "categories" / "category"
export function stem(word) {
  let w = word.toLowerCase()
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y'
  if (w.length > 4 && /(ches|shes|sses|xes|zes)$/.test(w)) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
  return w
}

function words(text) {
  return String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
}

function urlPath(url) {
  const s = String(url || '')
  try { return new URL(s, 'https://x.invalid').pathname } catch { return s }
}

export function splitPhrases(text) {
  return String(text || '')
    .split(/,|;|\/|&|\+|\n|\band\b/i)
    .map(p => words(p).filter(w => !STOP.has(w)).map(stem))
    .filter(p => p.length)
}

// Does a typed word match one of the page's words? Whole word, or the start
// of a longer one once three letters are in (so it suggests while typing)
function hit(typed, pageWords) {
  for (const w of pageWords) {
    if (w === typed) return true
    if (typed.length >= 3 && w.startsWith(typed)) return true
  }
  return false
}

function pageIndex(page) {
  const path = urlPath(page.url)
  const isHome = path === '/' || path === ''
  const name = words(page.name).map(stem)
  const url = words(path).map(stem)
  if (isHome) { name.push('home', 'homepage'); url.push('home', 'homepage') }
  const kws = (page.keywords || []).flatMap(k => words(k.keyword).map(stem))
  const primary = (page.keywords || []).filter(k => k.is_primary).flatMap(k => words(k.keyword).map(stem))
  return { name, url, kws, primary, depth: path.split('/').filter(Boolean).length }
}

function scorePhrase(phrase, idx) {
  let score = 0
  for (const t of phrase) {
    if (hit(t, idx.name)) score += 4
    else if (hit(t, idx.url)) score += 3
    else if (hit(t, idx.primary)) score += 2
    else if (hit(t, idx.kws)) score += 1
    else return 0
  }
  return score / phrase.length
}

/**
 * Pages worth linking for this text, best first. Leaves out pages already
 * linked. Hubs and pages nearer the top of the site win a tie, then the
 * Priority flag.
 */
export function suggestPages(pages, text, { exclude = [], limit = 6 } = {}) {
  const phrases = splitPhrases(text)
  if (!phrases.length || !pages?.length) return []
  const skip = new Set(exclude)
  const out = []
  for (const page of pages) {
    if (skip.has(page.id)) continue
    const idx = pageIndex(page)
    let best = 0
    for (const phrase of phrases) best = Math.max(best, scorePhrase(phrase, idx))
    if (best > 0) out.push({ page, score: best, depth: idx.depth })
  }
  out.sort((a, b) =>
    b.score - a.score
    || a.depth - b.depth
    || (b.page.is_priority ? 1 : 0) - (a.page.is_priority ? 1 : 0)
    || String(a.page.name).localeCompare(String(b.page.name)))
  return out.slice(0, limit).map(o => o.page)
}

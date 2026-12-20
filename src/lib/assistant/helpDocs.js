// Pip's help docs: how the platform works, in plain words (docs/pip/*.md).
//
// The Markdown files are served only to signed-in team through
// api/assistant/docs.js, filtered by each person's Team access switches, so
// they never sit in the public app bundle. This module only parses and
// searches them, so both brains can use it: the scripts in the browser and
// Claude on the server (api/assistant/chat.js, search_help).
//
// A file: front matter (title, optional feature), then "## Question-shaped
// title" sections, each with optional "Page: /path" (":client" fills in with
// the client in hand) and "Also: other words people use" lines.

const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'is', 'are', 'what', 'whats', 'who', 'how', 'do', 'does', 'did', 'we', 'i', 'im', 'me', 'my', 'our', 'it', 'its', 'this', 'that', 'with', 'about', 'can', 'cant', 'could', 'would', 'should', 'you', 'your', 'show', 'tell', 'please', 'pip', 'at', 'be', 'have', 'has', 'any', 'there', 'their', 'they', 'from', 'get', 'which', 'where', 'when', 'why', 'if', 'by', 'as', 'so', 'just', 'way', 'there', 'some', 'into', 'out', 'up', 'use', 'using', 'make', 'want', 'need', 'thing', 'things', 'one', 'them', 'all', 'here', 'app', 'platform'])

export const normText = s => ` ${String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9$]+/g, ' ').trim()} `

/** The words of a question worth matching on. */
export const helpWords = q => [...new Set(normText(q).trim().split(' ').filter(w => w.length > 1 && !STOP.has(w)))]

/** One Markdown file to { key, title, feature, sections: [{ id, title, page, also, body }] }. */
export function parseHelpDoc(key, text) {
  const src = String(text || '').replace(/\r\n/g, '\n')
  const meta = {}
  let rest = src
  const fm = /^---\n([\s\S]*?)\n---\n?/.exec(src)
  if (fm) {
    for (const line of fm[1].split('\n')) {
      const m = /^(\w+):\s*(.*?)\s*(#.*)?$/.exec(line)
      if (m) meta[m[1]] = m[2]
    }
    rest = src.slice(fm[0].length)
  }
  const sections = []
  let cur = null
  for (const line of rest.split('\n')) {
    const h = /^##\s+(.+)$/.exec(line)
    if (h) {
      cur = { id: `${key}#${sections.length + 1}`, title: h[1].trim(), page: null, also: '', lines: [] }
      sections.push(cur)
      continue
    }
    if (!cur) continue
    const page = /^Page:\s*(\S+)/.exec(line)
    if (page && !cur.lines.length) { cur.page = page[1]; continue }
    const also = /^Also:\s*(.*)$/.exec(line)
    if (also && !cur.lines.length) { cur.also = also[1].trim(); continue }
    cur.lines.push(line)
  }
  return {
    key,
    title: meta.title || key,
    feature: meta.feature || null,
    sections: sections.map(({ lines, ...s }) => ({ ...s, body: lines.join('\n').trim() })),
  }
}

/** Fill ":client" in a section's page with the client's slug, or null when there's no client to fill it with. */
export function helpPage(section, clientSlug = null) {
  if (!section?.page) return null
  if (!section.page.includes(':client')) return section.page
  return clientSlug ? section.page.replace(':client', clientSlug) : null
}

const stem = w => (w.length > 4 ? w.slice(0, Math.max(4, w.length - 2)) : w)
const hitIn = (hay, w) => hay.includes(` ${w} `) || (w.length > 3 && hay.includes(` ${stem(w)}`))

/**
 * The sections that best answer a question, best first:
 * [{ doc, section, score, coverage, confident }].
 * Confident means most of what was asked is in the section and its title or
 * its other words say so too, so it's safe to answer from. Anything less is
 * only worth suggesting.
 */
export function searchHelp(question, docs, { limit = 5 } = {}) {
  const asked = helpWords(question)
  if (!asked.length) return []
  const q = normText(question)
  const out = []
  for (const doc of docs || []) {
    for (const section of doc.sections || []) {
      const title = normText(section.title)
      const also = normText(section.also)
      const body = normText(section.body)
      let score = 0
      let hits = 0
      let named = 0
      for (const w of asked) {
        if (hitIn(title, w)) { score += 4; hits++; named++ } else if (hitIn(also, w)) { score += 3; hits++; named++ } else if (hitIn(body, w)) { score += 1; hits++ }
      }
      // A whole phrase from the section's other words, said as is
      for (const phrase of section.also.split(',').map(p => normText(p).trim()).filter(p => p.includes(' '))) {
        if (q.includes(` ${phrase} `)) score += 4
      }
      // The question is the title, near enough ("what is the blueprint")
      const titleWords = helpWords(section.title)
      if (titleWords.length && titleWords.every(w => asked.includes(w)) && asked.every(w => titleWords.includes(w))) score += 4
      if (!score) continue
      const coverage = hits / asked.length
      const confident = coverage >= 0.6 && named >= Math.min(2, asked.length) && score >= 6
      out.push({ doc, section, score, coverage, confident })
    }
  }
  return out.sort((a, b) => b.score - a.score || b.coverage - a.coverage).slice(0, limit)
}

/** Plain text of a section for a short answer: links to their words, no bold. */
export const helpText = section => String(section?.body || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

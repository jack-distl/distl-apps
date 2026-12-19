// The small Markdown subset the process pages are written in, parsed into
// blocks the page draws (components/Markdown.jsx), and the numbered steps
// the onboarding checklists are built from. Plain JS, so the tests can run
// it in Node.
//
// Blocks: ## and ### headings, paragraphs (lines joined), - bullets,
// 1. steps, | pipe | tables |, and [split] Label 60 | Label 40 bars. Inline: **bold** and [text](https://…).

const TABLE_RULE = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/

const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())

/** Markdown text to [{ type, ... }]. */
export function parseBlocks(md = '') {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const t = line.trim()
    if (!t) { i++; continue }

    const h = /^(#{2,3})\s+(.*)$/.exec(t)
    if (h) { blocks.push({ type: h[1].length === 2 ? 'h2' : 'h3', text: h[2] }); i++; continue }

    if (t.startsWith('|') && lines[i + 1] && TABLE_RULE.test(lines[i + 1].trim())) {
      const head = cells(t)
      const rows = []
      i += 2
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(cells(lines[i])); i++ }
      blocks.push({ type: 'table', head, rows })
      continue
    }

    // [split] Specialist 60 | AM 40: how hours divide, drawn as a bar
    const split = /^\[split\]\s+(.*)$/i.exec(t)
    if (split) {
      const parts = split[1].split('|').map(p => /^(.*?)\s+(\d+(?:\.\d+)?)%?$/.exec(p.trim())).filter(Boolean).map(m => ({ label: m[1], pct: Number(m[2]) }))
      if (parts.length) { blocks.push({ type: 'split', parts }); i++; continue }
    }

    if (/^[-*]\s+/.test(t)) {
      const items = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) { items.push(lines[i].trim().replace(/^[-*]\s+/, '')); i++ }
      blocks.push({ type: 'ul', items })
      continue
    }

    if (/^\d+[.)]\s+/.test(t)) {
      const items = []
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) { items.push(lines[i].trim().replace(/^\d+[.)]\s+/, '')); i++ }
      blocks.push({ type: 'ol', items })
      continue
    }

    // A paragraph runs until a blank line or the start of another block
    const para = [t]
    i++
    while (i < lines.length) {
      const n = lines[i].trim()
      if (!n || /^\[split\]/i.test(n) || /^#{2,3}\s/.test(n) || /^[-*]\s+/.test(n) || /^\d+[.)]\s+/.test(n) || n.startsWith('|')) break
      para.push(n)
      i++
    }
    blocks.push({ type: 'p', text: para.join('\n') })
  }
  return blocks
}

/** Inline text to [{ type: 'text' | 'bold' | 'link', text, href? }]. Links only to http(s). */
export function parseInline(text = '') {
  const out = []
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ type: 'text', text: text.slice(last, m.index) })
    if (m[1] != null) out.push({ type: 'bold', text: m[1] })
    else out.push({ type: 'link', text: m[2], href: m[3] })
    last = re.lastIndex
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) })
  return out
}

/** Text without its Markdown marks, for copying an email or naming a step. */
export function plainText(md = '') {
  return String(md)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
}

export function slugify(text = '') {
  return plainText(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'step'
}

/**
 * The numbered steps in a section, grouped by the ### heading above them
 * (or the fallback group name). Each step's id comes from its words, so a
 * tick stays with its step when steps are reordered or added around it.
 */
export function stepsOf(md = '', fallbackGroup = '') {
  const groups = []
  let current = { title: fallbackGroup, items: [] }
  const seen = new Set()
  for (const b of parseBlocks(md)) {
    if (b.type === 'h2' || b.type === 'h3') {
      if (current.items.length) groups.push(current)
      current = { title: b.text, items: [] }
    } else if (b.type === 'ol') {
      for (const item of b.items) {
        let id = slugify(item)
        while (seen.has(id)) id += '-2'
        seen.add(id)
        current.items.push({ id, text: item })
      }
    }
  }
  if (current.items.length) groups.push(current)
  return groups
}

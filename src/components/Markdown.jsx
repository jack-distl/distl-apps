import { parseBlocks, parseInline } from '../lib/miniMarkdown'
import { cn } from '@/lib/utils'

export function Inline({ text }) {
  return parseInline(text).map((t, i) => {
    if (t.type === 'bold') return <strong key={i} className="font-medium text-ink">{t.text}</strong>
    if (t.type === 'link') return <a key={i} href={t.href} target="_blank" rel="noreferrer" className="font-medium text-pink underline-offset-2 hover:underline">{t.text}</a>
    return <span key={i}>{t.text}</span>
  })
}

// The AM is always the dark part, so the bars read the same on every page
const splitColour = (label, i) => (/^am$/i.test(label.trim()) ? 'bg-ink' : ['bg-pink', 'bg-sage-deep'][i % 2])

/** How the hours divide, as one bar. */
function SplitBar({ parts }) {
  return (
    <div className="max-w-md">
      <div className="flex h-9 overflow-hidden rounded-xl">
        {parts.map((p, i) => (
          <div key={i} className={cn('flex items-center justify-center text-xs font-semibold text-white', splitColour(p.label, i))} style={{ width: `${p.pct}%` }}>
            {p.pct}%
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex text-xs text-ink-soft">
        {parts.map((p, i) => <div key={i} style={{ width: `${p.pct}%` }} className={cn(parts.length > 1 && i === parts.length - 1 && 'text-right')}>{p.label}</div>)}
      </div>
    </div>
  )
}

/** Numbered steps, as the proposals number things: a light pink 01, 02. */
function Steps({ items }) {
  return (
    <ol className="divide-y divide-sage-line border-y border-sage-line">
      {items.map((it, j) => (
        <li key={j} className="flex items-baseline gap-4 py-2.5">
          <span className="w-7 shrink-0 text-lg font-light tabular-nums text-pink-numeral">{String(j + 1).padStart(2, '0')}</span>
          <span className="flex-1"><Inline text={it} /></span>
        </li>
      ))}
    </ol>
  )
}

// Bullets carry the proposals' short coral dash, not a dot
const Bullets = ({ items }) => (
  <ul className="space-y-1.5">
    {items.map((it, j) => (
      <li key={j} className="flex gap-3">
        <span className="mt-[0.7em] h-0.5 w-3 shrink-0 bg-pink" />
        <span className="flex-1"><Inline text={it} /></span>
      </li>
    ))}
  </ul>
)

/**
 * A table whose columns are tiers: one card per tier, side by side, as the
 * proposals' tier slides lay them out. The retainer (or the first row) is the
 * big number at the top; every other row is a sentence-case label over its
 * value, divided by hairlines.
 */
function TierCards({ head, rows }) {
  const tiers = head.slice(1)
  const leadIdx = Math.max(0, rows.findIndex(r => /retainer|price|investment|fee/i.test(r[0])))
  const lead = rows[leadIdx]
  const rest = rows.filter((_, j) => j !== leadIdx)
  return (
    <div className="-mx-1 rounded-[2rem] bg-sage p-3 sm:p-4">
      <div className={cn('grid gap-3', tiers.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
        {tiers.map((tier, t) => (
          <div key={t} className="flex flex-col rounded-[1.75rem] bg-white px-6 py-5">
            <p className="text-base font-medium text-ink"><Inline text={tier} /></p>
            {lead?.[t + 1] && (
              <div className="mt-2">
                <p className="text-2xl font-extralight leading-tight tracking-tight text-ink"><Inline text={lead[t + 1]} /></p>
                <p className="text-xs text-ink-soft"><Inline text={lead[0]} /></p>
              </div>
            )}
            <dl className="mt-4 space-y-3">
              {rest.map((r, j) => r[t + 1] ? (
                <div key={j} className="border-t border-sage-line pt-2.5">
                  <dt className="text-xs text-ink-soft"><Inline text={r[0]} /></dt>
                  <dd className="mt-0.5 text-[13px] font-medium leading-snug text-ink"><Inline text={r[t + 1]} /></dd>
                </div>
              ) : null)}
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}

function Table({ head, rows }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-sage-line">
      <table className="w-full min-w-[36rem] text-left text-[13px]">
        <thead className="bg-cream">
          <tr>{head.map((h, j) => <th key={j} className="border-b border-sage-line px-3 py-2 font-semibold text-ink"><Inline text={h} /></th>)}</tr>
        </thead>
        <tbody className="divide-y divide-sage-line">
          {rows.map((r, j) => (
            <tr key={j}>{r.map((c, k) => <td key={k} className={cn('px-3 py-2 align-top', k === 0 && 'font-medium text-ink')}><Inline text={c} /></td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const isTierTable = b => b.head.length >= 3 && b.head.slice(1).every(h => /^tier\b/i.test(h.trim()))

function Block({ b }) {
  switch (b.type) {
    case 'h2': return <h3 className="pt-3 text-xl font-light tracking-tight text-ink"><Inline text={b.text} /></h3>
    case 'h3': return <h4 className="pt-2 text-sm font-medium text-ink"><Inline text={b.text} /></h4>
    case 'ul': return <Bullets items={b.items} />
    case 'ol': return <Steps items={b.items} />
    case 'split': return <SplitBar parts={b.parts} />
    case 'table': return isTierTable(b) ? <TierCards head={b.head} rows={b.rows} /> : <Table head={b.head} rows={b.rows} />
    default: return <p className="whitespace-pre-line"><Inline text={b.text} /></p>
  }
}

/**
 * Lay the blocks out: anything before the first ### runs down the page;
 * a run of two or more ### groups that hold only lists (the onboarding and
 * offboarding stages) becomes boxes side by side, so a process reads left
 * to right instead of as one long column. Paragraphs led by a bold label
 * (who each tier suits, what goes in each report) become cards the same way.
 */
function layout(blocks) {
  const out = []
  let i = 0
  while (i < blocks.length) {
    if (blocks[i].type === 'h3') {
      const groups = []
      let j = i
      while (j < blocks.length && blocks[j].type === 'h3') {
        const body = []
        let k = j + 1
        while (k < blocks.length && (blocks[k].type === 'ol' || blocks[k].type === 'ul')) { body.push(blocks[k]); k++ }
        if (!body.length) break
        groups.push({ title: blocks[j].text, body })
        j = k
      }
      if (groups.length >= 2) { out.push({ type: 'groups', groups }); i = j; continue }
    }
    // Paragraphs that each lead with a bold label (**Tier 1.** …) sit side by side too
    const LABEL = /^\*\*([^*]+?)\.?\*\*\s*/
    if (blocks[i].type === 'p' && LABEL.test(blocks[i].text)) {
      const cards = []
      let j = i
      while (j < blocks.length && blocks[j].type === 'p' && LABEL.test(blocks[j].text)) {
        cards.push({ title: LABEL.exec(blocks[j].text)[1], text: blocks[j].text.replace(LABEL, '') })
        j++
      }
      if (cards.length >= 2) { out.push({ type: 'cards', cards }); i = j; continue }
    }
    out.push(blocks[i])
    i++
  }
  return out
}

/** The process pages' Markdown subset (lib/miniMarkdown.js), drawn in the app's type. `plain` (emails) keeps it as written, with no cards or boxes. */
export function Markdown({ text, className, plain = false }) {
  const blocks = plain ? parseBlocks(text) : layout(parseBlocks(text))
  return (
    <div className={cn('space-y-3 text-sm leading-relaxed text-ink-soft', className)}>
      {blocks.map((b, i) => b.type === 'groups' ? (
        <div key={i} className="grid gap-3 pt-1 md:grid-cols-2 xl:grid-cols-3">
          {b.groups.map((g, j) => (
            <div key={j} className="rounded-[1.75rem] bg-sage p-5">
              <p className="text-2xl font-extralight tabular-nums text-pink">{String(j + 1).padStart(2, '0')}</p>
              <p className="mb-3 mt-1 text-sm font-medium text-ink"><Inline text={g.title} /></p>
              <div className="space-y-2 text-[13px]">{g.body.map((x, k) => <Block key={k} b={x} />)}</div>
            </div>
          ))}
        </div>
      ) : b.type === 'cards' ? (
        <div key={i} className={cn('grid gap-3', b.cards.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          {b.cards.map((c, j) => (
            <div key={j} className="rounded-[1.75rem] bg-sage p-5">
              <div className="mb-1.5 text-sm font-medium text-ink"><Inline text={c.title} /></div>
              <p className="whitespace-pre-line text-[13px]"><Inline text={c.text} /></p>
            </div>
          ))}
        </div>
      ) : <Block key={i} b={b} />)}
    </div>
  )
}

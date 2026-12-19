import { parseBlocks, parseInline } from '../lib/miniMarkdown'
import { cn } from '@/lib/utils'

function Inline({ text }) {
  return parseInline(text).map((t, i) => {
    if (t.type === 'bold') return <strong key={i} className="font-semibold text-ink">{t.text}</strong>
    if (t.type === 'link') return <a key={i} href={t.href} target="_blank" rel="noreferrer" className="font-medium text-pink underline-offset-2 hover:underline">{t.text}</a>
    return <span key={i}>{t.text}</span>
  })
}

/** The process pages' Markdown subset (lib/miniMarkdown.js), drawn in the app's type. */
export function Markdown({ text, className }) {
  const blocks = parseBlocks(text)
  return (
    <div className={cn('space-y-3 text-sm leading-relaxed text-ink-soft', className)}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h2': return <h3 key={i} className="pt-2 text-base font-semibold text-ink"><Inline text={b.text} /></h3>
          case 'h3': return <h4 key={i} className="pt-2 text-sm font-semibold text-ink"><Inline text={b.text} /></h4>
          case 'ul': return <ul key={i} className="list-disc space-y-1 pl-5 marker:text-pink">{b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}</ul>
          case 'ol': return <ol key={i} className="list-decimal space-y-1 pl-5 marker:text-ink-faint">{b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}</ol>
          case 'table': return (
            <div key={i} className="overflow-x-auto rounded-2xl border border-sage-line">
              <table className="w-full min-w-[36rem] text-left text-[13px]">
                <thead className="bg-cream">
                  <tr>{b.head.map((h, j) => <th key={j} className="border-b border-sage-line px-3 py-2 font-semibold text-ink"><Inline text={h} /></th>)}</tr>
                </thead>
                <tbody className="divide-y divide-sage-line">
                  {b.rows.map((r, j) => (
                    <tr key={j}>{r.map((c, k) => <td key={k} className={cn('px-3 py-2 align-top', k === 0 && 'font-medium text-ink')}><Inline text={c} /></td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
          default: return <p key={i} className="whitespace-pre-line"><Inline text={b.text} /></p>
        }
      })}
    </div>
  )
}

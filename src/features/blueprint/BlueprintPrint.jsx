import { Flag } from 'lucide-react'
import { DOMAINS, STATUSES, STATUS_META, STRAPLINE, GLUE_LINE, groupByDomain, nextMoves, shortDate, serviceLine, isNextMove } from '../../lib/blueprint'
import { cn } from '../../lib/utils'
const logoPink = '/logos/distl-type-coral.svg'

/**
 * The PDF. Rendered hidden on screen and shown only in print (the rest of the
 * page is print:hidden), so "Export PDF" is the browser's own Save as PDF.
 * One or two pages in the client view's house style: the cover, Where you
 * sit, At a glance and The next moves. Not every item's detail and not the
 * journey: the full copy lives in the proposal Distl already sends.
 */
export default function BlueprintPrint({ clientName, goal, summary, elements = [], snapshotLabel = null, example = false }) {
  const groups = groupByDomain(elements)
  const next = nextMoves(elements)

  return (
    <div className="hidden print:block text-ink">
      {/* Cover */}
      <div className="bg-ink text-white rounded-3xl px-10 py-12 text-center">
        <div className="mb-5 flex justify-center">
          <span className="inline-flex items-center rounded-full border border-white/30 px-3 py-1.5 text-[10px] font-medium text-white/70">
            Prepared by Distl · Blueprint{snapshotLabel ? ` · ${snapshotLabel}` : ''}{example ? ' · Example' : ''}
          </span>
        </div>
        <h1 className="text-4xl font-light tracking-tight text-white">{clientName}</h1>
        {goal && <p className="text-lg font-light text-sage-deep mt-4 max-w-2xl mx-auto">“{goal}”</p>}
        <p className="text-[11px] text-white/60 mt-5 max-w-xl mx-auto">{STRAPLINE}</p>
        <p className="text-[10px] text-white/60 mt-4">{shortDate(new Date().toISOString())}</p>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 mt-4 text-[10px] text-ink-soft">
        {STATUSES.map(s => <span key={s} className="inline-flex items-center gap-1.5"><span className={cn('w-2 h-2 rounded-full', STATUS_META[s].dot)} /> {STATUS_META[s].legend}</span>)}
        <span className="inline-flex items-center gap-1.5"><Flag size={10} className="text-pink" fill="currentColor" /> Next move: what we would do first</span>
      </div>

      {summary && (
        <div className="mt-6 bp-avoid-break">
          <h2 className="text-lg font-medium">Where you sit</h2>
          <p className="text-[12px] text-ink leading-relaxed whitespace-pre-line mt-1">{summary}</p>
        </div>
      )}

      {/* At a glance */}
      <div className="mt-6 bp-avoid-break">
        <h2 className="text-lg font-medium">At a glance</h2>
        <p className="text-[10px] text-ink-faint mb-3">{GLUE_LINE}</p>
        <div className="grid grid-cols-5 gap-3">
          {DOMAINS.map(d => (
            <div key={d.id}>
              <p className="text-[11px] font-medium leading-tight mb-2">{d.name}</p>
              <ul className="space-y-1">
                {groups[d.id].map(el => (
                  <li key={el.id} className="flex items-start gap-1.5 text-[10px] leading-snug">
                    <span className={cn('mt-1 w-1.5 h-1.5 rounded-full shrink-0', (STATUS_META[el.status] || STATUS_META.grey).dot)} />
                    <span>
                      {el.title}
                      {isNextMove(el) && <Flag size={8} className="inline ml-1 -mt-0.5 text-pink" fill="currentColor" />}
                    </span>
                  </li>
                ))}
                {groups[d.id].length === 0 && <li className="text-[10px] text-ink-faint">Nothing needed here right now.</li>}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* The next moves */}
      {next.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-medium mb-3">{next.length === 1 ? 'The next move' : 'The next moves'}</h2>
          <div className="grid grid-cols-2 gap-3">
            {next.map(el => {
              const meta = STATUS_META[el.status] || STATUS_META.grey
              return (
                <div key={el.id} className="bp-avoid-break rounded-xl border border-sage-line p-3 bg-white">
                  <p className="text-[9px] text-ink-soft mb-0.5">{DOMAINS.find(d => d.id === el.domain)?.name} · {meta.label}</p>
                  <p className="text-[13px] font-medium text-ink leading-snug">{el.title}</p>
                  {serviceLine(el) && <p className="text-[11px] text-pink">{serviceLine(el)}</p>}
                  {el.why && <p className="text-[11px] text-ink-soft leading-snug mt-2 whitespace-pre-wrap">{el.why}</p>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-10 text-center">
        <img src={logoPink} alt="Distl" className="mx-auto h-4 w-auto" />
        <p className="text-[10px] text-ink-faint mt-2">Brand Purity. Digital Potency.</p>
      </div>
    </div>
  )
}

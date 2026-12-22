import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Flag } from 'lucide-react'
import { DetailSheet, Stat, Tag } from '@/components'
import { Report, ReportCover, ReportPage, ReportEnd, ReportGallery, ReportList, Kicker } from '@/components/report'
import { cn } from '@/lib/utils'
import { DOMAINS, STATUSES, STATUS_META, statusLabel, STRAPLINE, GLUE_LINE, groupByDomain, nextMoves, serviceLine, isNextMove, buildJourney, plannerLinks, shortDate, domainById } from '@/lib/blueprint'
import { INTERNAL_TABS } from '@/lib/clientTools'
import { resultsForElement } from '@/lib/results'
import { StatusDot, StatusChip, Linkified } from './components/Bits'
import { ClientOnboardingLines } from '../hub/ClientChecklists'
import { ServiceResultsSummary } from '../hub/ServiceResultsSummary'
import { ElementMessages } from '../journey/JourneyLinks'

/** The detail a client reads on an item: what, why, what it includes. */
const detailFields = el => [
  ['What it is', el.what],
  ['Why it matters', el.why],
  ['What it includes', el.includes],
].filter(([, v]) => v && String(v).trim())

export function ElementDetail({ element: el, className }) {
  const fields = detailFields(el)
  if (!fields.length) return null
  return (
    <div className={cn('space-y-5', className)}>
      {fields.map(([label, value]) => (
        <div key={label}>
          <Kicker className="mb-1">{label}</Kicker>
          <Linkified text={value} className="text-[15px] text-ink" />
        </div>
      ))}
    </div>
  )
}

/** The status legend, the same three words as everywhere else. */
function Legend({ className }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-soft', className)}>
      {STATUSES.map(s => (
        <span key={s} className="inline-flex items-center gap-2"><StatusDot status={s} /> {STATUS_META[s].legend}</span>
      ))}
      <span className="inline-flex items-center gap-2"><Flag size={12} className="text-pink" fill="currentColor" /> Next move: what we would do first</span>
    </div>
  )
}

/** One item on the client's board. Click to open it. */
function ClientCard({ element: el, onOpen, big = false }) {
  const meta = STATUS_META[el.status] || STATUS_META.grey
  const next = isNextMove(el)
  const services = serviceLine(el)
  return (
    <button
      type="button"
      data-detail-origin
      onClick={onOpen}
      className={cn(
        'group flex w-full flex-col rounded-2xl border bg-white text-left transition-colors hover:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-pink/50',
        big ? 'p-5' : 'p-3',
        meta.card
      )}
    >
      <div className="flex items-start gap-2">
        <StatusDot status={el.status} className="mt-1.5" />
        <div className="min-w-0 flex-1">
          <p className={cn('font-medium leading-snug text-ink', big ? 'text-base' : 'text-sm')}>{el.title}</p>
          {services && <p className={cn('mt-0.5 text-pink', big ? 'text-sm' : 'text-xs')}>{services}</p>}
        </div>
      </div>
      {big && el.why && <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-ink-soft">{el.why}</p>}
      <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-faint', big ? 'mt-4' : 'mt-1.5')}>
        <span className="whitespace-nowrap">{meta.label}</span>
        {next && <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-pink"><Flag size={10} fill="currentColor" /> Next move</span>}
        <ArrowRight size={12} className="ml-auto text-sage-deep transition-colors group-hover:text-ink" />
      </p>
    </button>
  )
}

/**
 * An item, full width over the board, as the client reads it: the copy,
 * the images, the high-level results so far with the way on to the plan
 * behind it (in the client's view), and what has moved on it. Read-only.
 */
export function ClientElementSheet({ element: el, attachments = [], log = [], results = [], client, clientName, nav, onClose }) {
  const domain = domainById(el.domain)
  const links = plannerLinks(el, client).filter(l => !INTERNAL_TABS.includes(l.id))
  const journey = useMemo(() => buildJourney(log.filter(l => l.element_id === el.id), { clientOnly: true, batch: false }), [log, el.id])
  const services = serviceLine(el)
  return (
    <DetailSheet onClose={onClose} backLabel="Back to the Blueprint" title={[clientName, domain?.name].filter(Boolean).join(' · ')} nav={nav} label={el.title}>
      <div className="mb-6">
        <div className="text-sm text-ink-faint">{domain?.name}</div>
        <h2 className="mt-2 text-3xl font-light leading-tight tracking-tight text-ink sm:text-4xl">{el.title}</h2>
        {services && <p className="mt-2 text-base text-pink">{services}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusChip status={el.status} className="px-3 py-1 text-xs" />
          {isNextMove(el) && <span className="inline-flex items-center gap-1 rounded-full bg-pink px-3 py-1 text-xs font-medium text-white"><Flag size={11} fill="currentColor" /> Next move</span>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {detailFields(el).length > 0 && (
            <section className="rounded-3xl border border-sage-line bg-white p-5 sm:p-6">
              <ElementDetail element={el} />
            </section>
          )}
          {attachments.length > 0 && (
            <section className="rounded-3xl border border-sage-line bg-white p-5 sm:p-6">
              <h3 className="mb-4 text-base font-medium text-ink">Examples and references</h3>
              <ReportGallery items={attachments} columns={2} />
            </section>
          )}
        </div>
        <div className="space-y-6">
          <ElementMessages element={el} readOnly />
          {(results.length > 0 || links.length > 0) && (
            <section className="rounded-3xl border border-sage-line bg-white p-5 sm:p-6">
              <h3 className="mb-4 text-base font-medium text-ink">{results.length ? 'Results so far' : 'See more'}</h3>
              <ServiceResultsSummary services={results} client={client} className="mb-4" />
              {links.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {links.map(l => (
                    <Link key={l.id} to={l.href} className="inline-flex items-center gap-1 rounded-full border border-sage-line px-3 py-1.5 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink">
                      {l.label} <ArrowRight size={11} />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}
          {journey.length > 0 && (
            <section className="rounded-3xl border border-sage-line bg-white p-5 sm:p-6">
              <h3 className="mb-3 text-base font-medium text-ink">What has moved</h3>
              <ul className="divide-y divide-sage-line">
                {journey.flatMap(g => g.entries).reverse().map(e => (
                  <li key={e.id} className="py-2.5 text-sm">
                    <p className="text-ink">{e.text}</p>
                    <p className="mt-0.5 text-xs text-ink-faint">{shortDate(e.created_at)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </DetailSheet>
  )
}

/**
 * The client's Blueprint: the cover with their goal, where they sit, the
 * next moves, the whole board (every item opens into its detail, its
 * results and the plan behind it), and the journey so far. Read-only and
 * props-driven, so a snapshot renders through exactly the same component
 * as the live board.
 */
export default function BlueprintClientView({ client, clientName, goal, summary, elements = [], attachments = [], log = [], results = null, snapshotLabel = null, prospect = false, onboarding = [], openItem = null }) {
  const groups = groupByDomain(elements)
  const next = nextMoves(elements)
  const journey = buildJourney(log, { clientOnly: true })
  const forElement = id => attachments.filter(a => a.element_id === id)
  const [openId, setOpenId] = useState(openItem)

  const open = openId ? elements.find(e => e.id === openId) || null : null
  useEffect(() => { if (openId && !elements.some(e => e.id === openId)) setOpenId(null) }, [elements, openId])
  const siblings = open ? groups[open.domain] || [] : []
  const index = open ? siblings.findIndex(e => e.id === open.id) : -1

  const count = elements.length
  // Columns with nothing in them are left out rather than saying so
  const shownDomains = DOMAINS.filter(d => groups[d.id]?.length)
  const onTrack = elements.filter(e => e.status === 'green').length
  const forALift = elements.filter(e => e.status === 'amber').length

  return (
    <Report className="print:hidden">
      <ReportCover
        kicker={`Prepared by Distl · ${prospect ? 'Proposal' : 'Blueprint'}${snapshotLabel ? ` · ${snapshotLabel}` : ''}`}
        title={clientName}
        description={STRAPLINE}
        aside={(
          <div className="grid grid-cols-3 gap-4">
            {[[count, 'On the plan', true], [onTrack, statusLabel('green')], [forALift, statusLabel('amber')]].map(([n, label, accent]) => (
              <div key={label}>
                <p className="text-sm text-white/60">{label}</p>
                <p className={cn('mt-1.5 text-3xl font-light leading-none tracking-tight tabular-nums md:text-4xl', accent ? 'text-pink' : 'text-white')}>{n}</p>
              </div>
            ))}
          </div>
        )}
      >
        {goal && <p className="text-lg font-light leading-snug text-sage-deep md:text-xl">“{goal}”</p>}
      </ReportCover>

      {onboarding.length > 0 && (
        <ReportPage title="Getting you started" intro="Where we’re up to setting you up, and anything we need from you.">
          <ClientOnboardingLines rows={onboarding} />
        </ReportPage>
      )}

      {summary && (
        <ReportPage kicker="Where you sit" title="The state of play" aside={<Legend className="lg:justify-end" />}>
          <p className="max-w-4xl text-base leading-relaxed text-ink md:text-lg whitespace-pre-line">{summary}</p>
        </ReportPage>
      )}

      {next.length > 0 && (
        <ReportPage kicker="What we would do first" title={next.length === 1 ? 'The next move' : 'The next moves'} intro={GLUE_LINE}>
          <div className={cn('grid grid-cols-1 gap-4', next.length === 1 ? 'md:grid-cols-2' : next.length === 2 ? 'md:grid-cols-2' : next.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2 xl:grid-cols-4')}>
            {next.map(el => (
              <div key={el.id}>
                <p className="mb-2 text-xs text-ink-faint">{DOMAINS.find(d => d.id === el.domain)?.name}</p>
                <ClientCard element={el} big onOpen={() => setOpenId(el.id)} />
              </div>
            ))}
          </div>
        </ReportPage>
      )}

      <ReportPage
        kicker="The whole picture"
        title="Everything the business needs, and where each piece sits"
        intro="Open any item for what it is, why it matters and what it includes. Ongoing work opens into its results and its plan."
        aside={!summary ? <Legend className="lg:justify-end" /> : null}
      >
        <div className={cn('grid grid-cols-1 gap-4 md:grid-cols-2', { 1: 'xl:grid-cols-1', 2: 'xl:grid-cols-2', 3: 'xl:grid-cols-3', 4: 'xl:grid-cols-4' }[shownDomains.length] || 'xl:grid-cols-5')}>
          {shownDomains.map(d => (
            <section key={d.id} className="flex min-h-[10rem] flex-col rounded-3xl bg-sage-light p-3">
              <header className="mb-3 px-1">
                <h3 className="text-sm font-medium leading-tight text-ink">{d.name}</h3>
                <p className="mt-0.5 text-xs leading-snug text-ink-faint">{d.line}</p>
              </header>
              <div className="space-y-2">
                {groups[d.id].map(el => <ClientCard key={el.id} element={el} onOpen={() => setOpenId(el.id)} />)}
              </div>
            </section>
          ))}
        </div>
        {summary && <Legend className="mt-6 border-t border-sage-line pt-4" />}
      </ReportPage>

      {journey.length > 0 && (
        <ReportPage kicker="The journey so far" title="What has moved, and when">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            {[...journey].reverse().map(g => (
              <div key={g.key} className="min-w-0">
                <div className="mb-1 flex items-center gap-3">
                  <span className="text-xs font-medium text-ink-soft">{g.label}</span>
                  <span className="h-px flex-1 bg-sage-line" />
                </div>
                <ReportList items={[...g.entries].reverse()} renderItem={e => (
                  <>
                    <span className={e.kind === 'note' ? 'text-ink' : 'text-ink-soft'}>{e.text}</span>
                    <span className="block text-xs text-ink-faint">{shortDate(e.created_at)}</span>
                  </>
                )} />
              </div>
            ))}
          </div>
        </ReportPage>
      )}

      <ReportEnd />

      {open && (
        <ClientElementSheet
          key={open.id}
          element={open}
          attachments={forElement(open.id)}
          log={log}
          results={resultsForElement(results, open)}
          client={client}
          clientName={clientName}
          nav={{
            hasPrev: index > 0,
            hasNext: index < siblings.length - 1,
            onPrev: () => index > 0 && setOpenId(siblings[index - 1].id),
            onNext: () => index < siblings.length - 1 && setOpenId(siblings[index + 1].id),
            position: `${index + 1} of ${siblings.length}`,
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </Report>
  )
}

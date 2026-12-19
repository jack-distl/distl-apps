import { Link } from 'react-router-dom'
import { ArrowRight, Flag } from 'lucide-react'
import { LoadingSpinner, Stat, Tag } from '../../components'
import { Report, ReportCover, ReportPage, ReportStats, ReportList, ReportNote, ReportEnd } from '../../components/report'
import { useClientRoute } from '../../hooks'
import { useClientResults } from '../../hooks/useClientResults'
import { periodsLine } from '../../lib/results'
import { plannerHref } from '../../lib/servicePlanner'
import { clientPath } from '../../lib/clientRoutes'
import { formatCurrency, formatHours } from '../../lib/constants'
import { cn } from '../../lib/utils'
import { ChangeIndicator, PositionChip } from '../sitemap/components/Chips'
import { ResultBadge } from './ServiceResultsSummary'

const changeTone = change => (!change || change.kind === 'none' || change.kind === 'flat' ? 'neutral' : change.kind === 'down' ? 'bad' : 'good')

/** A stat's sub line: the change marker, then any note. */
function StatSub({ stat }) {
  if (!stat.change && !stat.sub) return null
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      {stat.change && <ChangeIndicator change={stat.change} className="whitespace-nowrap" />}
      {stat.sub && <span>{stat.sub}</span>}
    </span>
  )
}

/**
 * Results: what we have done for the client and what it moved, every
 * service, in order. The high-level page behind the Blueprint, nothing to
 * do with planning. One layout for the team and the client: the client
 * version keeps to shared periods and client notes, and drops the hours.
 */
export default function Results({ clientView = false }) {
  const { client, clientId, clientsLoading } = useClientRoute()
  const { loading, results } = useClientResults(clientId, { clientView })

  if (!client && !clientsLoading) {
    return <p className="text-ink-soft">Client not found. <Link to="/clients" className="text-pink hover:text-pink-dark">Back to clients</Link></p>
  }
  if (!client || loading || !results) {
    return <div className="flex items-center justify-center py-20"><LoadingSpinner /></div>
  }

  const { services, since, hasAny } = results
  const glance = services
    .filter(s => s.latest?.stats?.length)
    .map(s => {
      const stat = s.latest.stats[0]
      return { key: s.id, label: `${s.label} · ${stat.label}`, value: stat.value, sub: <StatSub stat={{ ...stat, sub: s.latest.label }} />, tone: changeTone(stat.change) }
    })
  const line = since
    ? `What the ongoing work has done and the difference it made, period by period, since ${since}.`
    : 'What the ongoing work has done and the difference it made, period by period, from the first period.'

  return (
    <Report>
      {clientView ? (
        <ReportCover kicker="Prepared by Distl · Results" title={client.name} period={since ? `Since ${since}` : 'Results'} description={line} />
      ) : (
        <div className="mb-2">
          <Tag tone="soft" size="xs">Results</Tag>
          <h1 className="mt-2 text-3xl font-light tracking-tight text-ink">{client.name}</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-soft">{line} Every period shows here, shared with the client or not; the client's Results keeps to what they have been shown.</p>
        </div>
      )}

      {glance.length > 0 && <ReportStats items={glance} columns={Math.min(5, Math.max(2, glance.length))} />}

      {services.map(svc => <ServiceSection key={svc.id} service={svc} client={client} clientView={clientView} />)}

      {!hasAny && (
        <ReportPage kicker="Results" title="Nothing to show yet" intro={clientView ? 'Results appear here once the first period has been shared.' : 'Plan a period in the SEO plan or a plan, add a Sitemap review, and the story starts here.'}>
          {!clientView && (
            <div className="flex flex-wrap gap-2">
              <Link to={clientPath('okr', client)} className="inline-flex h-9 items-center rounded-full border border-sage-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-ink">Open the SEO plan</Link>
              <Link to={clientPath('sitemap', client)} className="inline-flex h-9 items-center rounded-full border border-sage-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-ink">Open the Sitemap</Link>
            </div>
          )}
        </ReportPage>
      )}

      {clientView && hasAny && <ReportEnd />}
    </Report>
  )
}

/** Where a service's own screen is: the SEO plan, or the plan for the service, at one period when asked. */
function planLink(service, client, periodId = null) {
  const base = service.kind === 'seo' ? clientPath('okr', client) : plannerHref(service.id, client)
  return {
    href: periodId ? `${base}?period=${encodeURIComponent(periodId)}` : base,
    label: service.kind === 'seo' ? 'Open the SEO plan' : `Open the ${service.label} plan`,
  }
}

/** One service: the latest numbers, then every period oldest first. */
function ServiceSection({ service, client, clientView }) {
  const latest = service.latest
  const link = planLink(service, client)
  return (
    <ReportPage
      kicker={latest ? `Latest · ${latest.label}` : service.label}
      title={service.label}
      intro={periodsLine(service)}
      aside={latest && (latest.goal || latest.result) ? (
        <div className="lg:text-right">
          {latest.result && <div className="mb-2 lg:flex lg:justify-end"><ResultBadge result={latest.result} /></div>}
          {latest.goal && <p className="text-sm text-ink-soft">{latest.goal}</p>}
        </div>
      ) : null}
    >
      {latest?.stats?.length > 0 && (
        <ReportStats
          className="mb-6"
          columns={Math.min(4, latest.stats.length)}
          items={latest.stats.map(s => ({ key: s.key, label: s.label, value: s.value, accent: !!s.accent, sub: <StatSub stat={s} />, tone: changeTone(s.change) }))}
        />
      )}
      <ol className="divide-y divide-sage-line border-t border-sage-line">
        {service.periods.map(p => <PeriodRow key={p.id} period={p} service={service} client={client} clientView={clientView} />)}
      </ol>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link to={link.href} className="inline-flex items-center gap-1 font-medium text-pink transition-colors hover:text-pink-dark">{link.label} <ArrowRight size={14} /></Link>
        {!clientView && service.kind === 'seo' && !service.hasSitemap && (
          <Link to={clientPath('sitemap', client)} className="text-ink-soft transition-colors hover:text-ink">Start the Sitemap to add reviews</Link>
        )}
      </div>
    </ReportPage>
  )
}

/** One period: when, what we did, what happened. The label opens the plan at that period. */
function PeriodRow({ period: p, service, client, clientView }) {
  const seo = service.kind === 'seo'
  const waiting = !p.reviewed
  const link = p.planPeriodId ? planLink(service, client, p.planPeriodId) : null
  return (
    <li className="grid grid-cols-1 gap-4 py-5 lg:grid-cols-12 lg:gap-6">
      <div className="lg:col-span-3">
        {link ? (
          <Link to={link.href} className="group inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-pink" title={`Open the plan for ${p.label}`}>
            {p.label} <ArrowRight size={13} className="text-sage-deep transition-colors group-hover:text-pink" />
          </Link>
        ) : (
          <p className="font-medium text-ink">{p.label}</p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {p.result ? <ResultBadge result={p.result} /> : <Tag tone="soft" size="xs">{waiting ? (seo ? 'Results to come' : 'In progress') : 'Results in'}</Tag>}
        </div>
        {p.goal && <p className="mt-2 text-sm text-ink-soft">{p.goal}</p>}
        {p.summary && <p className="mt-2 text-sm text-ink">{p.summary}</p>}
        <p className="mt-2 text-xs text-ink-faint">
          {[
            p.mediaSpend ? `${formatCurrency(p.mediaSpend)}/mo media` : null,
            !clientView && seo && p.hours ? `${formatHours(p.hours)} allocated` : null,
          ].filter(Boolean).join(' · ')}
        </p>
      </div>
      <div className="lg:col-span-4">
        <ReportList
          kicker="What we did"
          items={p.work}
          empty={seo ? (clientView ? 'No shared SEO plan period covers these months.' : 'No SEO plan period covers these months.') : 'Nothing recorded for this period yet.'}
          renderItem={w => (
            <>
              <span className="text-ink">{w.text}</span>
              {w.sub && <span className="block text-xs text-ink-faint">{w.sub}</span>}
            </>
          )}
        />
      </div>
      <div className="lg:col-span-5">
        <p className="mb-1 text-sm font-medium text-ink">What happened</p>
        {p.stats.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 py-2">
            {p.stats.map(s => <Stat key={s.key} size="sm" label={s.label} value={s.value} accent={!!s.accent} sub={<StatSub stat={s} />} />)}
          </div>
        ) : (
          <p className="py-2 text-sm text-ink-faint">{seo ? 'Numbers follow once these months are reviewed in the Sitemap.' : 'Numbers follow as the period runs.'}</p>
        )}
        {p.pages.length > 0 && (
          <ul className="mt-1 divide-y divide-sage-line border-t border-sage-line">
            {p.pages.slice(0, 4).map(m => (
              <li key={m.id} className="flex items-center gap-2 py-1.5 text-sm">
                {m.isPriority && <Flag size={10} className="shrink-0 text-pink" fill="currentColor" />}
                <span className="min-w-0 truncate text-ink">{m.name}</span>
                <span className="ml-auto flex shrink-0 items-center gap-2"><PositionChip position={m.position} /><ChangeIndicator change={m.change} /></span>
              </li>
            ))}
            {p.pages.length > 4 && <li className="py-1.5 text-xs text-ink-faint">and {p.pages.length - 4} more</li>}
          </ul>
        )}
        {p.outcomes.length > 0 && (
          <ReportList className={cn(p.stats.length && 'mt-1')} items={p.outcomes} renderItem={o => <>{o.text}{o.sub && <span className="block text-xs text-ink-faint">{o.sub}</span>}</>} />
        )}
        {p.next.length > 0 && (
          <ReportNote className="mt-3" lead="Next:">{p.next.map(n => n.text).join(' ')}</ReportNote>
        )}
      </div>
    </li>
  )
}

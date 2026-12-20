import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { LoadingSpinner } from '../../components'
import { Fold } from '../../components/Fold'
import { Report, ReportEnd } from '../../components/report'
import { useClientRoute } from '../../hooks'
import { useClientResults } from '../../hooks/useClientResults'
import { plannerHref, formatMetric } from '../../lib/servicePlanner'
import { clientPath } from '../../lib/clientRoutes'
import { AIMS, LANDED, aimLabel } from '../../lib/expectations'
import { formatNumber } from '../../lib/sitemap/tree'
import { cn } from '../../lib/utils'

/**
 * Results: for each service, what we expected this period and what
 * happened, then a chart of the periods so far and the work itself. Leads
 * with the expectation, never with "is it better than last quarter?":
 * plenty of retainers are about holding ground or doing the work well
 * (lib/expectations.js). The team's view adds what's behind each result
 * and what's next; Client view hides those.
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

  const { services: all, headline } = results
  // In Client view a service with nothing filled in yet is left out entirely
  const services = clientView ? all.filter(hasContent) : all
  const hasAny = clientView ? services.length > 0 : results.hasAny
  const latestLabels = [...new Set(services.map(s => s.latest?.label).filter(Boolean))]

  return (
    <Report>
      <header className="pt-2">
        <span className="inline-block rounded-full border border-ink px-3.5 py-0.5 text-sm text-ink">{client.name}</span>
        <h1 className="mt-4 max-w-4xl text-3xl font-medium leading-tight tracking-tight text-ink md:text-[2.6rem]">
          {headline || 'What we expected, and what happened'}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-ink-soft">
          {latestLabels.length ? `${latestLabels.join(', ')}. ` : ''}Each service says what we expected, then what happened. Not everything is meant to climb: some work is about holding ground, or simply doing the work well.
        </p>
      </header>

      {services.length > 0 && (
        <nav aria-label="At a glance" className="grid grid-cols-2 gap-3 rounded-[2rem] bg-ink p-3 sm:p-4 md:grid-cols-3 xl:grid-cols-5">
          {services.map(s => <GlanceTile key={s.id} service={s} clientView={clientView} />)}
        </nav>
      )}

      {services.map(svc => <ServicePanel key={svc.id} service={svc} client={client} clientView={clientView} />)}

      {!hasAny && (
        <section className="rounded-3xl bg-sage p-6 md:p-8">
          <h2 className="text-xl font-medium text-ink">Nothing to show yet</h2>
          <p className="mt-1 text-sm text-ink-soft">{clientView ? 'Results appear here once the first period is planned.' : 'Plan a period in the SEO plan or a plan, add a Sitemap review, and results start here.'}</p>
          {!clientView && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to={clientPath('okr', client)} className="inline-flex h-9 items-center rounded-full border border-sage-line bg-white px-4 text-sm font-medium text-ink hover:border-ink">Open the SEO plan</Link>
              <Link to={clientPath('sitemap', client)} className="inline-flex h-9 items-center rounded-full border border-sage-line bg-white px-4 text-sm font-medium text-ink hover:border-ink">Open the Sitemap</Link>
            </div>
          )}
        </section>
      )}

      {hasAny && (
        <footer className="grid grid-cols-1 gap-4 border-t border-sage-line pt-5 md:grid-cols-3">
          {AIMS.map(a => (
            <div key={a.id} className="space-y-1.5">
              <AimPill aim={a.id} />
              <p className="text-sm text-ink-soft">{a.hint}</p>
            </div>
          ))}
        </footer>
      )}

      {clientView && hasAny && <ReportEnd />}
    </Report>
  )
}

/** Whether a service's latest period has anything a client can read: what we expected, numbers, the work or a chart. */
function hasContent(service) {
  const p = service.latest
  if (!p) return false
  return !!(p.expectation || p.goal || p.headline?.raw != null || p.second || p.doing?.length || (service.series || []).length)
}

const pillBase = 'inline-flex items-center whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-medium'

function AimPill({ aim, className }) {
  return <span className={cn(pillBase, 'bg-pink-100 text-ink', className)}>{aimLabel(aim)}</span>
}

function LandedPill({ landed, onInk = false }) {
  const l = LANDED[landed]
  if (!l) return null
  const tone = l.tone === 'ink'
    ? (onInk ? 'bg-pink text-ink' : 'bg-ink text-white')
    : l.tone === 'pink' ? 'bg-pink-100 text-ink' : (onInk ? 'border border-white text-white' : 'border border-ink text-ink')
  return <span className={cn(pillBase, tone)}>{l.label}</span>
}

function GlanceTile({ service: s, clientView }) {
  const p = s.latest
  const value = p?.headline?.value
  return (
    <a href={`#results-${s.id}`} className="flex min-w-0 flex-col gap-1 rounded-2xl bg-white/[0.07] p-4 text-white transition-colors hover:bg-white/[0.12]">
      <span className="text-sm font-medium">{s.label}</span>
      {p && <span className="text-xs text-white/70">{aimLabel(p.aim)}</span>}
      {(value != null || !clientView) && <span className="mt-1 text-3xl font-extralight tracking-tight text-pink tabular-nums">{value ?? '—'}</span>}
      <span className="text-xs text-white/70">{p?.headline?.label || p?.label || ''}</span>
      {p?.landed && <span className="mt-1"><LandedPill landed={p.landed} onInk /></span>}
    </a>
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

function ServicePanel({ service, client, clientView }) {
  const [scopeChoice, setScope] = useState('priority')
  const p = service.latest
  if (!p) return null
  const noun = service.noun || 'quarter'
  const link = planLink(service, client, p.planPeriodId)
  const expectation = p.expectation || p.goal
  const behind = !clientView && p.summary
  const next = !clientView ? (p.next || []).map(n => n.text).join(' ') : ''
  const isSeo = service.kind === 'seo'
  // SEO: one switch for the whole panel, numbers and chart. Priority work first, the whole site on a click
  const hasPriority = !!p.scopes?.priority
  const scope = isSeo && p.scopes ? (scopeChoice === 'priority' && hasPriority ? 'priority' : 'site') : null
  const head = scope ? p.scopes[scope].headline : p.headline
  const hasNumbers = !!(head && head.raw != null)
  // Client view shows only what's filled in: no "not written yet", no empty
  // headings, no lists of work that hasn't been planned.
  const earlier = service.periods.filter(x => x.id !== p.id && (!clientView || x.expectation || x.goal || x.headline?.raw != null)).reverse()
  if (clientView && !hasContent(service)) return null
  return (
    <section id={`results-${service.id}`} className="scroll-mt-28 space-y-4">
      <div className="grid grid-cols-1 gap-6 rounded-[1.75rem] bg-sage p-5 sm:p-6 md:p-8 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-medium text-ink">{service.label}</h2>
            <span className="text-sm text-ink-faint">{p.label}</span>
          </div>
          {scope && (hasPriority || !clientView) && (
            <div className="inline-flex self-start rounded-full bg-white p-0.5 text-xs">
              {[['priority', 'Priority pages and keywords', hasPriority], ['site', 'Whole site', true]].map(([v, label, on]) => (
                <button key={v} type="button" disabled={!on} onClick={() => setScope(v)} className={cn('rounded-full px-3 py-1 font-medium transition-colors disabled:opacity-40', scope === v ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink')}>{label}</button>
              ))}
            </div>
          )}
          {(expectation || !clientView) && (
            <div className="space-y-2 rounded-2xl bg-white p-4">
              <AimPill aim={p.aim} />
              <p className="text-[15px] text-ink"><span className="text-ink-soft">What we expected: </span>{expectation || <span className="text-ink-faint">Not written yet.</span>}</p>
            </div>
          )}
          {(hasNumbers || !clientView) && <p className="mt-1 flex flex-wrap items-center gap-2 text-[15px] font-medium text-ink">What happened <LandedPill landed={p.landed} /></p>}
          {hasNumbers ? (
            <div>
              <p className="text-6xl font-extralight leading-none tracking-tight text-ink tabular-nums">{head.value}</p>
              <p className="mt-1 text-[15px] text-ink-soft">{head.label}{scope && <ChangeSince change={head.change} />}</p>
              {head.expected && <p className="mt-2 text-[15px] text-ink-soft">We expected about <b className="font-medium text-ink">{head.expected}</b></p>}
            </div>
          ) : clientView ? null : (
            <p className="text-sm text-ink-faint">{service.kind === 'seo' ? 'Numbers follow once these months are reviewed in the Sitemap.' : 'Numbers follow as the period runs.'}</p>
          )}
          {isSeo ? (
            <SeoDetail period={p} scope={scope} client={client} clientView={clientView} />
          ) : p.second && (
            <p className="flex flex-wrap items-baseline gap-2 text-[15px] text-ink">
              <span className="text-2xl font-extralight tabular-nums">{p.second.value}</span>
              <span>{p.second.label}</span>
            </p>
          )}
          {(behind || next) && (
            <div className="space-y-1.5 rounded-2xl bg-white p-4 text-sm leading-relaxed text-ink">
              {behind && <p><b className="font-medium">Behind it: </b>{p.summary}</p>}
              {next && <p><b className="font-medium">Next: </b>{next}</p>}
            </div>
          )}
          {!clientView && (
            <Link to={link.href} className="mt-auto inline-flex items-center gap-1 self-start pt-1 text-sm font-medium text-pink hover:text-pink-dark">{link.label} <ArrowRight size={14} /></Link>
          )}
        </div>

        <div className="flex flex-col justify-center gap-5 lg:col-span-7">
          <Chart service={service} scope={scope} />
          {p.doing.length > 0 && (
            <div className="space-y-2">
              <p className="flex justify-between gap-2 text-sm text-ink-soft">
                <span>The work this {noun}</span>
                {service.kind === 'plan' && <span>{p.doing.filter(d => d.on).length} of {p.doing.length} running</span>}
              </p>
              <ul className="space-y-1.5">
                {p.doing.slice(0, 6).map(d => (
                  <li key={d.id} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm text-ink">
                    <span className={cn('h-3.5 w-3.5 shrink-0 rounded-full border-2 border-ink', d.on && 'bg-ink')} />
                    <span className="min-w-0 flex-1">{d.text}</span>
                    {service.kind === 'plan' && <span className="shrink-0 text-xs text-ink-faint">{d.on ? 'Running' : 'Planned'}</span>}
                  </li>
                ))}
                {p.doing.length > 6 && <li className="px-3 text-xs text-ink-faint">and {p.doing.length - 6} more</li>}
              </ul>
            </div>
          )}
        </div>
      </div>

      {earlier.length > 0 && (
        <Fold
          title={`Earlier ${service.noun === 'half year' ? 'periods' : `${noun}s`}`}
          summary={`${earlier.length} before ${p.label}`}
          className="p-4 sm:p-5 md:p-6"
          openLabel="Show"
          closeLabel="Hide"
        >
          <ol className="divide-y divide-sage-line">
            {earlier.map(e => (
              <li key={e.id} className="grid grid-cols-1 gap-2 py-3 text-sm md:grid-cols-12 md:gap-4">
                <span className="font-medium text-ink md:col-span-2">{e.label}</span>
                <span className="text-ink-soft md:col-span-6">
                  {(e.expectation || e.goal || !clientView) && <AimPill aim={e.aim} className="mr-2" />}{e.expectation || e.goal}
                  {scope !== 'site' && e.priority?.value != null && <span className="mt-1 block text-xs">Priority keywords: average ranking {e.priority.value}{e.priority.movement ? `. ${e.priority.movement}` : ''}</span>}
                </span>
                <span className="text-ink md:col-span-2">{e.headline?.raw != null ? <><b className="font-medium">{scope ? (e.scopes?.[scope]?.headline?.value ?? '—') : e.headline.value}</b>{scope && <span className="text-ink-faint"> clicks</span>}{e.headline.expected ? <span className="text-ink-faint"> of {e.headline.expected}</span> : null}</> : !clientView && <span className="text-ink-faint">To come</span>}</span>
                <span className="md:col-span-2 md:text-right"><LandedPill landed={e.landed} /></span>
              </li>
            ))}
          </ol>
        </Fold>
      )}
    </section>
  )
}

const fmt = (v, unit) => (unit ? formatMetric(v, unit) : formatNumber(v))

/** Bars with a mark for what we expected, or plain columns where nothing was set (SEO's clicks). */
function Chart({ service: svc, scope = null }) {
  const [alt, setAlt] = useState(false)
  // SEO follows the panel's Priority / Whole site switch, clicks or ranking
  const set = scope && svc.scopeSeries ? svc.scopeSeries[scope] : null
  const base = set ? { ...svc, series: set.clicks, seriesLabel: set.clicksLabel, lowerIsBetter: false } : svc
  const altSeries = set ? set.ranking : svc.altSeries
  const hasAlt = (altSeries || []).length > 0
  const service = alt && hasAlt ? { ...svc, series: altSeries, seriesLabel: set ? set.rankingLabel : svc.altSeriesLabel, lowerIsBetter: true, perList: scope !== 'site' } : base
  const data = (service.series || []).slice(-6)
  if (!data.length) return null
  const toggle = hasAlt && (
    <div className="inline-flex rounded-full bg-white p-0.5 text-xs">
      {[[false, 'Clicks'], [true, 'Ranking']].map(([v, label]) => (
        <button key={label} type="button" onClick={() => setAlt(v)} className={cn('rounded-full px-3 py-1 font-medium transition-colors', alt === v ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink')}>{label}</button>
      ))}
    </div>
  )
  if (service.lowerIsBetter && !data.some(d => d.expected != null)) return <PositionChart service={service} data={data} toggle={toggle} />
  const withExpected = data.some(d => d.expected != null)
  const max = Math.max(...data.flatMap(d => [d.actual || 0, d.expected || 0])) * 1.12 || 1
  const last = data.length - 1
  return (
    <div className="space-y-3">
      {toggle}
      <p className="flex flex-wrap justify-between gap-2 text-sm text-ink-soft">
        <span>{service.seriesLabel}{withExpected ? ' against what we expected' : ''}{service.lowerIsBetter ? ', lower is better' : ''}</span>
        {withExpected && <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3.5 w-[3px] rounded bg-ink" />What we expected</span>}
      </p>
      {withExpected ? (
        <div className="space-y-2.5">
          {data.map((d, i) => (
            <div key={d.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
              <span className="whitespace-nowrap text-ink-soft">{d.label}</span>
              <div className="relative h-5 rounded-full bg-white">
                <div className={cn('absolute inset-y-0 left-0 rounded-full', i === last ? 'bg-pink' : 'bg-ink')} style={{ width: `${(d.actual / max) * 100}%` }} />
                {d.expected != null && <div className="absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded bg-ink" style={{ left: `${(d.expected / max) * 100}%` }} title={`Expected ${fmt(d.expected, d.unit)}`} />}
              </div>
              <span className="text-right leading-tight">
                <b className="font-medium tabular-nums text-ink">{fmt(d.actual, d.unit)}</b>
                {d.expected != null && <span className="block text-xs text-ink-faint">expected {fmt(d.expected, d.unit)}</span>}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div>
          <div className="grid h-48 auto-cols-fr grid-flow-col items-end gap-2 pt-6">
            {data.map((d, i) => (
              <div key={d.id} className="relative flex h-full flex-col justify-end">
                <span className="absolute inset-x-0 text-center text-xs font-medium tabular-nums text-ink" style={{ bottom: `calc(${(d.actual / max) * 100}% + 4px)` }}>{fmt(d.actual, d.unit)}</span>
                <div className={cn('rounded-t-xl rounded-b-md', i === last ? 'bg-pink' : 'bg-sage-deep')} style={{ height: `${(d.actual / max) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 grid auto-cols-fr grid-flow-col gap-2 text-center text-[11px] leading-tight text-ink-soft">
            {data.map(d => <span key={d.id}>{d.label}</span>)}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Positions as columns, where lower is better: a taller column is a better
 * ranking, so position 1 is full height and the worst shown sits low.
 */
function PositionChart({ service, data, toggle }) {
  const worst = Math.max(...data.map(d => d.actual)) * 1.25 + 1
  const height = pos => Math.max(6, ((worst - pos) / (worst - 1)) * 100)
  const last = data.length - 1
  return (
    <div className="space-y-3">
      {toggle}
      <p className="text-sm text-ink-soft">{service.seriesLabel}{service.perList ? ', each period on its own list' : ''}. Lower is better, so a taller column is a better ranking.</p>
      <div>
        <div className="grid h-48 auto-cols-fr grid-flow-col items-end gap-2 pt-6">
          {data.map((d, i) => (
            <div key={d.id} className="relative flex h-full flex-col justify-end">
              <span className="absolute inset-x-0 text-center text-xs font-medium tabular-nums text-ink" style={{ bottom: `calc(${height(d.actual)}% + 4px)` }}>{d.actual}</span>
              <div className={cn('rounded-t-xl rounded-b-md', i === last ? 'bg-pink' : 'bg-sage-deep')} style={{ height: `${height(d.actual)}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-2 grid auto-cols-fr grid-flow-col gap-2 text-center text-[11px] leading-tight text-ink-soft">
          {data.map(d => <span key={d.id}>{d.label}</span>)}
        </div>
      </div>
    </div>
  )
}

const keywordList = list => list.map(k => (k.position != null ? `${k.keyword} (${k.position})` : k.keyword)).join(', ')

/** "Up 12" / "Down 3" / "Held" for a change; positions read up when they fall. */
function ChangeText({ change, places = false }) {
  if (!change || change.kind === 'none' || change.kind === 'new') return null
  if (change.kind === 'flat') return <span className="text-ink-soft">Held</span>
  const n = places ? `${change.delta} place${change.delta === 1 ? '' : 's'}` : formatNumber(change.delta)
  return <span className={change.kind === 'up' ? 'font-medium text-ink' : 'text-ink-soft'}>{change.kind === 'up' ? 'Up' : 'Down'} {n}</span>
}

/** Clicks, times seen and average ranking for the set, each with its change since the last review. */
function Figures({ figures }) {
  return (
    <div className={cn('grid gap-2', figures.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
      {figures.map(f => (
        <div key={f.key} className="rounded-2xl bg-white p-3">
          <p className="text-2xl font-extralight tabular-nums leading-tight text-ink">{f.value ?? '—'}</p>
          <p className="text-xs text-ink-soft">{f.label}</p>
          <p className="mt-0.5 text-xs"><ChangeText change={f.change} places={f.key === 'position'} /></p>
        </div>
      ))}
    </div>
  )
}

/** "up 120 since the last review" after a headline label. */
function ChangeSince({ change }) {
  if (!change || change.kind === 'none' || change.kind === 'new') return null
  if (change.kind === 'flat') return <span>, the same as the last review</span>
  return <span>, {change.kind === 'up' ? 'up' : 'down'} {formatNumber(change.delta)} since the last review</span>
}

/**
 * Under SEO's headline: times seen and the average ranking for the scope the
 * switch is on, then for the priority work how the keywords moved and the
 * pages and keywords behind a click. The ranking is labelled with what it
 * covers: the priority keywords, or every tracked keyword for the whole site.
 * With no priority list, team view says where to set one; Client view says nothing.
 */
function SeoDetail({ period: p, scope, client, clientView }) {
  const [open, setOpen] = useState(null)
  if (!p.reviewed || !p.scopes) return null
  const set = p.scopes[scope]
  const kw = p.priority
  const pg = p.priorityPages
  const hasKw = kw && !kw.empty
  const hasPg = pg && !pg.empty
  const th = 'py-1.5 pr-3 text-right font-normal'
  const td = 'py-1.5 pr-3 text-right tabular-nums'
  const showButton = (key, label) => (
    <button type="button" onClick={() => setOpen(o => (o === key ? null : key))} aria-expanded={open === key} className="inline-flex items-center gap-1 text-sm font-medium text-ink hover:text-ink-soft">
      {open === key ? `Hide the ${label}` : `Show the ${label}`} <ChevronDown size={14} className={cn('transition-transform', open === key && 'rotate-180')} />
    </button>
  )
  return (
    <div className="flex flex-col gap-2">
      <Figures figures={set.figures} />
      {scope === 'site' && !p.scopes.priority && !clientView && (
        <p className="rounded-2xl bg-white p-4 text-sm text-ink-soft">
          No priority keywords set for this period. <Link to={clientPath('sitemap', client)} className="font-medium text-pink hover:text-pink-dark">Set them on the Sitemap</Link>, in this review.
        </p>
      )}
      {scope === 'priority' && (
        <>
          {hasKw && kw.movement && <p className="text-[15px] text-ink">Priority keywords: {kw.movement.charAt(0).toLowerCase() + kw.movement.slice(1)}{kw.detail ? <span className="text-ink-soft">, {kw.detail}</span> : null}.</p>}
          {hasKw && kw.newToList.length > 0 && <p className="text-sm text-ink-soft">New to the list this period: {keywordList(kw.newToList)}</p>}
          {hasKw && kw.newRanking.length > 0 && <p className="text-sm text-ink-soft">Ranking for the first time: {keywordList(kw.newRanking)}</p>}
          {hasKw && kw.notRanking.length > 0 && <p className="text-sm text-ink-soft">Not ranking: {keywordList(kw.notRanking)}</p>}
          {!hasKw && !clientView && (
            <p className="text-sm text-ink-soft">No priority keywords set for this period. <Link to={clientPath('sitemap', client)} className="font-medium text-pink hover:text-pink-dark">Set them on the Sitemap</Link>.</p>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {hasPg && pg.pages.length > 0 && showButton('pages', `${pg.count === 1 ? 'page' : `${pg.count} pages`}`)}
            {hasKw && showButton('keywords', `${kw.count === 1 ? 'keyword' : `${kw.count} keywords`}`)}
          </div>
          {open === 'pages' && hasPg && (
            <div className="overflow-x-auto rounded-2xl bg-white p-3">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-ink-soft"><th className="py-1.5 pr-3 font-normal">Page</th><th className={th}>Clicks</th><th className={th}>Times seen</th><th className="py-1.5 text-right font-normal">Average ranking</th></tr></thead>
                <tbody className="divide-y divide-sage-line">
                  {pg.pages.map(r => (
                    <tr key={r.id}>
                      <td className="py-1.5 pr-3 text-ink">{r.name}</td>
                      <td className={td}>{formatNumber(r.clicks)} <span className="block text-xs"><ChangeText change={r.clicksChange} /></span></td>
                      <td className={cn(td, 'text-ink-soft')}>{formatNumber(r.impressions)}</td>
                      <td className="py-1.5 text-right tabular-nums">{r.avgPosition ?? '—'} <span className="block text-xs"><ChangeText change={r.avgPositionChange} places /></span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {open === 'keywords' && hasKw && (
            <div className="overflow-x-auto rounded-2xl bg-white p-3">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-soft">
                    <th className="py-1.5 pr-3 font-normal">Keyword</th>
                    <th className={th}>Clicks</th>
                    <th className={th}>Times seen</th>
                    <th className={th}>Last review</th>
                    <th className={th}>This review</th>
                    <th className="py-1.5 text-right font-normal">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-line">
                  {kw.keywords.map(k => (
                    <tr key={k.id}>
                      <td className="py-1.5 pr-3 text-ink">{k.keyword}</td>
                      <td className={td}>{k.clicks != null ? formatNumber(k.clicks) : '—'}</td>
                      <td className={cn(td, 'text-ink-soft')}>{k.impressions != null ? formatNumber(k.impressions) : '—'}</td>
                      <td className={cn(td, 'text-ink-soft')}>{k.before ?? '—'}</td>
                      <td className={cn(td, 'text-ink')}>{k.position ?? 'Not ranking'}</td>
                      <td className="py-1.5 text-right tabular-nums">{changeCell(k)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function changeCell(k) {
  if (k.status === 'moved') {
    if (k.delta === 0) return <span className="text-ink-soft">Held</span>
    return <span className={k.delta > 0 ? 'font-medium text-ink' : 'text-ink-soft'}>{k.delta > 0 ? 'Up' : 'Down'} {Math.abs(k.delta)}</span>
  }
  const words = { new_to_list: 'New to the list', new_ranking: 'Ranking for the first time', not_ranking: '', first: '' }
  return <span className="text-xs text-ink-faint">{words[k.status]}</span>
}

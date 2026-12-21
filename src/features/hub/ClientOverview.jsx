import { useMemo } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Flag, LifeBuoy, Link2 } from 'lucide-react'
import { LoadingSpinner, Hint, Stat, Tag } from '../../components'
import { useClientRoute, useClientRetainers } from '../../hooks'
import { useClientResults } from '../../hooks/useClientResults'
import { useBlueprint } from '../../hooks/useBlueprint'
import { useClientView } from '../../hooks/useClientView'
import { useAccess } from '../../hooks/useAccess'
import { ClientTabs } from '../../components/ClientTabs'
import { clientPath } from '../../lib/clientRoutes'
import { plannerHref, PLAN_RESULTS } from '../../lib/servicePlanner'
import { STATUS_META, monthLabel } from '../../lib/blueprint'
import { buildClientSummary, monthIndexLabel, lineLabel, SEO_LINE } from '../../lib/clientSummary'
import { formatCurrency } from '../../lib/constants'
import { ChangeIndicator } from '../sitemap/components/Chips'
import { ResultBadge } from './ServiceResultsSummary'
import { cn } from '../../lib/utils'
import { ProcessButton } from '../processes/ProcessButton'
import { ClientChecklists } from './ClientChecklists'

function StatusChip({ status }) {
  const meta = STATUS_META[status]
  if (!meta) return null
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium', meta.chip)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  )
}

function Section({ title, hint, action, children, className }) {
  return (
    <section className={cn('mb-10', className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="inline-flex items-center gap-1 text-base font-semibold text-ink">
          {title}
          {hint && <Hint size={12}>{hint}</Hint>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Label({ children }) {
  return <div className="mb-1.5 text-xs font-medium text-ink-faint">{children}</div>
}

/** Where a line's period opens: the SEO plan or the service's plan, at that period. */
function lineHref(line, client, periodId) {
  const base = line.id === SEO_LINE ? clientPath('okr', client) : plannerHref(line.id, client)
  return periodId ? `${base}?period=${periodId}` : base
}

/**
 * The client Overview: the big picture for the team. Where the client is
 * heading, the current retainer, what they're on (each service's plan and
 * results), what we could help with next and the internal notes.
 * Internal: in Client view it hands over to the Blueprint, which is the
 * client's version of the same story.
 */
export default function ClientOverview() {
  const { client, clientId, clientsLoading } = useClientRoute()
  const { clientView } = useClientView()
  const { can } = useAccess()
  const { retainers, loading: retainersLoading } = useClientRetainers(clientId)
  const { loading: resultsLoading, results, periods, plans } = useClientResults(clientId)
  const { board, loading: boardLoading } = useBlueprint(clientId)

  const summary = useMemo(() => {
    if (!client || resultsLoading || boardLoading || retainersLoading) return null
    return buildClientSummary({ client, retainers, board, okrPeriods: periods, plansByService: plans, results })
  }, [client, resultsLoading, boardLoading, retainersLoading, retainers, board, periods, plans, results])

  if (client && clientView) {
    if (can('blueprint')) return <Navigate to={clientPath('clients', client, 'blueprint')} replace />
    if (can('results')) return <Navigate to={clientPath('clients', client, 'results')} replace />
  }
  if (!client && !clientsLoading) {
    return (
      <div className="max-w-2xl">
        <Link to="/clients" className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-pink"><ArrowLeft size={16} /> Back to clients</Link>
        <p className="text-ink-soft">Client not found.</p>
      </div>
    )
  }
  if (!client || !summary) {
    return <div className="flex items-center justify-center py-20"><LoadingSpinner /></div>
  }

  const { money, lines, projects, nextUp, timeline, notes } = summary
  const blueprintHref = clientPath('clients', client, 'blueprint')
  const resultsHref = clientPath('clients', client, 'results')

  return (
    <div className="w-full max-w-[1860px]">
      <ClientTabs client={client} />

      {/* Where they're at, and the current retainer */}
      <header className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold text-ink">{client.name}</h1>
            <Tag tone={summary.stage === 'active' ? 'pink' : 'soft'} size="xs">{summary.stageLabel}</Tag>
            {can('snapshot') && (
              <Link to={clientPath('clients', client, 'snapshot')} className="inline-flex items-center gap-1.5 rounded-full border border-sage-line px-3 py-1 text-xs font-medium text-ink-soft hover:border-pink hover:text-pink">
                <Link2 size={13} /> Client snapshot
              </Link>
            )}
            {can('client_hub') && (
              <Link to={clientPath('clients', client, 'hub')} className="inline-flex items-center gap-1.5 rounded-full border border-sage-line px-3 py-1 text-xs font-medium text-ink-soft hover:border-pink hover:text-pink">
                <LifeBuoy size={13} /> Client hub
              </Link>
            )}
          </div>
          {summary.goal ? (
            <div className="mt-5">
              <Label>Where they’re heading</Label>
              <p className="text-xl font-light italic leading-snug text-ink">{summary.goal}</p>
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-faint">
              No goal on the Blueprint yet. <Link to={blueprintHref} className="font-medium text-pink hover:text-pink-dark">Set it on the Blueprint</Link>
            </p>
          )}
        </div>
        <div className="shrink-0 rounded-3xl border border-sage-line bg-white px-6 py-5 lg:min-w-[16rem]">
          <Stat
            label="Current retainer"
            value={money.monthly ? formatCurrency(money.monthly) : '—'}
            accent
            sub={money.rows.length ? money.rows.map(r => `${r.label} ${formatCurrency(r.amount)}`).join(' · ') : 'No retainers yet. Add them under Edit client.'}
            hint="A month, from each service’s retainer under Edit client. Where the SEO plan or a plan sets its own retainer for the period, that one counts."
          />
        </div>
      </header>

      {/* What they're on and why */}
      <Section
        title="What they’re on"
        hint="One row per piece of ongoing work: its plan for the period running now and its latest results. Running Blueprint items without a plan are listed under it as projects."
        action={<Link to={blueprintHref} className="inline-flex items-center gap-1 text-sm font-medium text-pink hover:text-pink-dark">Blueprint <ArrowRight size={14} /></Link>}
      >
        {lines.length === 0 && projects.length === 0 ? (
          <div className="rounded-3xl border border-sage-line bg-white p-8 text-center text-sm text-ink-soft">
            Nothing running yet. Mark what they’re on as On track on the <Link to={blueprintHref} className="font-medium text-pink hover:text-pink-dark">Blueprint</Link>, or add a retainer under Edit client.
          </div>
        ) : (
          <div className="space-y-4">
            {lines.map(line => <LineCard key={line.id} line={line} client={client} />)}
            {projects.length > 0 && (
              <div className="rounded-3xl border border-sage-line bg-white p-6">
                <Label>Projects</Label>
                <ul className="divide-y divide-sage-line">
                  {projects.map(p => (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 first:pt-1 last:pb-0">
                      <span className="font-medium text-ink">{p.title}</span>
                      {p.services && <span className="text-xs text-pink">{p.services}</span>}
                      <StatusChip status={p.status} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Section>

      {/* Onboarding checklists */}
      {can('onboarding') && <ClientChecklists client={client} />}

      {/* Timeline */}
      {timeline && <Timeline timeline={timeline} lines={lines} client={client} />}

      <div className="grid gap-x-10 lg:grid-cols-2">
        {/* What we could help with next */}
        <Section
          title="What we could help with next"
          hint="The Blueprint’s next moves first, then the items on Later."
        >
          {nextUp.length ? (
            <ul className="divide-y divide-sage-line rounded-3xl border border-sage-line bg-white px-6 py-2">
              {nextUp.map(n => (
                <li key={n.id} className="py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.nextUp && <Flag size={12} className="shrink-0 text-pink" fill="currentColor" />}
                    <span className="font-medium text-ink">{n.title}</span>
                    {n.services && <span className="text-xs text-pink">{n.services}</span>}
                    {n.nextUp && <Tag size="xs" tone="pink">Next move</Tag>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-3xl border border-sage-line bg-white p-6 text-sm text-ink-faint">Nothing on Later and no next move set on the Blueprint.</p>
          )}
        </Section>

        {/* Internal notes */}
        <Section
          title="Internal notes"
          hint="The team’s notes from the Blueprint. The client never sees these."
          action={<Link to={blueprintHref} className="inline-flex items-center gap-1 text-sm font-medium text-pink hover:text-pink-dark">{summary.noteCount > notes.length ? `All ${summary.noteCount}` : 'Add a note'} <ArrowRight size={14} /></Link>}
        >
          {notes.length ? (
            <ul className="divide-y divide-sage-line rounded-3xl border border-sage-line bg-white px-6 py-2">
              {notes.map(n => (
                <li key={n.id} className="py-3">
                  <p className="whitespace-pre-line text-sm text-ink">{n.body}</p>
                  <p className="mt-1 text-xs text-ink-faint">{[n.actor_name, monthLabel(n.created_at)].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-3xl border border-sage-line bg-white p-6 text-sm text-ink-faint">No internal notes yet. Add them from the Blueprint’s Notes.</p>
          )}
        </Section>
      </div>

      {results?.hasAny && (
        <p className="text-sm text-ink-soft">
          Every period’s numbers, service by service, are on <Link to={resultsHref} className="font-medium text-pink hover:text-pink-dark">Results</Link>.
        </p>
      )}
    </div>
  )
}

/** One piece of ongoing work: its retainer, its plan for the period running now, its latest results. */
function LineCard({ line, client }) {
  const { can } = useAccess()
  const cur = line.current
  const latest = line.latest
  const planName = line.id === SEO_LINE ? 'SEO plan' : `${line.label} plan`
  const whenLabel = cur && (cur.when === 'now' ? `Month ${cur.month} of ${cur.months}` : cur.when === 'next' ? 'Starts next' : 'Last period')
  return (
    <article className="rounded-3xl border border-sage-line bg-white">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-sage-line px-6 py-4">
        <h3 className="text-lg font-semibold text-ink">{line.label}</h3>
        {line.status ? <StatusChip status={line.status} /> : <Tag size="xs" tone="soft">Not on the Blueprint</Tag>}
        <span className="ml-auto text-sm text-ink">
          {line.retainer > 0 ? (
            <>
              <b className="font-semibold">{formatCurrency(line.retainer)}</b> a month
              {line.retainerSharedWith.length > 0 && <span className="text-ink-faint"> · shared with {line.retainerSharedWith.map(lineLabel).join(', ')}</span>}
            </>
          ) : <span className="text-ink-faint">No retainer</span>}
        </span>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-2 lg:divide-x lg:divide-sage-line lg:[&>*:first-child]:pr-6 lg:[&>*:last-child]:pl-6">
        {/* The plan */}
        <div className="min-w-0">
          <Label>{planName}</Label>
          {cur ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={lineHref(line, client, cur.id)} className="font-medium text-ink hover:text-pink">{cur.label}</Link>
                <span className="text-xs text-ink-faint">{whenLabel}</span>
              </div>
              {cur.goal && <p className="mt-1 line-clamp-1 text-sm text-ink-soft" title={cur.goal}>{cur.goal}</p>}
              {cur.tasks.length > 0 && (
                <ul className="mt-2 space-y-0.5 text-sm text-ink">
                  {cur.tasks.slice(0, 5).map((o, i) => <li key={i} className="truncate">· {o}</li>)}
                  {cur.tasks.length > 5 && <li className="text-xs text-ink-faint">and {cur.tasks.length - 5} more</li>}
                </ul>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-faint">
              Nothing planned yet. <Link to={lineHref(line, client)} className="font-medium text-pink hover:text-pink-dark">Plan a period</Link>
            </p>
          )}
        </div>

        {/* The results */}
        <div className="min-w-0">
          <Label>{line.label} results</Label>
          {latest && latest.stats.length ? (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-xs text-ink-soft">{latest.label}</span>
                <ResultBadge result={latest.result} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                {latest.stats.map((s, i) => (
                  <div key={s.key || i} className="min-w-0">
                    <div className="text-xl font-light leading-none tabular-nums text-ink">{s.value}</div>
                    <div className="mt-1 min-h-4 leading-4"><ChangeIndicator change={s.change} /></div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-ink-faint">{s.label}</div>
                  </div>
                ))}
              </div>
            </>
          ) : latest?.result ? (
            <div className="flex items-center gap-2"><span className="text-xs text-ink-soft">{latest.label}</span><ResultBadge result={latest.result} /></div>
          ) : (
            <p className="text-sm text-ink-faint">{line.id === SEO_LINE ? 'Numbers follow at the first Sitemap review.' : 'Numbers follow at the first review of a plan.'}</p>
          )}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2 border-t border-sage-line px-6 py-3 text-sm">
        {can('processes') && <ProcessButton service={line.id} client={client} className="inline-flex items-center gap-1 text-ink-soft hover:text-ink" />}
        <Link to={lineHref(line, client)} className="inline-flex items-center gap-1 font-medium text-pink hover:text-pink-dark">
          {planName} <ArrowRight size={14} />
        </Link>
      </footer>
    </article>
  )
}

const RESULT_BAR = {
  met: 'bg-green-100 border-green-300 text-green-800',
  partial: 'bg-amber-50 border-amber-300 text-amber-800',
  missed: 'bg-red-50 border-red-300 text-red-800',
}

/** Every period of every line on one month axis, with today marked. */
function Timeline({ timeline, lines, client }) {
  const { first, months, today, rows, hidden } = timeline
  const cols = months.length
  const pct = i => `${((i - first) / cols) * 100}%`
  const lineById = Object.fromEntries(lines.map(l => [l.id, l]))
  return (
    <Section
      title="Timeline"
      hint="Each bar is a period in the SEO plan or a service’s plan. Green, amber and red show how a finished plan went; the outlined bar is the one running now."
    >
      <div className="overflow-x-auto rounded-3xl border border-sage-line bg-white p-6">
        <div className="min-w-[720px]">
          {/* Month axis */}
          <div className="ml-32 flex border-b border-sage-line pb-1.5 text-[11px] text-ink-faint">
            {months.map(m => (
              <div key={m} className="flex-1 truncate" style={{ minWidth: 0 }}>
                {(m % 12 === 0 || m === first) ? monthIndexLabel(m) : (cols <= 15 ? monthIndexLabel(m).slice(0, 3) : '')}
              </div>
            ))}
          </div>
          <div className="relative">
            {today != null && (
              <div className="pointer-events-none absolute inset-y-0 z-10 ml-32" style={{ left: 0, right: 0 }}>
                <div className="absolute inset-y-0 border-l-2 border-pink/60" style={{ left: pct(today + 0.5) }}>
                  <span className="absolute -top-0.5 left-1 text-[10px] font-medium text-pink">Today</span>
                </div>
              </div>
            )}
            {rows.map(r => (
              <div key={r.id} className="flex items-center border-b border-sage-line/60 py-2 last:border-0">
                <div className="w-32 shrink-0 truncate pr-3 text-sm font-medium text-ink">{r.label}</div>
                <div className="relative h-8 flex-1">
                  {r.bars.map(b => (
                    <Link
                      key={b.id}
                      to={lineHref(lineById[r.id] || { id: r.id }, client, b.id)}
                      title={[b.label, b.goal, b.result && PLAN_RESULTS.find(x => x.id === b.result)?.label].filter(Boolean).join(' · ')}
                      className={cn(
                        'absolute inset-y-0.5 flex items-center overflow-hidden rounded-lg border px-2 text-[11px] transition-colors hover:border-pink',
                        b.isCurrent ? 'border-2 border-pink bg-pink/5 text-ink' : RESULT_BAR[b.result] || 'border-sage-line bg-sage text-ink-soft'
                      )}
                      style={{ left: `calc(${pct(b.start)} + 2px)`, width: `calc(${((b.end - b.start + 1) / cols) * 100}% - 4px)` }}
                    >
                      <span className="truncate">{b.goal || b.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        {hidden > 0 && <p className="mt-3 text-xs text-ink-faint">{hidden} earlier period{hidden === 1 ? '' : 's'} before {monthIndexLabel(first)} not shown.</p>}
      </div>
    </Section>
  )
}

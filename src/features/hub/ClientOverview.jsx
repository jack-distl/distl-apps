import { useMemo } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ExternalLink, Flag } from 'lucide-react'
import { LoadingSpinner, Hint, Stat, Tag } from '../../components'
import { StatRow } from '../../components/Stat'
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

const hoursText = h => `${h % 1 ? h.toFixed(1) : h} hour${h === 1 ? '' : 's'}`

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
 * at, what they're on and why, what it's worth and the hours it buys, what
 * we're doing right now, how it's going and what we could help with next.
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
  const meta = [
    summary.signedOn && `Signed on ${monthLabel(summary.signedOn)}`,
    summary.since && `Planned work since ${summary.since}`,
    `${lines.length + projects.length} service${lines.length + projects.length === 1 ? '' : 's'} running`,
  ].filter(Boolean)

  return (
    <div className="w-full max-w-[1400px]">
      <ClientTabs client={client} />

      {/* Where they're at */}
      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold text-ink">{client.name}</h1>
          <Tag tone={summary.stage === 'active' ? 'pink' : 'soft'} size="xs">{summary.stageLabel}</Tag>
        </div>
        <p className="mt-1.5 text-sm text-ink-soft">{meta.join(' · ')}</p>
        {summary.goal ? (
          <div className="mt-5 max-w-3xl">
            <Label>Where they’re heading</Label>
            <p className="text-xl font-light italic leading-snug text-ink">{summary.goal}</p>
            {summary.summary && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{summary.summary}</p>}
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink-faint">
            No goal on the Blueprint yet. <Link to={blueprintHref} className="font-medium text-pink hover:text-pink-dark">Set it on the Blueprint</Link>
          </p>
        )}
      </header>

      {/* The numbers */}
      <StatRow columns={money.mediaMonthly ? 4 : 3} className="mb-10">
        <Stat
          label="Retainer a month"
          value={money.monthly ? formatCurrency(money.monthly) : '—'}
          accent
          sub={money.rows.length ? money.rows.map(r => `${r.label} ${formatCurrency(r.amount)}`).join(' · ') : 'No retainers recorded. Add them under Edit client.'}
          hint="Each service’s retainer from Edit client. Where the period running (or the last one) in the SEO plan or a plan sets its own retainer, that one counts."
        />
        <Stat
          label="Hours a month"
          value={money.hours ? `${money.hours}h` : '—'}
          sub={`At $${money.rate} an hour, before buffers`}
          hint="The retainer divided by the hourly rate. The SEO plan takes ad hoc, account management and offsite out of its share before planning tasks."
        />
        <Stat
          label="A year"
          value={money.annual ? formatCurrency(money.annual) : '—'}
          sub="The monthly retainer times twelve"
        />
        {money.mediaMonthly > 0 && (
          <Stat
            label="Media budget a month"
            value={formatCurrency(money.mediaMonthly)}
            sub={`${money.media.map(m => m.label).join(' and ')}, paid to the platforms`}
            hint="What the client spends on media through the plans running now. Not ours, and not in the retainer."
          />
        )}
      </StatRow>

      {/* What they're on and why */}
      <Section
        title="What they’re on and why"
        hint="One row per piece of ongoing work: the Blueprint items behind it and why, the period running now, and the latest numbers. Running items without a plan are listed under it as projects."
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
                    <li key={p.id} className="grid gap-x-6 gap-y-1 py-3 first:pt-1 last:pb-0 md:grid-cols-[minmax(0,16rem)_1fr]">
                      <div>
                        <div className="font-medium text-ink">{p.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <StatusChip status={p.status} />
                          {p.services && <span className="text-xs text-pink">{p.services}</span>}
                        </div>
                      </div>
                      <p className="text-sm text-ink-soft">{p.why || <span className="text-ink-faint">No why written on the Blueprint yet.</span>}</p>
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
          hint="The Blueprint’s next moves first, then the items on Later with the most impact."
        >
          {nextUp.length ? (
            <ul className="divide-y divide-sage-line rounded-3xl border border-sage-line bg-white px-6 py-2">
              {nextUp.map(n => (
                <li key={n.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.nextUp && <Flag size={12} className="shrink-0 text-pink" fill="currentColor" />}
                    <span className="font-medium text-ink">{n.title}</span>
                    {n.services && <span className="text-xs text-pink">{n.services}</span>}
                    {n.nextUp && <Tag size="xs" tone="pink">Next move</Tag>}
                  </div>
                  {(n.why || n.what) && <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{n.why || n.what}</p>}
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

/** One piece of ongoing work: why, right now, how it's going, the money. */
function LineCard({ line, client }) {
  const { can } = useAccess()
  const cur = line.current
  const latest = line.latest
  const whenLabel = cur && (cur.when === 'now' ? `Month ${cur.month} of ${cur.months}` : cur.when === 'next' ? 'Starts next' : 'Last period, nothing planned after it')
  return (
    <article className="rounded-3xl border border-sage-line bg-white">
      <div className="grid gap-6 p-6 lg:grid-cols-3 lg:divide-x lg:divide-sage-line lg:[&>*]:px-6 lg:[&>*:first-child]:pl-0 lg:[&>*:last-child]:pr-0">
        {/* Why */}
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-ink">{line.label}</h3>
            {line.status ? <StatusChip status={line.status} /> : <Tag size="xs" tone="soft">Not on the Blueprint</Tag>}
            {line.status === 'grey' && <span className="text-xs text-ink-faint">but it has a retainer or plan</span>}
          </div>
          {line.why ? (
            <p className="text-sm leading-relaxed text-ink-soft">{line.why}</p>
          ) : (
            <p className="text-sm text-ink-faint">{line.onBoard ? 'No why written on the Blueprint yet.' : 'Running from its retainer or plan. Add it to the Blueprint to say why.'}</p>
          )}
          {line.items.length > 1 && (
            <p className="mt-2 text-xs text-ink-faint">Covers {line.items.map(i => i.title).join(', ')}</p>
          )}
        </div>

        {/* Right now */}
        <div className="min-w-0">
          <Label>Right now</Label>
          {cur ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={lineHref(line, client, cur.id)} className="font-medium text-ink hover:text-pink">{cur.label}</Link>
                <span className="text-xs text-ink-faint">{whenLabel}</span>
                {cur.tier && <Tag size="xs" tone="soft">Tier {cur.tier}</Tag>}
              </div>
              {cur.goal ? <p className="mt-1.5 text-sm text-ink">{cur.goal}</p> : <p className="mt-1.5 text-sm text-ink-faint">No goal set for this period.</p>}
              {cur.objectives.length > 0 && (
                <ul className="mt-2 space-y-0.5 text-sm text-ink-soft">
                  {cur.objectives.slice(0, 4).map((o, i) => <li key={i} className="truncate">· {o}</li>)}
                  {cur.objectives.length > 4 && <li className="text-xs text-ink-faint">and {cur.objectives.length - 4} more</li>}
                </ul>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-faint">
              No period planned. <Link to={lineHref(line, client)} className="font-medium text-pink hover:text-pink-dark">Plan one</Link>
            </p>
          )}
        </div>

        {/* How it's going */}
        <div className="min-w-0">
          <Label>How it’s going</Label>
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

      {/* The money and the way in */}
      <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-sage-line px-6 py-3 text-sm">
        {line.retainer > 0 ? (
          <span className="text-ink">
            <b className="font-semibold">{formatCurrency(line.retainer)}</b> a month · {hoursText(line.hours)}
            {line.retainerFromPeriod && <span className="text-ink-faint"> (this period’s retainer)</span>}
            {line.retainerSharedWith.length > 0 && <span className="text-ink-faint"> · retainer shared with {line.retainerSharedWith.map(lineLabel).join(', ')}</span>}
          </span>
        ) : (
          <span className="text-ink-faint">No retainer recorded</span>
        )}
        {cur?.mediaSpend > 0 && <span className="text-ink-soft">{formatCurrency(cur.mediaSpend)} a month media</span>}
        <span className="ml-auto flex flex-wrap items-center gap-4">
          {can('processes') ? (
            <ProcessButton service={line.id} client={client} className="inline-flex items-center gap-1 text-ink-soft hover:text-ink" />
          ) : line.doc && (
            <a href={line.doc} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink-soft hover:text-ink">
              Process <ExternalLink size={12} />
            </a>
          )}
          <Link to={lineHref(line, client)} className="inline-flex items-center gap-1 font-medium text-pink hover:text-pink-dark">
            {line.id === SEO_LINE ? 'SEO plan' : `${line.label} plan`} <ArrowRight size={14} />
          </Link>
        </span>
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

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingSpinner } from '../../components'
import { useRetainerGlance } from '../../hooks/useRetainerGlance'
import { serviceLabel, dollars } from '../../lib/retainerGlance'
import { clientPath } from '../../lib/clientRoutes'

// Retainers at a glance (admins only, /admin/retainers): the monthly total,
// the service mix, the last four quarter points, each service, who moved
// since last quarter, and every client by retainer. Read only, dollars only.

const COLOURS = { seo: '#E8806A', google_ads: '#1A1A1A', social_media: '#F6ADC6', email: '#B5B5B5' }
const colour = k => COLOURS[k] || '#9CA3AF'
// On the ink panel the ink service shows white
const onInk = k => (k === 'google_ads' ? '#FFFFFF' : colour(k))
const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${dollars(Math.abs(n))}`

function Spark({ values }) {
  const max = Math.max(...values), min = Math.min(...values), r = max - min || 1
  const pts = values.map((v, i) => [4 + i * 21.3, 20 - ((v - min) / r) * 16])
  const last = values[3] - values[2]
  const stroke = last > 0 ? '#1A1A1A' : last < 0 ? '#E8806A' : '#9CA3AF'
  return (
    <svg viewBox="0 0 72 24" className="h-6 w-[72px] shrink-0" aria-hidden="true">
      <polyline points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[3][0]} cy={pts[3][1]} r="2.6" fill={stroke} />
    </svg>
  )
}

export default function RetainersGlance() {
  const { glance, loading, error } = useRetainerGlance()
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState(null)

  const rows = useMemo(() => {
    if (!glance) return []
    const val = c => (filter === 'all' ? c.now : c.byService[filter]?.[3] || 0)
    return glance.clients.filter(c => val(c) > 0).map(c => ({ ...c, val: val(c) })).sort((a, b) => b.val - a.val)
  }, [glance, filter])

  if (loading) return <div className="flex items-center justify-center py-20"><LoadingSpinner /></div>
  if (error || !glance) return <p className="py-10 text-ink-soft">Couldn't load the retainers. Try a refresh.</p>

  const { labels, totals, services, byService, clients } = glance
  const T = totals[3], dT = T - totals[2], since = labels[2]
  const qMax = Math.max(...totals) || 1
  const up = clients.filter(c => c.change > 0).sort((a, b) => b.change - a.change)
  const down = clients.filter(c => c.change < 0).sort((a, b) => a.change - b.change)
  const moveMax = Math.max(1, ...clients.map(c => Math.abs(c.change)))
  const rowMax = rows[0]?.val || 1

  const Move = ({ c, side }) => c ? (
    <div className={`flex min-h-[44px] items-center gap-3 ${side === 'down' ? 'flex-row-reverse text-right' : ''}`}>
      <i className={`block h-4 shrink-0 rounded-full ${side === 'down' ? 'bg-coral' : 'bg-ink'}`} style={{ width: `${(Math.abs(c.change) / moveMax) * 55}%` }} />
      <Link to={clientPath('clients', c.client)} className="min-w-0 flex-1 hover:text-coral">
        <span className="block truncate font-medium">{c.name}</span>
        <span className="text-sm text-ink-soft">{signed(c.change)} a month</span>
      </Link>
    </div>
  ) : <div />

  return (
    <div className="w-full max-w-[78rem] pb-16">
      <h1 className="text-4xl font-extralight tracking-tight text-ink">Retainers at a glance</h1>
      <p className="mt-1.5 text-ink-soft">{clients.length} active clients, a month, as of {labels[3]}. Only admins see this page.</p>

      {/* Ink panel: the total, the mix and the last four quarter points */}
      <section className="mt-8 grid gap-9 rounded-[2rem] bg-ink p-7 text-white sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:items-end">
        <div className="min-w-0">
          <div className="text-6xl font-extralight tracking-tight sm:text-7xl lg:text-8xl">{dollars(T)}</div>
          <p className="mt-3 text-gray-300">
            a month, {dT === 0 ? 'the same as' : <><span className="font-medium text-coral-light">{dT > 0 ? 'up' : 'down'} {dollars(Math.abs(dT))}</span> since</>} {since}
            {totals[0] !== T && <> and {dollars(Math.abs(T - totals[0]))} {T > totals[0] ? 'up' : 'down'} on {labels[0]}</>}
          </p>
          {T > 0 && (
            <>
              <div className="mt-6 flex h-5 gap-[3px] overflow-hidden rounded-full">
                {services.map(k => byService[k][3] > 0 && <span key={k} title={serviceLabel(k)} style={{ width: `${(byService[k][3] / T) * 100}%`, background: onInk(k) }} />)}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-gray-400">
                {services.map(k => byService[k][3] > 0 && (
                  <span key={k}><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: onInk(k) }} />{serviceLabel(k)} <b className="font-medium text-white">{Math.round((byService[k][3] / T) * 100)}%</b></span>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="grid h-52 grid-cols-4 items-end gap-3.5">
          {totals.map((v, i) => (
            <div key={i} className={`flex h-full flex-col justify-end text-center text-sm ${i === 3 ? 'text-white' : 'text-gray-400'}`}>
              <span className="text-white">${(v / 1000).toFixed(1)}k</span>
              <div className={`my-1.5 rounded-t-xl rounded-b ${i === 3 ? 'bg-coral' : 'bg-white/20'}`} style={{ height: `${(v / qMax) * 75}%` }} />
              {labels[i]}
            </div>
          ))}
        </div>
      </section>

      {/* Each service */}
      <section className="mt-12">
        <h2 className="mb-4 text-3xl font-extralight tracking-tight text-ink">By service</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {services.map((k, j) => {
            const v = byService[k], m = Math.max(...v) || 1, d = v[3] - v[2]
            const n = clients.filter(c => c.byService[k]?.[3] > 0).length
            return (
              <div key={k} className="rounded-[1.75rem] bg-sage p-6">
                <div className="flex items-baseline gap-2.5 font-medium text-ink"><span className="text-3xl font-extralight text-pink-numeral">{String(j + 1).padStart(2, '0')}</span>{serviceLabel(k)}</div>
                <div className="mt-1.5 text-4xl font-extralight tracking-tight text-ink">{dollars(v[3])}</div>
                <div className="text-sm text-ink-soft">{d ? `${d > 0 ? 'Up' : 'Down'} ${dollars(Math.abs(d))} since ${since}` : `Same as ${since}`} · {n} {n === 1 ? 'client' : 'clients'}</div>
                <div className="mt-4 flex h-12 items-end gap-1.5">
                  {v.map((x, i) => <span key={i} title={`${labels[i]}: ${dollars(x)}`} className={`flex-1 rounded-t-md rounded-b-sm ${i === 3 ? 'bg-coral' : 'bg-sage-deep'}`} style={{ height: `${Math.max(4, (x / m) * 100)}%` }} />)}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Who moved since the last point */}
      <section className="mt-12">
        <h2 className="mb-4 text-3xl font-extralight tracking-tight text-ink">Moved since {since}</h2>
        {up.length || down.length ? (
          <>
            <div className="mb-2 grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)] gap-3 text-sm font-medium sm:grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)]"><span className="text-right">Down</span><span /><span>Up</span></div>
            {Array.from({ length: Math.max(up.length, down.length) }, (_, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)]">
                <Move c={down[i]} side="down" />
                <span className="h-full justify-self-center border-l-2 border-ink" />
                <Move c={up[i]} side="up" />
              </div>
            ))}
          </>
        ) : <p className="text-ink-soft">No retainer has moved since {since}.</p>}
      </section>

      {/* Every client, biggest first */}
      <section className="mt-12">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-3xl font-extralight tracking-tight text-ink">Clients by retainer</h2>
          <div className="flex flex-wrap gap-1.5">
            {['all', ...services].map(k => (
              <button key={k} type="button" onClick={() => { setFilter(k); setOpen(null) }}
                className={`min-h-[40px] rounded-full border px-4 text-sm transition-colors ${filter === k ? 'border-ink bg-ink text-white' : 'border-sage-line bg-white text-ink hover:border-ink'}`}>
                {k === 'all' ? 'All' : serviceLabel(k)}
              </button>
            ))}
          </div>
        </div>
        {rows.map(c => {
          const isOpen = open === c.id
          const keys = services.filter(k => (filter === 'all' || filter === k) && c.byService[k]?.[3] > 0)
          return (
            <div key={c.id} className="border-t border-sage-line">
              <button type="button" onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen}
                className={`grid w-full grid-cols-[minmax(0,1fr)_90px] items-center gap-x-4 gap-y-2 px-2 py-3 text-left transition-colors hover:bg-cream sm:grid-cols-[minmax(120px,210px)_minmax(0,1fr)_96px_72px] ${isOpen ? 'bg-cream' : ''}`}>
                <span className="truncate font-medium text-ink">{c.name}</span>
                <span className="order-3 col-span-2 flex h-4 gap-[3px] sm:order-none sm:col-span-1" style={{ width: `${(c.val / rowMax) * 100}%` }}>
                  {keys.map(k => <span key={k} className="rounded-full" style={{ flex: c.byService[k][3], background: colour(k) }} />)}
                </span>
                <span className="text-right text-xl font-extralight text-ink">{dollars(c.val)}</span>
                <span className="hidden sm:block"><Spark values={filter === 'all' ? c.totals : c.byService[filter]} /></span>
              </button>
              {isOpen && (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5 px-2 pb-4 text-sm text-ink-soft">
                  {services.filter(k => c.byService[k]?.[3] > 0).map(k => {
                    const v = c.byService[k], d = v[3] - v[2]
                    return (
                      <div key={k} className="rounded-2xl bg-sage px-4 py-3">
                        {serviceLabel(k)}
                        <b className="block text-2xl font-extralight text-ink">{dollars(v[3])}</b>
                        {d ? `${d > 0 ? 'up' : 'down'} ${dollars(Math.abs(d))} since ${since}` : 'steady'}
                      </div>
                    )
                  })}
                  <div className="rounded-2xl bg-sage px-4 py-3">
                    Since {labels[0]}
                    <b className="block text-2xl font-extralight text-ink">{signed(c.sinceStart)}</b>
                    <Link to={clientPath('clients', c.client)} className="font-medium text-coral hover:text-coral-dark">Open Overview</Link>
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {!rows.length && <p className="py-6 text-ink-soft">No active client has a retainer for this yet.</p>}
      </section>

    </div>
  )
}

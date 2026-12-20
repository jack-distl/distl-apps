import { VERDICTS } from '../../lib/clientSnapshot'

// The client snapshot as the client sees it: one page in the proposals'
// look (Poppins, ExtraLight numbers, tint panels, an ink panel for the
// money, pink numerals, coral dashes). Draws a snapshot from
// lib/clientSnapshot.js and nothing else, so the link and the team's
// preview are the same page.

const INK = '#1B1B1B'
const money = n => '$' + Number(n || 0).toLocaleString('en-AU')
const SWATCHES = ['#FF7D7F', '#F6ADC6', '#D9D9D9', '#979797', '#FFD0E6', '#464646']
const PILL = { ahead: 'bg-[#FFD0E6]', expected: 'bg-white', short: 'bg-[#E2E3E4]' }

function Dashes({ items, className = '' }) {
  return (
    <ul className={`grid gap-2 ${className}`}>
      {items.map((t, i) => (
        <li key={i} className="flex gap-3.5 leading-snug">
          <span className="mt-[0.7em] w-4 flex-none border-t-2 border-[#FF7D7F]" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

function Trend({ trend }) {
  const max = Math.max(...trend.points.map(p => p.value), 1)
  return (
    <div>
      <p className="mb-1 text-sm font-medium">{trend.label}</p>
      {trend.value && (
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-[44px] font-extralight leading-none tracking-tight">{trend.value}</span>
          {trend.sub && <span className="text-sm text-[#464646]">{trend.sub}</span>}
        </p>
      )}
      {trend.points.length >= 3 && <div className="mt-3 flex h-28 items-end gap-2">
        {trend.points.map((p, i) => (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            {!trend.value && <span className="text-xs text-[#464646]">{p.value.toLocaleString('en-AU')}</span>}
            <i className={`block w-full rounded-t-lg rounded-b-sm ${i === trend.points.length - 1 ? 'bg-[#FF7D7F]' : 'bg-[#E2E3E4]'}`} style={{ height: `${Math.max((p.value / max) * 100, 3)}%` }} />
            <span className="whitespace-nowrap text-[11px] text-[#464646]">{p.label}</span>
          </div>
        ))}
      </div>}
    </div>
  )
}

function Metric({ m }) {
  return (
    <div>
      <p className="mb-1 text-sm font-medium">{m.label}</p>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[40px] font-extralight leading-none tracking-tight">{m.value}</span>
        {m.aim && <span className="text-sm text-[#464646]">{m.aim}</span>}
        {m.verdict && <span className={`ml-auto rounded-full px-3 py-0.5 text-xs font-medium ${PILL[m.verdict]}`}>{VERDICTS[m.verdict].label}</span>}
      </div>
      {m.tick != null && (
        <div className="relative mt-2.5 h-2.5 rounded-md bg-[#E2E3E4]">
          <div className="absolute inset-y-0 left-0 rounded-md bg-[#FF7D7F]" style={{ width: `${m.fill}%` }} />
          <div className="absolute -inset-y-1.5 w-0.5 bg-[#1B1B1B]" style={{ left: `${m.tick}%` }} title="What we expected" />
        </div>
      )}
    </div>
  )
}

function Figure({ f }) {
  return (
    <div>
      <p className="mb-1 text-sm font-medium">{f.label}</p>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-[40px] font-extralight leading-none tracking-tight">{f.value}</span>
        {f.sub && <span className="text-sm text-[#464646]">{f.sub}</span>}
      </p>
    </div>
  )
}

function Service({ s, n }) {
  const r = s.results
  return (
    <article className="grid gap-8 rounded-[2.5rem] bg-[#F5F5F5] p-6 sm:p-10 md:grid-cols-2 xl:grid-cols-[0.8fr_1.1fr_1.3fr]">
      <div className="md:col-span-2 xl:col-span-1">
        <p className="text-[40px] font-light leading-none text-[#F6ADC6]">{String(n).padStart(2, '0')}</p>
        <h3 className="mt-3 text-2xl font-medium">{s.label}</h3>
        {s.retainer > 0 && <p className="mt-1 text-[34px] font-extralight tracking-tight">{money(s.retainer)}<span className="text-sm font-normal tracking-normal text-[#464646]"> a month</span></p>}
        {s.retainerNote && <p className="mt-1 text-sm text-[#464646]">{s.retainerNote}</p>}
      </div>
      <div>
        <h4 className="font-medium">{s.label} plan</h4>
        {s.plan ? (
          <>
            <p className="mb-3 text-sm text-[#464646]">{s.plan.label}{s.plan.when === 'next' ? ', starting soon' : ''}</p>
            {s.plan.goal && <p className="mb-4 text-lg font-light leading-snug">{s.plan.goal}</p>}
            {s.plan.tasks.length > 0 && <Dashes items={s.plan.tasks} />}
          </>
        ) : <p className="text-sm text-[#464646]">The next plan is being written.</p>}
      </div>
      <div>
        <h4 className="font-medium">{s.label} results</h4>
        {r ? (
          <>
            <p className="mb-3 text-sm text-[#464646]">{r.label}</p>
            <div className="grid gap-6">
              {r.trend && <Trend trend={r.trend} />}
              {r.figures.map((f, i) => <Figure key={i} f={f} />)}
              {r.metrics.map((m, i) => <Metric key={i} m={m} />)}
            </div>
          </>
        ) : <p className="text-sm text-[#464646]">First results at the end of {s.plan?.label || 'the first period'}.</p>}
      </div>
    </article>
  )
}

export default function SnapshotView({ data }) {
  if (!data) return null
  const total = data.retainers.reduce((n, r) => n + r.amount, 0) || 1
  return (
    <div className="min-h-screen bg-white font-sans text-[#1B1B1B] antialiased">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8 lg:px-12">
        <header className="flex flex-wrap items-center justify-between gap-4 py-7">
          <p className="text-[26px] font-semibold tracking-tight">distl<span className="text-[#FF7D7F]">.</span></p>
          <p className="text-[#464646]">{data.name} · {data.asAt}</p>
        </header>

        <section className="grid gap-6 pb-8 pt-2 lg:grid-cols-[1.25fr_1fr]">
          <h1 className="self-center text-[clamp(34px,5vw,56px)] font-extralight leading-[1.06] tracking-tight">
            <span className="mb-4 block text-lg font-medium tracking-normal text-[#464646]">{data.goal ? 'The goal' : data.name}</span>
            {data.goal || `Where ${data.name} is heading`}
          </h1>
          {data.monthly > 0 && (
            <div className="flex flex-col gap-4 rounded-[2.5rem] p-9 text-white" style={{ background: INK }}>
              <p className="font-medium text-[#F6ADC6]">Your monthly investment</p>
              <p className="text-[clamp(48px,6vw,72px)] font-extralight leading-none tracking-tight">{money(data.monthly)}<span className="ml-2 text-lg font-light tracking-normal text-[#D9D9D9]">a month + GST</span></p>
              <div className="flex h-3.5 gap-[3px] overflow-hidden rounded-lg">
                {data.retainers.map((r, i) => <i key={r.label} style={{ flex: r.amount / total, background: SWATCHES[i % SWATCHES.length] }} />)}
              </div>
              <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-sm text-[#D9D9D9]">
                {data.retainers.map((r, i) => (
                  <div key={r.label}>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SWATCHES[i % SWATCHES.length] }} />{r.label}
                    <b className="block font-medium text-white">{money(r.amount)}</b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {data.journey.length > 0 && (
          <>
            <h2 className="mb-5 mt-12 text-[clamp(30px,4vw,44px)] font-extralight leading-tight tracking-tight">The journey so far</h2>
            <ol className="grid gap-0 sm:grid-flow-col sm:auto-cols-fr">
              {data.journey.map((j, i) => (
                <li key={i} className="relative border-l-2 border-[#D9D9D9] pb-5 pl-6 sm:border-l-0 sm:border-t-2 sm:pb-0 sm:pl-0 sm:pr-4 sm:pt-7">
                  <span className={`absolute -left-2 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#FF7D7F] sm:-top-2 sm:left-0 ${j.now ? 'bg-[#FF7D7F]' : 'bg-white'}`} />
                  <b className="block font-medium">{j.when}</b>
                  <p className="text-sm leading-snug text-[#464646]">{j.text}</p>
                </li>
              ))}
            </ol>
          </>
        )}

        <h2 className="mb-5 mt-12 text-[clamp(30px,4vw,44px)] font-extralight leading-tight tracking-tight">What we’re working on, and how it’s going</h2>
        <div className="grid gap-5">
          {data.services.map((s, i) => <Service key={s.id} s={s} n={i + 1} />)}
        </div>

        {data.next.length > 0 && (
          <section className="mt-12 grid gap-8 rounded-[2.5rem] p-7 text-white sm:p-12 md:grid-cols-2" style={{ background: INK }}>
            <h2 className="text-[clamp(30px,4vw,44px)] font-extralight leading-tight tracking-tight text-white">Coming up next</h2>
            <Dashes items={data.next} className="gap-4 text-lg" />
          </section>
        )}

        <footer className="flex flex-wrap justify-between gap-3 pb-12 pt-9 text-sm text-[#464646]">
          <span>As at {data.asAt}</span>
          <span>hello@distl.com.au · 08 9381 4441</span>
        </footer>
      </div>
    </div>
  )
}

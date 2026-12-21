import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ImagePlus, Plus, X } from 'lucide-react'
import { shrinkImage } from '../../lib/shrinkImage'
import { DEFAULT_URGENCY, URGENCY, dashboard } from '../../lib/clientHub'
import { hoursLabel, topUpMailto } from '../../lib/wfmHours'

// The client hub as the client sees it: Dashboard and Requests, in the
// app's own look (logo, tabs, coral and cream). `embedded` draws it inside
// the app, on the Support tab in Client view, without its own header. Draws what api/hub.js returns
// and nothing else, so /hub and the team's preview are the same screen.
// Anything empty is hidden. With no onCreate (the team's preview) the new
// request form shows but can't send.

const TONE = {
  done: 'bg-emerald-50 text-emerald-800',
  progress: 'bg-pink-soft text-ink',
  waiting: 'bg-pink text-white',
  booked: 'bg-sage text-ink',
}
const day = iso => (iso ? new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) : '')

function Pill({ status }) {
  return <span className={`whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-medium ${TONE[status.tone]}`}>{status.label}</span>
}

function RequestRow({ r, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(r)} className="flex w-full items-center justify-between gap-4 border-t border-sage-line py-3 text-left hover:text-pink">
        <span className="min-w-0">
          <span className="block truncate font-medium">{r.name}</span>
          <span className="text-xs text-ink-soft">{day(r.createdAt)}</span>
        </span>
        <Pill status={r.status} />
      </button>
    </li>
  )
}

function RequestDetail({ r, onBack }) {
  return (
    <section className="rounded-[2rem] bg-white p-6 sm:p-8">
      <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-pink"><ArrowLeft size={14} /> All requests</button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-3xl font-extralight tracking-tight">{r.name}</h2>
        <Pill status={r.status} />
      </div>
      {r.createdAt && <p className="mt-1 text-sm text-ink-soft">Asked {day(r.createdAt)}</p>}
      {r.updates.length > 0 && (
        <ul className="mt-6 grid gap-3">
          {r.updates.map((u, i) => (
            <li key={i} className={`rounded-[1.5rem] p-4 ${u.from === 'You' ? 'bg-sage' : 'bg-pink-50'}`}>
              <p className="mb-1 text-xs font-medium text-ink-soft">{u.from}{u.at ? `, ${day(u.at)}` : ''}</p>
              <p className="whitespace-pre-line leading-relaxed">{u.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Hours left in their block (WorkflowMax, synced daily) and a Top up email to help@. */
function HoursPanel({ hours, clientName, fromName }) {
  const usedUp = hours.leftHours <= 0
  return (
    <section className="rounded-[2rem] bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft">{usedUp ? 'Your block of hours' : 'Hours left in your block'}</p>
          <p className="mt-2 text-6xl font-extralight leading-none tracking-tight">{usedUp ? 'All used' : hours.leftHours}</p>
        </div>
        <a href={topUpMailto(clientName, hours, fromName)} className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-white hover:bg-black"><Plus size={16} /> Top up</a>
      </div>
      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-sage" aria-hidden="true">
        <div className={`h-full rounded-full ${usedUp ? 'bg-pink' : 'bg-ink'}`} style={{ width: `${Math.round(hours.usedShare * 100)}%` }} />
      </div>
      <p className="mt-2 text-sm text-ink-soft">
        {hoursLabel(hours.usedHours)} used of {hoursLabel(hours.blockHours)}
        {hours.overHours > 0 ? `, ${hoursLabel(hours.overHours)} over` : ''}
        {hours.asOf ? `. As of ${day(hours.asOf)}` : ''}
      </p>
    </section>
  )
}

const MAX_SHOTS = 5
// Kept under Vercel's 4.5 MB request limit once base64 adds its third
const MAX_TOTAL = 3 * 1024 * 1024

const toBase64 = file => new Promise((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result).split(',')[1] || '')
  r.onerror = reject
  r.readAsDataURL(file)
})

function Screenshots({ shots, setShots, setError }) {
  const input = useRef(null)
  const add = async files => {
    // Chrome gives HEIC (Mac and iPhone screenshots) no type, so go by the name too
    const typed = [...files].map(f => (f.type ? f : /\.hei[cf]$/i.test(f.name) ? new File([f], f.name, { type: `image/${f.name.split('.').pop().toLowerCase()}` }) : f))
    const images = typed.filter(f => f.type?.startsWith('image/'))
    setError(images.length < typed.length ? 'Only images can go in, like screenshots or photos' : '')
    if (!images.length) return
    const room = MAX_SHOTS - shots.length
    if (images.length > room) setError(`Up to ${MAX_SHOTS} screenshots`)
    const small = await Promise.all(images.slice(0, Math.max(0, room)).map(f => shrinkImage(f).catch(() => f)))
    let total = shots.reduce((n, s) => n + s.file.size, 0)
    const keep = []
    for (const file of small) {
      if (total + file.size > MAX_TOTAL) { setError('That’s too much to send in one go. Try fewer screenshots.'); break }
      total += file.size
      keep.push({ id: `${Date.now()}-${Math.random()}`, file, url: URL.createObjectURL(file) })
    }
    setShots(list => [...list, ...keep])
  }
  // Paste a screenshot straight into the form
  useEffect(() => {
    const onPaste = e => { const files = e.clipboardData?.files; if (files?.length) add(files) }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })
  const remove = id => setShots(list => list.filter(s => { if (s.id === id) URL.revokeObjectURL(s.url); return s.id !== id }))
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">Screenshots</span>
      <div
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); add(e.dataTransfer.files) }}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-sage-line p-3"
      >
        {shots.map(s => (
          <div key={s.id} className="relative">
            <img src={s.url} alt={s.file.name} onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'flex' }} className="h-20 w-28 rounded-xl object-cover" />
            <span style={{ display: 'none' }} className="h-20 w-28 items-center justify-center break-all rounded-xl bg-sage p-2 text-center text-xs">{s.file.name}</span>
            <button type="button" onClick={() => remove(s.id)} aria-label={`Remove ${s.file.name}`} className="absolute -right-2 -top-2 rounded-full bg-ink p-1 text-white"><X size={12} /></button>
          </div>
        ))}
        {shots.length < MAX_SHOTS && (
          <button type="button" onClick={() => input.current?.click()} className="flex items-center gap-2 rounded-full px-3 py-2 text-sm text-ink-soft hover:text-ink">
            <ImagePlus size={16} /> {shots.length ? 'Add another' : 'Add, drop or paste screenshots'}
          </button>
        )}
        <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={e => { add(e.target.files); e.target.value = '' }} />
      </div>
    </div>
  )
}

function NewRequest({ site, onCreate, onDone, onCancel }) {
  const [form, setForm] = useState({ title: '', details: '', page: '', urgency: DEFAULT_URGENCY })
  const [shots, setShots] = useState([])
  const [state, setState] = useState({ sending: false, error: '' })
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const submit = async e => {
    e.preventDefault()
    if (!onCreate) return
    setState({ sending: true, error: '' })
    try {
      const screenshots = await Promise.all(shots.map(async s => ({ name: s.file.name, type: s.file.type, data: await toBase64(s.file) })))
      const answer = await onCreate({ ...form, screenshots })
      onDone(answer)
    } catch (err) {
      setState({ sending: false, error: err.message || 'That didn’t send. Try again.' })
    }
  }
  const field = 'w-full rounded-2xl border border-sage-line bg-white px-4 py-3 text-base focus:border-pink focus:outline-none'
  return (
    <form onSubmit={submit} className="rounded-[2rem] bg-white p-6 sm:p-8">
      <h2 className="text-3xl font-extralight tracking-tight">What do you need?</h2>
      <div className="mt-5 grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium">In a few words
          <input id="hub-title" required maxLength={120} value={form.title} onChange={set('title')} placeholder="New photos on the team page" className={field} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">The detail
          <textarea id="hub-details" rows={5} value={form.details} onChange={set('details')} className={field} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">Which page, if it's on the website
          {site ? (
            <div className="flex items-center rounded-2xl border border-sage-line bg-white focus-within:border-pink">
              <span className="shrink-0 pl-4 text-base font-normal text-ink-soft">{site}/</span>
              <input id="hub-page" value={form.page} onChange={set('page')} placeholder="about" className="w-full min-w-0 rounded-r-2xl bg-transparent py-3 pr-4 text-base focus:outline-none" />
            </div>
          ) : (
            <input id="hub-page" value={form.page} onChange={set('page')} placeholder="yourwebsite.com.au/about" className={field} />
          )}
        </label>
        <Screenshots shots={shots} setShots={setShots} setError={error => setState(s => ({ ...s, error }))} />
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">Priority</legend>
          <div className="flex flex-wrap gap-2">
            {URGENCY.map(u => (
              <label key={u.id} className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${form.urgency === u.id ? 'border-ink bg-ink text-white' : 'border-sage-line'}`}>
                <input type="radio" name="hub-urgency" value={u.id} checked={form.urgency === u.id} onChange={set('urgency')} className="sr-only" />
                {u.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {state.error && <p className="mt-4 text-sm text-red-600">{state.error}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!onCreate || state.sending} className="rounded-full bg-pink px-6 py-3 text-sm font-medium text-white hover:bg-pink-dark disabled:opacity-60">
          {state.sending ? 'Sending…' : 'Send it to Distl'}
        </button>
        <button type="button" onClick={onCancel} className="text-sm text-ink-soft hover:text-ink">Cancel</button>
        {!onCreate && <span className="text-sm text-ink-soft">Preview only: the client sends from here.</span>}
      </div>
    </form>
  )
}

/** The client's requests for the team's Support tab: the same list and detail the client sees. */
export function TeamRequests({ requests = [], boardUrl }) {
  const [open, setOpen] = useState(null)
  const shown = open && requests.find(r => r.id === open.id)
  if (shown) return <RequestDetail r={shown} onBack={() => setOpen(null)} />
  return (
    <section className="rounded-[2rem] bg-white p-6 sm:p-8">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-extralight tracking-tight">Requests</h2>
        {boardUrl && <a href={boardUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-pink">Open on Monday</a>}
      </div>
      {requests.length > 0
        ? <ul>{requests.map(r => <RequestRow key={r.id} r={r} onOpen={setOpen} />)}</ul>
        : <p className="text-ink-soft">No requests yet.</p>}
    </section>
  )
}

export default function HubView({ data, onCreate, onSignOut, onRefresh, embedded = false }) {
  const [tab, setTab] = useState('dashboard')
  const [open, setOpen] = useState(null)
  const [asking, setAsking] = useState(false)
  const [sent, setSent] = useState(false)
  const requests = data.requests || []
  const summary = dashboard(requests)
  const firstName = (data.login?.name || '').split(' ')[0]

  const show = t => { setTab(t); setOpen(null); setAsking(false) }
  const ask = () => { setTab('requests'); setOpen(null); setAsking(true); setSent(false) }
  const done = answer => { setAsking(false); setSent({ missed: (answer?.sent || 0) - (answer?.attached || 0) }); onRefresh?.() }

  const tabs = [{ id: 'dashboard', label: 'Dashboard' }, ...(data.connected ? [{ id: 'requests', label: 'Requests' }] : [])]

  const nav = (
    <nav className="flex flex-wrap items-end gap-x-6 gap-y-2">
      {tabs.map(t => (
        <button key={t.id} type="button" onClick={() => show(t.id)} aria-current={tab === t.id ? 'page' : undefined}
          className={`-mb-px border-b-2 pb-2.5 text-sm transition-colors ${tab === t.id ? 'border-pink font-medium text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`}>{t.label}</button>
      ))}
    </nav>
  )

  return (
    <div className={embedded ? 'text-ink' : 'min-h-screen bg-cream text-ink'}>
      {embedded ? (
        <div className="border-b border-sage-line">{nav}</div>
      ) : (
        <header className="border-b border-sage-line bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-end gap-x-8 gap-y-3 px-5 pt-4">
            <img src="/logos/distl-type-coral.svg" alt="Distl" className="mb-3 h-6 w-auto" />
            {nav}
            <span className="mb-3 ml-auto flex items-center gap-4 text-sm text-ink-soft">
              {data.client?.name}
              {onSignOut && <button type="button" onClick={onSignOut} className="hover:text-pink">Sign out</button>}
            </span>
          </div>
        </header>
      )}

      <main className={embedded ? 'grid gap-5 py-6' : 'mx-auto grid max-w-5xl gap-5 px-5 py-8'}>
        {tab === 'dashboard' && (
          <>
            <section className="flex flex-wrap items-end justify-between gap-4">
              <h1 className="text-4xl font-extralight tracking-tight sm:text-5xl">{firstName ? `Hi ${firstName}` : `Hi ${data.client?.name || ''}`}</h1>
              {data.connected && (
                <button type="button" onClick={ask} className="inline-flex items-center gap-2 rounded-full bg-pink px-6 py-3 text-sm font-medium text-white hover:bg-pink-dark"><Plus size={16} /> I need help</button>
              )}
            </section>
            {data.hours && <HoursPanel hours={data.hours} clientName={data.client?.name} fromName={data.login?.name} />}
            {data.connected ? (
              <div className="grid items-start gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                <section className="rounded-[2rem] bg-ink p-6 text-white sm:p-8">
                  <p className="text-sm opacity-75">Open requests</p>
                  <p className="mt-2 text-7xl font-extralight leading-none tracking-tight">{summary.open}</p>
                  {summary.waiting > 0 && <p className="mt-4 text-sm"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-pink" />{summary.waiting} waiting on you</p>}
                </section>
                {summary.recent.length > 0 && (
                  <section className="rounded-[2rem] bg-white p-6 sm:p-8">
                    <h2 className="mb-2 text-2xl font-extralight tracking-tight">Your latest requests</h2>
                    <ul>{summary.recent.map(r => <RequestRow key={r.id} r={r} onOpen={x => { setTab('requests'); setOpen(x) }} />)}</ul>
                    <button type="button" onClick={() => show('requests')} className="mt-3 text-sm font-medium text-pink">All requests</button>
                  </section>
                )}
              </div>
            ) : !data.hours && (
              <section className="rounded-[2rem] bg-white p-6 sm:p-8">
                <p className="max-w-xl leading-relaxed">We're still setting up your hub. For now, email your account manager and we'll take it from there.</p>
              </section>
            )}
          </>
        )}

        {tab === 'requests' && (
          asking ? <NewRequest site={data?.client?.site} onCreate={onCreate} onDone={done} onCancel={() => setAsking(false)} />
            : open ? <RequestDetail r={open} onBack={() => setOpen(null)} />
              : (
                <section className="rounded-[2rem] bg-white p-6 sm:p-8">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-3xl font-extralight tracking-tight">Requests</h1>
                    <button type="button" onClick={ask} className="inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-medium text-white hover:bg-pink-dark"><Plus size={16} /> New request</button>
                  </div>
                  {sent && <p className="mb-2 rounded-2xl bg-pink-50 px-4 py-3 text-sm">Got it, thanks. It's with the team and will show here in a moment.{sent.missed > 0 ? ` ${sent.missed === 1 ? 'A screenshot' : `${sent.missed} screenshots`} didn't make it though, so email ${sent.missed === 1 ? 'it' : 'them'} to your account manager.` : ''}</p>}
                  {requests.length > 0
                    ? <ul>{requests.map(r => <RequestRow key={r.id} r={r} onOpen={setOpen} />)}</ul>
                    : <p className="text-ink-soft">Nothing yet. Anything you need, send it through here.</p>}
                </section>
              )
        )}
      </main>
    </div>
  )
}

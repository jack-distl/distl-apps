import { useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { URGENCY, dashboard } from '../../lib/clientHub'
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

function NewRequest({ onCreate, onDone, onCancel }) {
  const [form, setForm] = useState({ title: '', details: '', page: '', urgency: 'whenever' })
  const [state, setState] = useState({ sending: false, error: '' })
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const submit = async e => {
    e.preventDefault()
    if (!onCreate) return
    setState({ sending: true, error: '' })
    try {
      await onCreate(form)
      onDone()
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
          <input id="hub-page" value={form.page} onChange={set('page')} placeholder="yourwebsite.com.au/about" className={field} />
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">How soon</legend>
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
  const done = () => { setAsking(false); setSent(true); onRefresh?.() }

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
          asking ? <NewRequest onCreate={onCreate} onDone={done} onCancel={() => setAsking(false)} />
            : open ? <RequestDetail r={open} onBack={() => setOpen(null)} />
              : (
                <section className="rounded-[2rem] bg-white p-6 sm:p-8">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-3xl font-extralight tracking-tight">Requests</h1>
                    <button type="button" onClick={ask} className="inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-medium text-white hover:bg-pink-dark"><Plus size={16} /> New request</button>
                  </div>
                  {sent && <p className="mb-2 rounded-2xl bg-pink-50 px-4 py-3 text-sm">Got it, thanks. It's with the team and will show here in a moment.</p>}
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

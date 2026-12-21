import { useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { URGENCY, dashboard } from '../../lib/clientHub'
import { hoursLabel, topUpMailto } from '../../lib/wfmHours'

// The client hub as the client sees it: Dashboard and Requests, in the
// proposals' look like the client snapshot. Draws what api/hub.js returns
// and nothing else, so /hub and the team's preview are the same screen.
// Anything empty is hidden. With no onCreate (the team's preview) the new
// request form shows but can't send.

const TONE = {
  done: 'bg-[#E3F1E6] text-[#1D4A2B]',
  progress: 'bg-[#FFD0E6] text-[#1B1B1B]',
  waiting: 'bg-[#FF7D7F] text-white',
  booked: 'bg-[#E2E3E4] text-[#1B1B1B]',
}
const day = iso => (iso ? new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) : '')

function Pill({ status }) {
  return <span className={`whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-medium ${TONE[status.tone]}`}>{status.label}</span>
}

function RequestRow({ r, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(r)} className="flex w-full items-center justify-between gap-4 border-t border-[#E2E3E4] py-3 text-left hover:text-[#FF7D7F]">
        <span className="min-w-0">
          <span className="block truncate font-medium">{r.name}</span>
          <span className="text-xs text-[#464646]">{day(r.createdAt)}</span>
        </span>
        <Pill status={r.status} />
      </button>
    </li>
  )
}

function RequestDetail({ r, onBack }) {
  return (
    <section className="rounded-[2rem] bg-white p-6 sm:p-8">
      <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-sm text-[#464646] hover:text-[#FF7D7F]"><ArrowLeft size={14} /> All requests</button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-3xl font-extralight tracking-tight">{r.name}</h2>
        <Pill status={r.status} />
      </div>
      {r.createdAt && <p className="mt-1 text-sm text-[#464646]">Asked {day(r.createdAt)}</p>}
      {r.updates.length > 0 && (
        <ul className="mt-6 grid gap-3">
          {r.updates.map((u, i) => (
            <li key={i} className={`rounded-[1.5rem] p-4 ${u.from === 'You' ? 'bg-[#F4F4F4]' : 'bg-[#FFF0F6]'}`}>
              <p className="mb-1 text-xs font-medium text-[#464646]">{u.from}{u.at ? `, ${day(u.at)}` : ''}</p>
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
          <p className="text-sm text-[#464646]">{usedUp ? 'Your block of hours' : 'Hours left in your block'}</p>
          <p className="mt-2 text-6xl font-extralight leading-none tracking-tight">{usedUp ? 'All used' : hours.leftHours}</p>
        </div>
        <a href={topUpMailto(clientName, hours, fromName)} className="inline-flex items-center gap-2 rounded-full bg-[#1B1B1B] px-6 py-3 text-sm font-medium text-white hover:bg-[#333]"><Plus size={16} /> Top up</a>
      </div>
      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-[#F4F4F4]" aria-hidden="true">
        <div className={`h-full rounded-full ${usedUp ? 'bg-[#FF7D7F]' : 'bg-[#1B1B1B]'}`} style={{ width: `${Math.round(hours.usedShare * 100)}%` }} />
      </div>
      <p className="mt-2 text-sm text-[#464646]">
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
  const field = 'w-full rounded-2xl border border-[#E2E3E4] bg-white px-4 py-3 text-base focus:border-[#FF7D7F] focus:outline-none'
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
              <label key={u.id} className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${form.urgency === u.id ? 'border-[#1B1B1B] bg-[#1B1B1B] text-white' : 'border-[#E2E3E4]'}`}>
                <input type="radio" name="hub-urgency" value={u.id} checked={form.urgency === u.id} onChange={set('urgency')} className="sr-only" />
                {u.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {state.error && <p className="mt-4 text-sm text-red-600">{state.error}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!onCreate || state.sending} className="rounded-full bg-[#FF7D7F] px-6 py-3 text-sm font-medium text-white hover:bg-[#f0666a] disabled:opacity-60">
          {state.sending ? 'Sending…' : 'Send it to Distl'}
        </button>
        <button type="button" onClick={onCancel} className="text-sm text-[#464646] hover:text-[#1B1B1B]">Cancel</button>
        {!onCreate && <span className="text-sm text-[#464646]">Preview only: the client sends from here.</span>}
      </div>
    </form>
  )
}

export default function HubView({ data, onCreate, onSignOut, onRefresh }) {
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

  return (
    <div className="min-h-screen bg-[#F4F4F4] font-sans text-[#1B1B1B]">
      <header className="border-b border-[#E2E3E4] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
          <span className="text-[26px] font-semibold tracking-tight">distl<span className="text-[#FF7D7F]">.</span></span>
          <nav className="flex gap-1.5">
            {tabs.map(t => (
              <button key={t.id} type="button" onClick={() => show(t.id)} className={`rounded-full px-4 py-2 text-sm ${tab === t.id ? 'bg-[#1B1B1B] text-white' : 'hover:bg-[#F4F4F4]'}`}>{t.label}</button>
            ))}
          </nav>
          <span className="ml-auto flex items-center gap-4 text-sm text-[#464646]">
            {data.client?.name}
            {onSignOut && <button type="button" onClick={onSignOut} className="hover:text-[#FF7D7F]">Sign out</button>}
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-5 px-5 py-8">
        {tab === 'dashboard' && (
          <>
            <section className="flex flex-wrap items-end justify-between gap-4">
              <h1 className="text-4xl font-extralight tracking-tight sm:text-5xl">{firstName ? `Hi ${firstName}` : `Hi ${data.client?.name || ''}`}</h1>
              {data.connected && (
                <button type="button" onClick={ask} className="inline-flex items-center gap-2 rounded-full bg-[#FF7D7F] px-6 py-3 text-sm font-medium text-white hover:bg-[#f0666a]"><Plus size={16} /> I need help</button>
              )}
            </section>
            {data.hours && <HoursPanel hours={data.hours} clientName={data.client?.name} fromName={data.login?.name} />}
            {data.connected ? (
              <div className="grid items-start gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                <section className="rounded-[2rem] bg-[#1B1B1B] p-6 text-white sm:p-8">
                  <p className="text-sm opacity-75">Open requests</p>
                  <p className="mt-2 text-7xl font-extralight leading-none tracking-tight">{summary.open}</p>
                  {summary.waiting > 0 && <p className="mt-4 text-sm"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#FF7D7F]" />{summary.waiting} waiting on you</p>}
                </section>
                {summary.recent.length > 0 && (
                  <section className="rounded-[2rem] bg-white p-6 sm:p-8">
                    <h2 className="mb-2 text-2xl font-extralight tracking-tight">Your latest requests</h2>
                    <ul>{summary.recent.map(r => <RequestRow key={r.id} r={r} onOpen={x => { setTab('requests'); setOpen(x) }} />)}</ul>
                    <button type="button" onClick={() => show('requests')} className="mt-3 text-sm font-medium text-[#FF7D7F]">All requests</button>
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
                    <button type="button" onClick={ask} className="inline-flex items-center gap-2 rounded-full bg-[#FF7D7F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#f0666a]"><Plus size={16} /> New request</button>
                  </div>
                  {sent && <p className="mb-2 rounded-2xl bg-[#FFF0F6] px-4 py-3 text-sm">Got it, thanks. It's with the team and will show here in a moment.</p>}
                  {requests.length > 0
                    ? <ul>{requests.map(r => <RequestRow key={r.id} r={r} onOpen={setOpen} />)}</ul>
                    : <p className="text-[#464646]">Nothing yet. Anything you need, send it through here.</p>}
                </section>
              )
        )}
      </main>
    </div>
  )
}

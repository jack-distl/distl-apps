import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, Flag, Loader2, Plus, Trash2, X } from 'lucide-react'
import { ClientTabs, ConfirmDialog, Hint, LoadingSpinner, UndoToast } from '../../components'
import { InlineArea, InlineSelect, InlineText } from '../../components/Inline'
import { ReportEnd } from '../../components/report'
import { useClientRoute } from '../../hooks'
import { useAccess } from '../../hooks/useAccess'
import { useClientView } from '../../hooks/useClientView'
import { useCustomerJourney } from '../../hooks/useCustomerJourney'
import { MAX_AUDIENCES, MESSAGE_STATUS, lines, nextMoveText } from '../../lib/customerJourney'
import { clientPath } from '../../lib/clientRoutes'
import { cn } from '../../lib/utils'

/**
 * Customer journey (/clients/:client/journey): who the client is talking to,
 * what they say at each stage from stranger to regular, and what carries it.
 * Opens on the four stages; one opens to its messages on a click. What's
 * live comes from the plans and the Blueprint (lib/customerJourney.js), and
 * each links to the other. The team edits everything in place; Client view
 * is the same page read only, gaps included.
 */
export default function CustomerJourney() {
  const { client, clientsLoading } = useClientRoute()
  const { clientView } = useClientView()
  const j = useCustomerJourney(client)

  if (!client && !clientsLoading) {
    return <p className="text-ink-soft">Client not found. <Link to="/clients" className="text-pink hover:text-pink-dark">Back to clients</Link></p>
  }
  return (
    <div className="w-full max-w-[1860px]">
      <ClientTabs client={client} />
      {j.error ? (
        <div className="py-20 text-center">
          <p className="mb-4 text-red-700">{j.error}</p>
          <button type="button" onClick={j.reload} className="font-medium text-pink hover:text-pink-dark">Try again</button>
        </div>
      ) : !client || j.loading || !j.journey ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner /></div>
      ) : (
        <Journey key={client.id} client={client} j={j} editing={!clientView} />
      )}
    </div>
  )
}

function Journey({ client, j, editing }) {
  const { journey } = j
  // Where you are lives in the address, so any audience, stage or message can be linked to
  const [params, setParams] = useSearchParams()
  const audience = journey.audiences.find(a => a.id === params.get('audience')) || journey.audiences[0] || null
  const stage = audience?.stageList.find(s => s.id === params.get('stage')) || null
  const go = next => setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)), { replace: true, preventScrollReset: true })
  const [removed, setRemoved] = useState(null)

  if (!audience) return <Start client={client} editing={editing} onAdd={async name => { const row = await j.addAudience(name); if (row) go({ audience: row.id }) }} error={j.saveError} />

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extralight tracking-tight text-ink sm:text-5xl">Customer journey</h1>
          <p className="mt-2 text-base text-ink-soft">Who {client.name} is talking to, what to say at each stage, and where they see it.</p>
        </div>
        {editing && <SaveStatus j={j} />}
      </header>

      <Audience
        key={audience.id}
        audience={audience}
        audiences={journey.audiences}
        editing={editing}
        j={j}
        onPick={id => go({ audience: id, stage: stage?.id })}
      />

      <Stages audience={audience} openId={stage?.id} onOpen={id => go({ audience: audience.id, stage: id === stage?.id ? null : id })} />

      {stage && (
        <OpenStage
          key={`${audience.id}:${stage.id}`}
          client={client}
          audience={audience}
          stage={stage}
          messageId={params.get('message')}
          onMessage={id => go({ audience: audience.id, stage: stage.id, message: id })}
          onStage={id => go({ audience: audience.id, stage: id })}
          editing={editing}
          j={j}
          onRemove={async id => { const row = await j.removeMessage(id); if (row) setRemoved(row) }}
        />
      )}

      {!editing && <ReportEnd />}
      {removed && (
        <UndoToast key={removed.id} message="Message removed" onUndo={() => { j.restoreMessage(removed); setRemoved(null) }} onDismiss={() => setRemoved(null)} />
      )}
    </div>
  )
}

function SaveStatus({ j }) {
  const { saveStatus, saveError, retry } = j
  if (saveStatus === 'error') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs text-red-700" title={saveError || ''}>
        <AlertTriangle size={12} /> That didn’t save <button type="button" onClick={retry} className="font-medium underline">Retry</button>
      </span>
    )
  }
  if (saveStatus === 'saving') return <span className="inline-flex items-center gap-1 text-xs text-ink-faint"><Loader2 size={12} className="animate-spin" /> Saving…</span>
  if (saveStatus === 'unsaved') return <span className="inline-flex items-center gap-1 text-xs text-amber-700"><Circle size={8} fill="currentColor" /> Unsaved</span>
  if (saveStatus === 'saved') return <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><Check size={12} /> Saved</span>
  return null
}

/** Nothing here yet: name the first audience. */
function Start({ client, editing, onAdd, error }) {
  return (
    <section className="rounded-[2rem] border border-sage-line bg-white p-6 sm:p-9 md:p-12">
      <h1 className="text-4xl font-extralight tracking-tight text-ink">Customer journey</h1>
      {editing ? (
        <>
          <p className="mt-3 max-w-xl text-base text-ink-soft">Who is {client.name} talking to, what do they say at each stage, and what carries it? Start with the first audience.</p>
          <AddLine className="mt-6 max-w-md" placeholder="An audience, e.g. First home buyers" label="Add" onAdd={onAdd} />
          {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
        </>
      ) : (
        <p className="mt-3 text-base text-ink-soft">Nothing here yet.</p>
      )}
    </section>
  )
}

/** One box and a button: an audience or a message. */
function AddLine({ placeholder, label, onAdd, className, autoFocus = false }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className={cn('flex items-center gap-2', className)}
      onSubmit={async e => {
        e.preventDefault()
        const value = text.trim()
        if (!value || busy) return
        setBusy(true)
        setText('')
        await onAdd(value)
        setBusy(false)
      }}
    >
      <input
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus={autoFocus}
        className="h-10 min-w-0 flex-1 rounded-full border border-sage-line bg-white px-4 text-sm text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none focus:ring-2 focus:ring-pink/30"
      />
      <button type="submit" disabled={!text.trim() || busy} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-pink px-4 text-sm font-medium text-white transition-colors hover:bg-pink-dark disabled:opacity-40"><Plus size={14} /> {label}</button>
    </form>
  )
}

const ON_INK = 'text-white placeholder:text-white/50 hover:border-white/25 hover:bg-white/10 focus:border-white/50 focus:bg-white/10'

/** A dash list, or the same list as lines to type into. */
function DashList({ text, className }) {
  return (
    <ul className={cn('space-y-1.5', className)}>
      {lines(text).map((t, i) => (
        <li key={i} className="flex gap-3"><span aria-hidden className="mt-[0.7em] h-px w-3.5 shrink-0 bg-pink" /><span className="min-w-0">{t}</span></li>
      ))}
    </ul>
  )
}

/** The focal panel: who we're talking to, one line on them, and what sets them off. */
function Audience({ audience, audiences, editing, j, onPick }) {
  const [adding, setAdding] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const hasSide = editing || audience.momentList.length > 0
  return (
    <section className="rounded-[2rem] bg-ink p-6 text-white sm:p-8 md:p-10">
      {(audiences.length > 1 || editing) && (
        <div className="mb-8 flex flex-wrap items-center gap-2" role="group" aria-label="Audiences">
          {audiences.map(a => (
            <button key={a.id} type="button" onClick={() => onPick(a.id)} aria-pressed={a.id === audience.id} className={cn('rounded-full border px-4 py-1.5 text-sm transition-colors', a.id === audience.id ? 'border-white bg-white font-medium text-ink' : 'border-white/30 text-white/80 hover:border-white hover:text-white')}>
              {a.name || 'Untitled'}
            </button>
          ))}
          {editing && audiences.length < MAX_AUDIENCES && !adding && (
            <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 px-2 py-1.5 text-sm text-white/60 hover:text-white"><Plus size={14} /> Audience</button>
          )}
          {adding && (
            <span className="inline-flex items-center gap-1">
              <AddLine autoFocus placeholder="Who else?" label="Add" onAdd={async name => { const row = await j.addAudience(name); setAdding(false); if (row) onPick(row.id) }} />
              <button type="button" onClick={() => setAdding(false)} className="p-1.5 text-white/60 hover:text-white" aria-label="Cancel"><X size={14} /></button>
            </span>
          )}
        </div>
      )}
      <div className={cn('grid grid-cols-1 gap-8', hasSide && 'lg:grid-cols-2 lg:gap-14')}>
        <div className="min-w-0">
          {editing
            ? <InlineText value={audience.name} onChange={name => j.updateAudience(audience.id, { name })} placeholder="Audience name" className={cn('text-3xl font-extralight tracking-tight sm:text-4xl', ON_INK)} />
            : <h2 className="text-3xl font-extralight tracking-tight text-white sm:text-4xl">{audience.name}</h2>}
          {editing
            ? <InlineArea value={audience.who} onChange={who => j.updateAudience(audience.id, { who })} placeholder="Who they are, in a sentence" className={cn('mt-2 text-lg font-light', ON_INK, 'text-white/80')} />
            : audience.who && <p className="mt-3 max-w-xl text-lg font-light text-white/80">{audience.who}</p>}
        </div>
        {hasSide && (
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-white/60">What sets them off</h3>
            {editing
              ? <InlineArea value={audience.moments} onChange={moments => j.updateAudience(audience.id, { moments })} placeholder="The moments that start them looking, one per line" className={cn('mt-2 leading-relaxed', ON_INK)} />
              : <DashList text={audience.moments} className="mt-3" />}
          </div>
        )}
      </div>
      {editing && (
        <div className="mt-6 text-right">
          <button type="button" onClick={() => setConfirming(true)} className="inline-flex items-center gap-1 text-xs text-white/50 hover:text-white"><Trash2 size={12} /> Remove this audience</button>
          <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} onConfirm={() => j.removeAudience(audience.id)} title={`Remove ${audience.name || 'this audience'}?`} message="Their stages and every message written for them go too. This can’t be undone." confirmLabel="Remove" />
        </div>
      )}
    </section>
  )
}

function StatusTag({ status, onInk = false }) {
  return (
    <span className={cn(
      'inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
      status === 'live' ? (onInk ? 'border-pink bg-pink text-ink' : 'border-ink bg-ink text-white') : status === 'planned' ? 'border-ink bg-white text-ink' : 'border-sage-deep bg-white text-ink-soft'
    )}>
      {MESSAGE_STATUS[status].label}
    </span>
  )
}

const NextMove = ({ className }) => (
  <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full bg-pink px-2.5 py-0.5 text-xs font-medium text-white', className)}><Flag size={10} fill="currentColor" /> Next move</span>
)

/** How far along someone is: an empty circle for a stranger, full for a regular. */
const Progress = ({ value }) => (
  <span aria-hidden className="block h-5 w-5 shrink-0 rounded-full border-2 border-pink" style={{ background: `conic-gradient(#E8806A ${value * 360}deg, #FAF9F7 0)` }} />
)

/** The whole journey at a glance: a card per stage with its lead message and what carries it. */
function Stages({ audience, openId, onOpen }) {
  const { stageList } = audience
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stageList.map((s, i) => {
        const open = s.id === openId
        const first = s.lead?.carriers[0]
        const more = (s.lead?.carriers.length || 0) - 1
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onOpen(s.id)}
            aria-expanded={open}
            className={cn('flex min-w-0 flex-col rounded-[1.75rem] border-2 p-6 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pink', open ? 'border-ink bg-white' : 'border-transparent bg-sage hover:border-sage-deep')}
          >
            <span className="flex w-full items-center gap-2.5 text-sm text-ink-soft">
              <Progress value={i / stageList.length} />
              <span className="min-w-0 flex-1">{s.from}</span>
              <ChevronDown size={16} className={cn('shrink-0 text-ink-faint transition-transform', open && 'rotate-180')} />
            </span>
            <span className="mt-6 text-3xl font-extralight leading-none tabular-nums text-pink">{String(i + 1).padStart(2, '0')}</span>
            <span className="mt-1.5 text-lg font-medium text-ink">{s.label}</span>
            {s.lead && <span className="mt-3 text-xl font-light leading-snug text-ink">{s.lead.message}</span>}
            <span className="mt-auto flex w-full flex-wrap items-center gap-2 pt-6 text-sm text-ink-soft">
              {s.gap ? <NextMove /> : <StatusTag status={s.status} />}
              <span className="min-w-0">{s.gap ? nextMoveText(s) : `${first.label}${more > 0 ? ` and ${more} more` : ''}`}</span>
            </span>
            {s.messages.length > 1 && <span className="mt-2 text-xs text-ink-faint">{s.messages.length} messages</span>}
          </button>
        )
      })}
    </div>
  )
}

function Fact({ label, hint, children }) {
  return (
    <div className="min-w-0">
      <h4 className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-ink">{label}{hint && <Hint>{hint}</Hint>}</h4>
      <div className="text-[15px] leading-relaxed text-ink-soft">{children}</div>
    </div>
  )
}

/** One stage, open: what they're thinking, what we say, the messages to try, and what sits behind the one picked. */
function OpenStage({ client, audience, stage, messageId, onMessage, onStage, editing, j, onRemove }) {
  const ref = useRef(null)
  const { can } = useAccess()
  const index = audience.stageList.findIndex(s => s.id === stage.id)
  const prev = audience.stageList[index - 1]
  const next = audience.stageList[index + 1]
  const message = stage.messages.find(m => m.id === messageId) || stage.lead
  const setStage = fields => j.updateStage(audience.id, stage.id, fields)
  const setMessage = fields => j.updateMessage(message.id, fields)
  const showNext = stage.status !== 'live'
  const facts = {
    proof: editing ? !!message : !!message?.proof,
    where: !!message,
    hold: editing || !!stage.holdBack,
    signal: editing || !!stage.signal,
  }

  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [])

  return (
    <section ref={ref} aria-label={stage.label} className="scroll-mb-6 scroll-mt-40 rounded-[2rem] border border-sage-line bg-white p-5 sm:p-7 md:p-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extralight tracking-tight text-ink">{stage.label}</h2>
          <p className="mt-1 text-sm text-ink-soft">From “{stage.from.toLowerCase()}” to “{stage.to.toLowerCase()}”</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={!prev} onClick={() => onStage(prev.id)} className="inline-flex h-9 items-center gap-1 rounded-full border border-sage-line px-3.5 text-sm text-ink transition-colors hover:border-ink disabled:opacity-30"><ChevronLeft size={14} /> Back</button>
          <button type="button" disabled={!next} onClick={() => onStage(next.id)} className="inline-flex h-9 items-center gap-1 rounded-full border border-sage-line px-3.5 text-sm text-ink transition-colors hover:border-ink disabled:opacity-30">Next <ChevronRight size={14} /></button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {(editing || stage.thinking) && (
          <div className="rounded-[1.75rem] bg-sage p-6 sm:p-8">
            <h3 className="text-sm font-medium text-ink-soft">What they’re thinking</h3>
            {editing
              ? <InlineArea value={stage.thinking} onChange={thinking => setStage({ thinking })} placeholder="In their words" className="mt-3 text-2xl font-extralight leading-snug" />
              : <p className="mt-3 text-2xl font-extralight leading-snug text-ink">“{stage.thinking}”</p>}
          </div>
        )}
        <div className={cn('rounded-[1.75rem] bg-ink p-6 text-white sm:p-8', !editing && !stage.thinking && 'lg:col-span-2')}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-medium text-white/60">What we say</h3>
            {message && <StatusTag status={message.status} onInk />}
          </div>
          {!message ? (
            <p className="mt-3 text-2xl font-extralight leading-snug text-white/80">{editing ? 'Nothing yet. Add the first message below.' : 'The next one to work out.'}</p>
          ) : editing ? (
            <InlineArea key={message.id} value={message.message} onChange={text => setMessage({ message: text })} placeholder="The message" className={cn('mt-3 text-2xl font-light leading-snug', ON_INK)} />
          ) : (
            <p className="mt-3 text-2xl font-light leading-snug">{message.message}</p>
          )}
        </div>
      </div>

      {(stage.messages.length > 1 || editing) && (
        <div className="mt-6">
          <ul className="divide-y divide-sage-line border-y border-sage-line empty:hidden" aria-label={`Messages for ${stage.label}`}>
            {stage.messages.map(m => (
              <li key={m.id} className="group flex items-center gap-3">
                <button type="button" onClick={() => onMessage(m.id)} aria-pressed={m.id === message?.id} className={cn('flex min-w-0 flex-1 items-center justify-between gap-4 py-3 text-left text-[15px] transition-colors hover:text-ink', m.id === message?.id ? 'font-medium text-ink' : 'text-ink-soft')}>
                  <span className="min-w-0">{m.message || 'Untitled'}</span>
                  <StatusTag status={m.status} />
                </button>
                {editing && <button type="button" onClick={() => onRemove(m.id)} className="shrink-0 p-1 text-sage-deep opacity-0 transition-opacity hover:text-red-700 focus:opacity-100 group-hover:opacity-100" aria-label={`Remove “${m.message}”`}><Trash2 size={14} /></button>}
              </li>
            ))}
          </ul>
          {editing && <AddLine className="mt-4 max-w-xl" placeholder={stage.messages.length ? 'Another way to say it' : 'The first message to try'} label="Add" onAdd={async text => { const row = await j.addMessage(audience.id, stage.id, text); if (row) onMessage(row.id) }} />}
        </div>
      )}

      {Object.values(facts).some(Boolean) && (
        <div className="mt-8 grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2 xl:grid-cols-4">
          {facts.proof && (
            <Fact label="What backs it up">
              {editing ? <InlineArea key={message.id} value={message.proof} onChange={proof => setMessage({ proof })} placeholder="The proof, before it runs" /> : message.proof}
            </Fact>
          )}
          {facts.where && (
            <Fact label="Where they see it" hint={editing ? 'What carries this message: campaigns and other plan items, items on the Blueprint, or anywhere outside the app. It’s live once one of them is.' : null}>
              <Where key={message.id} message={message} stage={stage} editing={editing} j={j} can={can} />
            </Fact>
          )}
          {facts.hold && (
            <Fact label="What we hold back" hint={editing ? 'What’s true, but too early for this stage.' : null}>
              {editing ? <InlineArea value={stage.holdBack} onChange={hold_back => setStage({ hold_back })} placeholder="What it’s too early to say" /> : stage.holdBack}
            </Fact>
          )}
          {facts.signal && (
            <Fact label="How we know it worked">
              {editing ? <InlineArea value={stage.signal} onChange={signal => setStage({ signal })} placeholder="What they do next" /> : stage.signal}
              {stage.status === 'live' && can('results') && <SeeMore href={clientPath('clients', client, 'results')}>Results</SeeMore>}
            </Fact>
          )}
        </div>
      )}

      {showNext && (
        <div className="mt-8 flex flex-col gap-3 rounded-[1.75rem] bg-pink-50 p-6 sm:flex-row sm:items-start">
          <NextMove className="mt-1 self-start" />
          <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-ink">
            {editing
              ? <InlineArea value={stage.nextStep} onChange={next_step => setStage({ next_step })} placeholder={stage.gap ? `${nextMoveText(stage)} Say what we’d add next; the client reads this.` : 'What we’d add next; the client reads this'} />
              : stage.gap || stage.nextStep ? nextMoveText(stage) : `${stage.lead.carriers.map(c => c.label).join(', ')}.`}
          </div>
        </div>
      )}
    </section>
  )
}

const SeeMore = ({ href, children }) => (
  <Link to={href} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-pink hover:text-pink-dark">{children} <ArrowRight size={13} /></Link>
)

/** What carries a message, each linking to its plan or its Blueprint item. The team links more here. */
function Where({ message, stage, editing, j, can }) {
  const linked = [...message.carriers.filter(c => c.type !== 'place'), ...message.could]
  const places = message.carriers.filter(c => c.type === 'place')
  const keys = new Set(linked.map(c => c.key))
  // This stage's campaigns first, then everything else
  const open = editing ? j.journey.carriers.filter(c => !keys.has(c.key) && can(c.feature)).sort((a, b) => (b.stage === stage.id) - (a.stage === stage.id)) : []
  return (
    <div className="space-y-2.5">
      {linked.length > 0 && (
        <ul className="space-y-2.5">
          {linked.map(c => (
            <li key={c.key} className="group/c flex items-start gap-2">
              <span className="min-w-0 flex-1">
                {can(c.feature) ? <Link to={c.href} className="text-ink underline decoration-sage-deep underline-offset-4 hover:text-pink hover:decoration-pink">{c.label}</Link> : <span className="text-ink">{c.label}</span>}
                <span className="block text-xs text-ink-faint">{c.source}, {c.stateLabel.toLowerCase()}</span>
              </span>
              {editing && <button type="button" onClick={() => j.setCarrier(message, c, false)} className="mt-1 shrink-0 text-sage-deep opacity-0 hover:text-red-700 focus:opacity-100 group-hover/c:opacity-100" aria-label={`Take off ${c.label}`}><X size={13} /></button>}
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <>
          {open.length > 0 && (
            <InlineSelect
              value={null}
              options={open.map(c => ({ id: c.key, label: `${c.source}: ${c.label}` }))}
              onChange={key => { const c = open.find(x => x.key === key); if (c) j.setCarrier(message, c, true) }}
              placeholder="Link a campaign or Blueprint item"
              ariaLabel="Link what carries this message"
              className="w-full max-w-full truncate"
            />
          )}
          <InlineArea value={message.places} onChange={text => j.updateMessage(message.id, { places: text })} placeholder="Anywhere else it runs now, one per line" ariaLabel="Anywhere else it runs now" />
        </>
      ) : (
        <>
          {places.length > 0 && <DashList text={message.places} className="text-ink" />}
          {!linked.length && !places.length && <p>{stage.gap ? 'Nothing yet.' : 'Nothing yet. This one’s to try.'}</p>}
        </>
      )}
    </div>
  )
}

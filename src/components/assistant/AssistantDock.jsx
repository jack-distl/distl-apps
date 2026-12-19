import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowUp, ChevronRight, RotateCcw, X } from 'lucide-react'
import Penguin from './Penguin'
import IceCream from './IceCream'
import Sprinkles from './Sprinkles'
import { useAccess } from '../../hooks/useAccess'
import { useClientView } from '../../hooks/useClientView'
import { supabase } from '../../lib/supabase'
import { apiFetch } from '../../lib/apiFetch'
import { answer, makeData, SUGGESTIONS } from '../../lib/assistant/scripts'
import { cn } from '../../lib/utils'

// The bottom right corner: Pip, the space penguin who answers questions
// about the platform and takes you to the right page, and the Sprinkles
// switch beside him. Both tuck away to a small tab (remembered per browser)
// and both stay out of Client view, which is for the room.
//
// Pip answers with Claude (api/assistant/chat.js) when the project has an
// Anthropic key, and with his own scripts on live data (lib/assistant/
// scripts.js) when it doesn't. Team access switches `assistant` and
// `sprinkles` (lib/features.js).

const KEYS = {
  collapsed: 'distl.pip.collapsed',
  sprinkles: 'distl.sprinkles',
  declined: 'distl.sprinkles.declined',
  chat: 'distl.pip.chat',
  since: 'distl.pip.since',
  offered: 'distl.pip.offered',
}
const OFFER_AFTER_MS = 60 * 1000

const local = {
  get: k => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* private mode */ } },
}
const session = {
  get: k => { try { return sessionStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v) } catch { /* private mode */ } },
}

function loadChat() {
  try { return JSON.parse(session.get(KEYS.chat) || '[]') } catch { return [] }
}

export default function AssistantDock() {
  const { can, isAdmin, loading } = useAccess()
  const { clientView } = useClientView()
  const showPip = can('assistant')
  const showSprinkles = can('sprinkles')

  const [collapsed, setCollapsed] = useState(() => local.get(KEYS.collapsed) === '1')
  const [sprinklesOn, setSprinklesOn] = useState(() => local.get(KEYS.sprinkles) === '1')
  const [open, setOpen] = useState(false)
  const [offering, setOffering] = useState(false)

  const toggleCollapsed = on => { setCollapsed(on); local.set(KEYS.collapsed, on ? '1' : null); if (on) setOpen(false) }
  const setSprinkles = on => { setSprinklesOn(on); local.set(KEYS.sprinkles, on ? '1' : null) }

  // About a minute in, Pip pulls an ice cream from behind his back and
  // offers sprinkles: once a session, never again after a "no thanks".
  useEffect(() => {
    if (loading || !showPip || !showSprinkles || sprinklesOn || clientView) return
    if (local.get(KEYS.declined) || session.get(KEYS.offered)) return
    let since = Number(session.get(KEYS.since))
    if (!since) { since = Date.now(); session.set(KEYS.since, String(since)) }
    const t = setTimeout(() => {
      session.set(KEYS.offered, '1')
      setOffering(true)
    }, Math.max(0, since + OFFER_AFTER_MS - Date.now()))
    return () => clearTimeout(t)
  }, [loading, showPip, showSprinkles, sprinklesOn, clientView])

  // An unanswered offer goes away by itself
  useEffect(() => {
    if (!offering) return
    const t = setTimeout(() => setOffering(false), 25000)
    return () => clearTimeout(t)
  }, [offering])

  if (loading || clientView || (!showPip && !showSprinkles)) return showSprinkles && sprinklesOn && !clientView ? <Sprinkles on /> : null

  const acceptOffer = () => { setSprinkles(true); setOffering(false) }
  const declineOffer = () => { local.set(KEYS.declined, '1'); setOffering(false) }

  return (
    <>
      {showSprinkles && <Sprinkles on={sprinklesOn} />}

      <AnimatePresence>
        {collapsed ? (
          <motion.button
            key="tab"
            type="button"
            onClick={() => toggleCollapsed(false)}
            initial={{ x: 40 }} animate={{ x: 0 }} exit={{ x: 40 }}
            className="fixed bottom-6 right-0 z-50 flex items-center rounded-l-full border border-r-0 border-sage-line bg-white/90 py-1 pl-1.5 pr-1 shadow-sm backdrop-blur hover:bg-white"
            title={showPip ? 'Bring Pip back' : 'Bring Sprinkles back'}
            aria-label={showPip ? 'Bring Pip back' : 'Bring Sprinkles back'}
          >
            {showPip ? <Penguin size={22} /> : <svg width="16" height="24" viewBox="0 0 24 36" aria-hidden="true"><IceCream bare={!sprinklesOn} /></svg>}
          </motion.button>
        ) : (
          <motion.div
            key="dock"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2"
          >
            <AnimatePresence>
              {open && showPip && <ChatPanel key="panel" can={can} isAdmin={isAdmin} onClose={() => setOpen(false)} />}
            </AnimatePresence>

            <AnimatePresence>
              {offering && !open && (
                <motion.div
                  key="offer"
                  initial={{ opacity: 0, y: 6, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.95 }}
                  className="relative mr-2 max-w-[220px] rounded-2xl border border-sage-line bg-white px-3.5 py-2.5 text-sm text-charcoal shadow-lg"
                >
                  <p>Psst. Fancy some sprinkles?</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={acceptOffer} className="rounded-full bg-coral px-3 py-1 text-xs font-medium text-white hover:bg-coral-dark">Yes please</button>
                    <button type="button" onClick={declineOffer} className="rounded-full px-2 py-1 text-xs text-gray-500 hover:text-charcoal">No thanks</button>
                  </div>
                  <span className="absolute -bottom-1.5 right-8 h-3 w-3 rotate-45 border-b border-r border-sage-line bg-white" />
                </motion.div>
              )}
            </AnimatePresence>

            <div className="group flex items-end gap-1.5">
              <button
                type="button"
                onClick={() => toggleCollapsed(true)}
                className="mb-1 rounded-full p-1 text-gray-400 opacity-0 transition-opacity hover:bg-white hover:text-charcoal focus:opacity-100 group-hover:opacity-100"
                title="Tuck away"
                aria-label="Tuck away"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              {showSprinkles && (
                <button
                  type="button"
                  onClick={() => setSprinkles(!sprinklesOn)}
                  className={cn(
                    'mb-1 flex items-center gap-1 rounded-full border border-transparent py-0.5 pl-1 pr-1 text-xs text-gray-500 transition-all hover:border-sage-line hover:bg-white hover:pr-2.5 hover:text-charcoal',
                    sprinklesOn ? 'opacity-90' : 'opacity-50 hover:opacity-100',
                  )}
                  title={sprinklesOn ? 'Sprinkles off' : 'Add sprinkles?'}
                  aria-pressed={sprinklesOn}
                >
                  <svg width="16" height="24" viewBox="0 0 24 36" aria-hidden="true"><IceCream bare={!sprinklesOn} /></svg>
                  <span className="hidden whitespace-nowrap group-hover:inline">{sprinklesOn ? 'Sprinkles off' : 'Add sprinkles?'}</span>
                </button>
              )}

              {showPip && (
                <button
                  type="button"
                  onClick={() => { setOpen(o => !o); setOffering(false) }}
                  className="rounded-full p-1 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                  title={open ? 'Close Pip' : 'Ask Pip anything'}
                  aria-label={open ? 'Close Pip' : 'Ask Pip anything'}
                  aria-expanded={open}
                >
                  <Penguin size={60} offering={offering && !open} />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

// ─── The chat ─────────────────────────────────────────────────

function ChatPanel({ can, isAdmin, onClose }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [messages, setMessages] = useState(loadChat)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const scrollRef = useRef(null)
  const inputRef = useRef(null)
  const canRef = useRef(can)
  canRef.current = can
  const data = useMemo(() => (supabase ? makeData(supabase, { can: k => canRef.current(k) }) : null), [])
  const useModel = useRef(session.get('distl.pip.mode') !== 'scripts')

  useEffect(() => { session.set(KEYS.chat, JSON.stringify(messages.slice(-40))) }, [messages])
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }) }, [messages, busy])
  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const path = location.pathname + location.search

  const ask = useCallback(async text => {
    const q = text.trim()
    if (!q || busy) return
    const history = [...messages, { role: 'user', content: q }]
    setMessages(history)
    setDraft('')
    setBusy(true)
    let reply = null
    try {
      if (useModel.current) {
        try {
          const r = await apiFetch('/api/assistant/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path, messages: history.map(m => ({ role: m.role, content: m.content })) }),
          })
          const json = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null
          if (r.ok && json?.reply) reply = { text: json.reply, navigate: json.navigate || null }
          else if (!json || json.code === 'no_key' || r.status === 404) {
            useModel.current = false
            session.set('distl.pip.mode', 'scripts')
          } else reply = { text: json.error || 'Something went wrong there. Try again?' }
        } catch {
          // Offline or no API here (local dev): the scripts answer
        }
      }
      if (!reply) {
        reply = data
          ? await answer(q, { data, can, isAdmin, path })
          : { text: "There's no database connected here, so I've got nothing to dig through." }
      }
    } catch (err) {
      reply = { text: `I hit a snag: ${err.message || err}` }
    }
    setMessages(m => [...m, { role: 'assistant', content: reply.text, navigate: reply.navigate || null }])
    setBusy(false)
    if (reply.navigate?.path) navigate(reply.navigate.path)
  }, [busy, messages, path, data, can, isAdmin, navigate])

  const go = href => navigate(href)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className="flex h-[min(560px,72vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-sage-line bg-white shadow-2xl"
      role="dialog"
      aria-label="Ask Pip"
    >
      <div className="flex items-center gap-2.5 border-b border-sage-line bg-cream px-4 py-2.5">
        <Penguin size={26} thinking={busy} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-charcoal">Pip</div>
          <div className="truncate text-xs text-gray-500">{busy ? 'Having a geez…' : 'Ask me anything about the platform'}</div>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={() => setMessages([])} className="rounded-full p-1.5 text-gray-400 hover:bg-white hover:text-charcoal" title="Start again" aria-label="Start again">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
        <button type="button" onClick={onClose} className="rounded-full p-1.5 text-gray-400 hover:bg-white hover:text-charcoal" title="Close" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <Bubble role="assistant">
              <p>G’day! I’m Pip. Ask me about any client, retainer, plan, result or process, and I’ll find it or take you straight there.</p>
            </Bubble>
            <div className="flex flex-wrap gap-1.5 pl-1">
              {SUGGESTIONS.filter(s => !s.includes('…')).map(s => (
                <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-sage-line bg-white px-2.5 py-1 text-xs text-gray-600 hover:border-coral hover:text-coral">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <Bubble key={i} role={m.role}>
            {m.role === 'assistant' ? <Reply text={m.content} onGo={go} /> : <p className="whitespace-pre-wrap">{m.content}</p>}
            {m.navigate?.path && (
              <button type="button" onClick={() => go(m.navigate.path)} className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-coral ring-1 ring-coral/30 hover:bg-coral hover:text-white">
                {m.navigate.label || 'Open'} <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </Bubble>
        ))}
        {busy && (
          <Bubble role="assistant">
            <span className="inline-flex gap-1 py-1">
              {[0, 1, 2].map(i => (
                <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-gray-400" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
              ))}
            </span>
          </Bubble>
        )}
      </div>

      <form
        onSubmit={e => { e.preventDefault(); ask(draft) }}
        className="flex items-end gap-2 border-t border-sage-line px-3 py-2.5"
      >
        <textarea
          ref={inputRef}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(draft) } }}
          rows={1}
          placeholder="Ask Pip…"
          className="max-h-28 min-h-[36px] flex-1 resize-none rounded-xl border border-sage-line bg-cream px-3 py-2 text-sm text-charcoal placeholder:text-gray-400 focus:border-coral focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || busy}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-coral text-white transition-colors hover:bg-coral-dark disabled:opacity-40"
          aria-label="Send"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </motion.div>
  )
}

function Bubble({ role, children }) {
  return (
    <div className={cn('flex', role === 'user' ? 'justify-end' : 'justify-start')}>
      <div className={cn(
        'max-w-[88%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed',
        role === 'user' ? 'rounded-br-md bg-coral text-white' : 'rounded-bl-md bg-cream text-charcoal',
      )}>
        {children}
      </div>
    </div>
  )
}

// ─── Pip's Markdown: paragraphs, - bullets, **bold**, [links](/path) ──

function Reply({ text, onGo }) {
  const blocks = []
  for (const line of String(text || '').split('\n')) {
    const t = line.trim()
    if (!t) { blocks.push(null); continue }
    const bullet = /^[-*•]\s+(.*)$/.exec(t) || /^\d+[.)]\s+(.*)$/.exec(t)
    const prev = blocks[blocks.length - 1]
    if (bullet) {
      if (prev?.type === 'ul') prev.items.push(bullet[1])
      else blocks.push({ type: 'ul', items: [bullet[1]] })
    } else if (prev?.type === 'p') prev.lines.push(t)
    else blocks.push({ type: 'p', lines: [t.replace(/^#+\s*/, '')] })
  }
  return (
    <div className="space-y-1.5">
      {blocks.filter(Boolean).map((b, i) => (b.type === 'ul' ? (
        <ul key={i} className="list-disc space-y-0.5 pl-4 marker:text-coral">
          {b.items.map((it, j) => <li key={j}><Inline text={it} onGo={onGo} /></li>)}
        </ul>
      ) : (
        <p key={i}><Inline text={b.lines.join(' ')} onGo={onGo} /></p>
      )))}
    </div>
  )
}

function Inline({ text, onGo }) {
  const out = []
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[3]) out.push(<strong key={m.index} className="font-semibold">{m[3]}</strong>)
    else if (m[2].startsWith('/')) {
      const href = m[2]
      out.push(
        <a key={m.index} href={href} onClick={e => { e.preventDefault(); onGo(href) }} className="font-medium text-coral-dark underline decoration-coral/40 underline-offset-2 hover:decoration-coral">
          {m[1]}
        </a>,
      )
    } else if (/^https?:\/\//.test(m[2])) {
      out.push(<a key={m.index} href={m[2]} target="_blank" rel="noreferrer" className="font-medium text-coral-dark underline underline-offset-2">{m[1]}</a>)
    } else out.push(m[1])
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronRight, ChevronsDownUp, ChevronsUpDown, Copy, ExternalLink, Mail, Pencil, RotateCcw, X } from 'lucide-react'
import { Markdown } from '../../components/Markdown'
import { Tag } from '../../components'
import { useAccess } from '../../hooks/useAccess'
import { fillEmail, mailtoHref } from '../../lib/processLibrary'
import { parseBlocks, plainText } from '../../lib/miniMarkdown'
import { cn } from '../../lib/utils'

const fieldClass = 'w-full rounded-xl border border-sage-line bg-white px-3 py-2 text-sm text-ink focus:border-pink focus:outline-none'

function filledLine(client) {
  return `${client ? `${client.name} is filled in where the email says [Business name].` : 'Open it from a client to fill in their name.'} Anything else in [brackets] is yours to fill.`
}

/** Pill tabs for a section with more than one version (the quarterly email). */
function VariantTabs({ variants, index, onPick }) {
  return (
    <div className="mb-3 inline-flex rounded-full border border-sage-line bg-cream p-0.5" role="tablist">
      {variants.map((v, i) => (
        <button
          key={v.label}
          type="button"
          role="tab"
          aria-selected={i === index}
          onClick={() => onPick(i)}
          className={cn('rounded-full px-3 py-1 text-xs font-medium transition-colors', i === index ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink')}
        >
          {v.label}
        </button>
      ))}
    </div>
  )
}

/** A client email: the text with the fields we know filled in, Copy and Open as a draft. */
function EmailSection({ section, client }) {
  const [copied, setCopied] = useState(false)
  const [index, setIndex] = useState(0)
  const variants = section.variants?.length ? section.variants : null
  const current = variants ? { ...section, ...variants[Math.min(index, variants.length - 1)] } : section
  const ctx = { client }
  const subject = fillEmail(current.subject || '', ctx)
  const body = plainText(fillEmail(current.body, ctx))

  async function copy() {
    try {
      await navigator.clipboard.writeText(body)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard blocked: the text is on the page to select */ }
  }

  return (
    <div>
      {variants && <VariantTabs variants={variants} index={index} onPick={setIndex} />}
      {current.note && <p className="mb-3 text-sm text-ink-soft">{current.note}</p>}
      {subject && <p className="mb-2 text-xs text-ink-faint">Subject: <span className="text-ink">{subject}</span></p>}
      <div className="rounded-2xl border border-sage-line bg-cream px-4 py-3">
        <Markdown plain text={fillEmail(current.body, ctx)} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={mailtoHref({ subject, body })}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-ink-soft"
        >
          <Mail size={13} /> Open as a draft
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink/30 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:border-ink"
        >
          {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
        </button>
        <span className="text-xs text-ink-faint">
          {filledLine(client)}
        </span>
      </div>
    </div>
  )
}

function SectionEditor({ section, onSave, onCancel }) {
  const [title, setTitle] = useState(section.title)
  // An email with versions edits each version's subject, note and text; anything else is one version
  const [versions, setVersions] = useState(() => (section.variants?.length
    ? section.variants.map(v => ({ ...v }))
    : [{ subject: section.subject || '', note: section.note || '', body: section.body }]))
  const [index, setIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const v = versions[index]
  const set = (key, value) => setVersions(list => list.map((x, i) => (i === index ? { ...x, [key]: value } : x)))

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const clean = versions.map(x => ({ ...x, note: x.note?.trim() || undefined }))
      const first = clean[0]
      const next = { ...section, title: title.trim() || section.title, body: first.body }
      if (section.email) { next.subject = first.subject; next.note = first.note }
      if (section.variants?.length) next.variants = clean
      await onSave(next)
    } catch (e) {
      setError(e.message || 'Could not save')
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <input value={title} onChange={e => setTitle(e.target.value)} className={cn(fieldClass, 'font-semibold')} aria-label="Section title" />
      {section.variants?.length > 1 && <VariantTabs variants={versions} index={index} onPick={setIndex} />}
      {section.email && (
        <>
          <input value={v.subject || ''} onChange={e => set('subject', e.target.value)} className={fieldClass} placeholder="Subject" aria-label="Subject" />
          <input value={v.note || ''} onChange={e => set('note', e.target.value)} className={fieldClass} placeholder="A note for whoever sends it (not copied)" aria-label="Note" />
        </>
      )}
      <textarea value={v.body} onChange={e => set('body', e.target.value)} rows={Math.min(30, Math.max(8, v.body.split('\n').length + 2))} className={cn(fieldClass, 'font-mono text-[13px] leading-relaxed')} aria-label="Section text" />
      <p className="text-xs text-ink-faint">
        ## or ### for a heading, - for a bullet, 1. for a step (steps in Set-up and onboarding become checklist items), **bold**, [link](https://…), and | pipe | tables |. Emails can say [Business name], which fills in from the client.
      </p>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={saving} className="rounded-full border border-ink bg-ink px-4 py-1.5 text-sm font-medium text-white hover:bg-ink-soft disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="rounded-full border border-ink/30 bg-white px-4 py-1.5 text-sm text-ink hover:border-ink">Cancel</button>
      </div>
    </div>
  )
}

export const OPEN_EVENT = 'distl:process-open'

/** One line saying what's in a closed section. */
function summaryOf(section) {
  if (section.email && section.variants?.length > 1) return `Two versions: ${section.variants.map(v => v.label.toLowerCase()).join(', or ')}`
  if (section.email) return section.subject ? `Subject: ${plainText(section.subject)}` : 'A client email'
  const blocks = parseBlocks(section.body)
  const heads = blocks.filter(b => b.type === 'h3').map(b => plainText(b.text))
  const table = blocks.find(b => b.type === 'table')
  if (blocks[0]?.type === 'table' || (table && blocks[0]?.type === 'p' && blocks[1] === table)) {
    const cols = table.head.slice(1).map(plainText)
    if (cols.length) return cols.join(' · ')
  }
  const labels = blocks.filter(b => b.type === 'p').map(b => /^\*\*([^*]+?)\.?\*\*/.exec(b.text)?.[1]).filter(Boolean)
  if (labels.length >= 2) return labels.join(' · ')
  const first = blocks.find(b => b.type === 'p')
  if (first) return plainText(first.text).split(/(?<=\.)\s/)[0]
  if (heads.length) return heads.join(' · ')
  const list = blocks.find(b => b.type === 'ol' || b.type === 'ul')
  return list ? `${list.items.length} ${list.type === 'ol' ? 'steps' : 'points'}` : ''
}

/** The page's hours split (the first [split] in its hours section), for the header. */
function pageSplit(page) {
  if (page.key === 'general') return null
  const hours = page.sections.find(s => s.id === 'hours')
  const line = hours?.body.split('\n').find(l => /^\[split\]/i.test(l.trim()))
  return line ? line.trim() : null
}

/**
 * One process page: its sections, the emails with Copy and Open as a draft,
 * and where it came from. Admins edit a section in place (saved whole to
 * process_pages) and can put a page back as shipped. `client` fills the
 * client's name into the emails when the page is opened from a client.
 */
export function ProcessView({ page, client, onSavePage, onResetPage, compact = false }) {
  const { realIsAdmin } = useAccess()
  const [editing, setEditing] = useState(null)
  const [open, setOpen] = useState(() => new Set())
  const canEdit = realIsAdmin && !!onSavePage
  const idOf = s => `process-${page.key}-${s.id}`
  const split = pageSplit(page)

  // Sections start closed, so a page reads as a short list of what's in it.
  // A link to a section (the list on the left, the pills, or #id in the
  // address) opens it.
  const openOne = useCallback(id => setOpen(prev => (prev.has(id) ? prev : new Set(prev).add(id))), [])
  useEffect(() => {
    const fromHash = () => { const id = decodeURIComponent(window.location.hash.slice(1)); if (id.startsWith(`process-${page.key}-`)) openOne(id) }
    const onOpen = e => openOne(e.detail)
    fromHash()
    window.addEventListener('hashchange', fromHash)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => { window.removeEventListener('hashchange', fromHash); window.removeEventListener(OPEN_EVENT, onOpen) }
  }, [page.key, openOne])

  const toggle = id => setOpen(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next })
  const allOpen = page.sections.every(s => open.has(idOf(s)))
  const jump = (e, id) => {
    e.preventDefault()
    openOne(id)
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  async function saveSection(next) {
    await onSavePage(page.key, { title: page.title, sections: page.sections.map(s => (s.id === next.id ? next : s)) })
    setEditing(null)
  }

  return (
    <div>
      {!compact && (
        <header className="mb-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <h1 className="text-3xl font-light tracking-tight text-ink">{page.title}</h1>
            {page.summary && <p className="mt-1.5 text-sm text-ink-soft">{page.summary}</p>}
          </div>
          {split && (
            <div className="w-64">
              <div className="mb-1.5 text-xs font-medium text-ink-faint">How the hours split</div>
              <Markdown text={split} />
            </div>
          )}
        </header>
      )}

      {/* In a sheet the pills stay at the top as you scroll; on the page the list on the left does that job */}
      <nav className={cn('mb-5 flex flex-wrap items-center gap-1.5', compact && 'sticky top-0 z-10 -mx-2 -mt-2 bg-sage/95 px-2 py-2 backdrop-blur')} aria-label="Sections">
        {page.sections.map(s => (
          <a key={s.id} href={`#${idOf(s)}`} onClick={e => jump(e, idOf(s))} className="rounded-full border border-ink/20 bg-white px-3 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink">
            {s.email && <Mail size={11} className="mr-1 inline -mt-0.5" />}{s.title}
          </a>
        ))}
        <button
          type="button"
          onClick={() => setOpen(allOpen ? new Set() : new Set(page.sections.map(idOf)))}
          className="ml-auto inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-ink-soft hover:text-ink"
        >
          {allOpen ? <><ChevronsDownUp size={13} /> Close all</> : <><ChevronsUpDown size={13} /> Open all</>}
        </button>
      </nav>

      <div className="space-y-3">
        {page.sections.map(s => {
          const id = idOf(s)
          const isOpen = open.has(id) || editing === s.id
          return (
            <section key={s.id} id={id} className={cn('scroll-mt-40 rounded-3xl border border-sage-line bg-white transition-shadow', isOpen ? 'shadow-sm' : 'hover:border-ink/30')}>
              <div className="flex items-start gap-3 px-6 py-4">
                <button type="button" onClick={() => toggle(id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                  <ChevronRight size={16} className={cn('mt-1 shrink-0 text-ink-faint transition-transform', isOpen && 'rotate-90')} />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 text-xl font-light tracking-tight text-ink">
                      {s.title}
                      {s.email && <Tag size="xs" tone="soft">Client email</Tag>}
                    </span>
                    {!isOpen && <span className="mt-0.5 block truncate text-sm text-ink-faint">{summaryOf(s)}</span>}
                  </span>
                </button>
                {isOpen && canEdit && editing !== s.id && (
                  <button type="button" onClick={() => setEditing(s.id)} className="mt-1 inline-flex shrink-0 items-center gap-1 text-xs text-ink-faint hover:text-ink" title="Edit this section">
                    <Pencil size={13} /> Edit
                  </button>
                )}
                {editing === s.id && (
                  <button type="button" onClick={() => setEditing(null)} className="mt-1 text-ink-faint hover:text-ink" aria-label="Stop editing"><X size={16} /></button>
                )}
              </div>
              {isOpen && (
                <div className="px-6 pb-6 pl-[3.25rem]">
                  {editing === s.id
                    ? <SectionEditor section={s} onSave={saveSection} onCancel={() => setEditing(null)} />
                    : s.email ? <EmailSection section={s} client={client} /> : <Markdown text={s.body} />}
                </div>
              )}
            </section>
          )
        })}
      </div>

      <footer className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-faint">
        {page.sources?.length > 0 && (
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            Brought across from Monday:
            {page.sources.map(([label, href]) => (
              <a key={href} href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ink">{label} <ExternalLink size={11} /></a>
            ))}
          </span>
        )}
        {page.edited && (
          <span>Edited{page.updatedBy ? ` by ${page.updatedBy}` : ''}{page.updatedAt ? ` on ${new Date(page.updatedAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.</span>
        )}
        {page.edited && canEdit && onResetPage && (
          <button
            type="button"
            onClick={() => { if (window.confirm(`Put ${page.title} back as shipped? Your edits to this page are removed.`)) onResetPage(page.key) }}
            className="inline-flex items-center gap-1 hover:text-ink"
          >
            <RotateCcw size={11} /> Put back as shipped
          </button>
        )}
      </footer>
    </div>
  )
}

import { useState } from 'react'
import { Check, Copy, ExternalLink, Mail, Pencil, RotateCcw, X } from 'lucide-react'
import { Markdown } from '../../components/Markdown'
import { Tag } from '../../components'
import { useAccess } from '../../hooks/useAccess'
import { getPlatform } from '../../lib/platform'
import { fillEmail, mailtoHref } from '../../lib/processLibrary'
import { plainText } from '../../lib/miniMarkdown'
import { cn } from '../../lib/utils'

const fieldClass = 'w-full rounded-xl border border-sage-line bg-white px-3 py-2 text-sm text-ink focus:border-pink focus:outline-none'

function filledLine(client, user) {
  const filled = [client?.name, user?.name && 'your name', 'last month'].filter(Boolean)
  const list = filled.length > 1 ? `${filled.slice(0, -1).join(', ')} and ${filled[filled.length - 1]}` : filled[0]
  return `${list} ${filled.length > 1 ? 'are' : 'is'} filled in where the email uses them.${client ? '' : ' Open it from a client to fill in their name.'} Anything else in [brackets] is yours to fill.`
}

/** A client email: the text with the fields we know filled in, Copy and Open as a draft. */
function EmailSection({ section, client }) {
  const [copied, setCopied] = useState(false)
  const user = getPlatform()?.user
  const ctx = { client, user: user?.name ? user : null }
  const subject = fillEmail(section.subject || '', ctx)
  const body = plainText(fillEmail(section.body, ctx))

  async function copy() {
    try {
      await navigator.clipboard.writeText(body)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard blocked: the text is on the page to select */ }
  }

  return (
    <div>
      {section.note && <p className="mb-3 text-sm text-ink-soft">{section.note}</p>}
      {subject && <p className="mb-2 text-xs text-ink-faint">Subject: <span className="text-ink">{subject}</span></p>}
      <div className="rounded-2xl border border-sage-line bg-cream px-4 py-3">
        <Markdown text={fillEmail(section.body, ctx)} />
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
          {filledLine(client, ctx.user)}
        </span>
      </div>
    </div>
  )
}

function SectionEditor({ section, onSave, onCancel }) {
  const [title, setTitle] = useState(section.title)
  const [subject, setSubject] = useState(section.subject || '')
  const [note, setNote] = useState(section.note || '')
  const [body, setBody] = useState(section.body)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const next = { ...section, title: title.trim() || section.title, body }
      if (section.email) { next.subject = subject; next.note = note.trim() || undefined }
      await onSave(next)
    } catch (e) {
      setError(e.message || 'Could not save')
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <input value={title} onChange={e => setTitle(e.target.value)} className={cn(fieldClass, 'font-semibold')} aria-label="Section title" />
      {section.email && (
        <>
          <input value={subject} onChange={e => setSubject(e.target.value)} className={fieldClass} placeholder="Subject" aria-label="Subject" />
          <input value={note} onChange={e => setNote(e.target.value)} className={fieldClass} placeholder="A note for whoever sends it (not copied)" aria-label="Note" />
        </>
      )}
      <textarea value={body} onChange={e => setBody(e.target.value)} rows={Math.min(30, Math.max(8, body.split('\n').length + 2))} className={cn(fieldClass, 'font-mono text-[13px] leading-relaxed')} aria-label="Section text" />
      <p className="text-xs text-ink-faint">
        ## or ### for a heading, - for a bullet, 1. for a step (steps in Set-up and onboarding become checklist items), **bold**, [link](https://…), and | pipe | tables |. Emails can say [Business name], [Your name] and [Month] (last month), which fill in.
      </p>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={saving} className="rounded-full border border-ink bg-ink px-4 py-1.5 text-sm font-medium text-white hover:bg-ink-soft disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="rounded-full border border-ink/30 bg-white px-4 py-1.5 text-sm text-ink hover:border-ink">Cancel</button>
      </div>
    </div>
  )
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
  const canEdit = realIsAdmin && !!onSavePage

  async function saveSection(next) {
    await onSavePage(page.key, { title: page.title, sections: page.sections.map(s => (s.id === next.id ? next : s)) })
    setEditing(null)
  }

  return (
    <div>
      {!compact && (
        <header className="mb-6">
          <h1 className="text-3xl font-light tracking-tight text-ink">{page.title}</h1>
          {page.summary && <p className="mt-1.5 text-sm text-ink-soft">{page.summary}</p>}
        </header>
      )}

      {/* In a sheet the pills stay at the top as you scroll; on the page the list on the left does that job */}
      <nav className={cn('mb-6 flex flex-wrap gap-1.5', compact && 'sticky top-0 z-10 -mx-2 -mt-2 bg-sage/95 px-2 py-2 backdrop-blur')} aria-label="Sections">
        {page.sections.map(s => (
          <a key={s.id} href={`#process-${page.key}-${s.id}`} className="rounded-full border border-ink/20 bg-white px-3 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink">
            {s.email && <Mail size={11} className="mr-1 inline -mt-0.5" />}{s.title}
          </a>
        ))}
      </nav>

      <div className="space-y-5">
        {page.sections.map(s => (
          <section key={s.id} id={`process-${page.key}-${s.id}`} className="scroll-mt-40 rounded-3xl border border-sage-line bg-white p-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 text-base font-semibold text-ink">
                {s.title}
                {s.email && <Tag size="xs" tone="soft">Client email</Tag>}
              </h2>
              {canEdit && editing !== s.id && (
                <button type="button" onClick={() => setEditing(s.id)} className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-ink" title="Edit this section">
                  <Pencil size={13} /> Edit
                </button>
              )}
              {editing === s.id && (
                <button type="button" onClick={() => setEditing(null)} className="text-ink-faint hover:text-ink" aria-label="Stop editing"><X size={16} /></button>
              )}
            </div>
            {editing === s.id
              ? <SectionEditor section={s} onSave={saveSection} onCancel={() => setEditing(null)} />
              : s.email ? <EmailSection section={s} client={client} /> : <Markdown text={s.body} />}
          </section>
        ))}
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

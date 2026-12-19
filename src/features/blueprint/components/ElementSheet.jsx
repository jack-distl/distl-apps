import { Link } from 'react-router-dom'
import { Trash2, ExternalLink, RotateCcw } from 'lucide-react'
import { DetailSheet, Hint } from '@/components'
import { cn } from '@/lib/utils'
import { domainById, plannerLinks } from '@/lib/blueprint'
import { EditableText, FieldEditor } from '../../sitemap/components/Editable'
import { StatusPicker, LevelPicker, NextMoveFlag, Linkified } from './Bits'
import { ServicePicker } from './ServicePicker'
import { AttachmentsEditor } from './AttachmentsEditor'
import { JourneyLog } from './JourneyLog'
import { ServiceResultsSummary } from '../../hub/ServiceResultsSummary'

function Card({ title, hint, children, className }) {
  return (
    <section className={cn('rounded-3xl border border-sage-line bg-white p-5 sm:p-6', className)}>
      {title && (
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h3 className="text-base font-medium text-ink">{title}</h3>
          {hint && <span className="text-xs text-ink-faint text-right">{hint}</span>}
        </div>
      )}
      {children}
    </section>
  )
}

function ReadField({ label, value }) {
  return (
    <div>
      <div className="text-xs text-ink-soft mb-1">{label}</div>
      {value ? <Linkified text={value} className="text-sm text-ink" /> : <p className="text-sm text-ink-faint">Nothing yet.</p>}
    </div>
  )
}

/**
 * One item, full width over the board: what the client reads on the left,
 * the team's side on the right. The column changes by dragging on the
 * board, not here. Read-only while a snapshot is being viewed.
 */
export function ElementSheet({ element: el, attachments = [], log = [], library = [], client = null, clientName, results = [], readOnly = false, nav, actions, onClose }) {
  const { updateElement, removeElement, addLink, addFile, updateAttachment, removeAttachment } = actions || {}
  const set = (fields, opts) => !readOnly && updateElement?.(el.id, fields, opts)
  const links = plannerLinks(el, client)
  const libDefault = el.library_id ? library.find(l => l.id === el.library_id) : null
  const history = log.filter(l => l.element_id === el.id)
  const whyLabel = clientName ? `Why it matters for ${clientName}` : 'Why it matters'
  const domain = domainById(el.domain)

  return (
    <DetailSheet
      onClose={onClose}
      backLabel="Back to Blueprint"
      title={[clientName, domain?.name].filter(Boolean).join(' · ')}
      nav={nav}
      label={el.title}
    >
      {/* Heading */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-faint">
          <span>{domain?.name}</span>
        </div>
        <h2 className="mt-2 text-3xl font-light leading-tight tracking-tight text-ink sm:text-4xl">
          <EditableText value={el.title} onChange={v => v && set({ title: v })} disabled={readOnly} placeholder="Outcome headline" />
        </h2>
        <ServicePicker value={el.service} onChange={v => set({ service: v }, { immediate: true })} disabled={readOnly} className="mt-3" />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <StatusPicker value={el.status} onChange={v => set({ status: v }, { immediate: true })} disabled={readOnly} />
          <NextMoveFlag on={!!el.next_up} onToggle={() => set({ next_up: !el.next_up }, { immediate: true })} readOnly={readOnly} size={12} className="px-3 py-1 text-xs" />
        </div>
        {readOnly && <p className="mt-3 text-sm text-ink-faint">Viewing a snapshot. Switch to the live board to edit.</p>}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* What the client reads */}
        <div className="space-y-6 lg:col-span-2">
          <Card title="What the client reads" hint="Plain language. No dollar figures.">
            {readOnly ? (
              <div className="space-y-5">
                <ReadField label="What it is" value={el.what} />
                <ReadField label={whyLabel} value={el.why} />
                <ReadField label="What it includes" value={el.includes} />
              </div>
            ) : (
              <div className="space-y-5">
                <FieldEditor label="What it is" value={el.what} onChange={v => set({ what: v })} rows={2} placeholder="One or two sentences." />
                <FieldEditor label={whyLabel} value={el.why} onChange={v => set({ why: v })} rows={3} placeholder="Why this, for this business, now." />
                <FieldEditor label="What it includes" value={el.includes} onChange={v => set({ includes: v })} rows={2} placeholder="The inclusions, as a sentence." />
              </div>
            )}
          </Card>

          <Card title="Attachments" hint="Links, images, PDFs">
            <AttachmentsEditor
              attachments={attachments}
              readOnly={readOnly}
              onAddLink={fields => addLink?.(el.id, fields)}
              onAddFile={file => addFile?.(el.id, file)}
              onUpdate={updateAttachment}
              onRemove={removeAttachment}
            />
          </Card>
        </div>

        {/* How we run it */}
        <div className="space-y-6">
          <Card title="For the team" hint="Never shown to the client">
            <div className="text-xs text-ink-soft mb-1 inline-flex items-center gap-1">Impact <Hint size={11}>Optional. How much this moves the client toward their goal, for the team's own ordering. The client never sees it.</Hint></div>
            <LevelPicker value={el.impact} onChange={v => set({ impact: v }, { immediate: true })} disabled={readOnly} />
          </Card>

          {(links.length > 0 || results.length > 0) && (
            <Card title="Zoom in" hint="The results so far, and the plan behind this item">
              <ServiceResultsSummary services={results} client={client} className="mb-4" />
              <div className="flex flex-wrap gap-1.5">
                {links.map(l => (
                  <Link key={l.id} to={l.href} className="inline-flex items-center gap-1 rounded-full border border-sage-line px-3 py-1.5 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink">
                    {l.label} <ExternalLink size={11} />
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {history.length > 0 && (
            <Card title="History">
              <JourneyLog log={history} newestFirst className="text-sm" />
            </Card>
          )}

          {!readOnly && (
            <Card>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <p className="text-xs text-ink-faint">Drag the item on the board to reorder it, or into another column to move it.</p>
                {libDefault && (
                  <button
                    type="button"
                    onClick={() => set({ ...(libDefault.title ? { title: libDefault.title } : {}), what: libDefault.what, why: libDefault.why, includes: libDefault.includes })}
                    className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-ink"
                    title="Replace the headline and text with the library's current wording"
                  >
                    <RotateCcw size={11} /> Reset to library wording
                  </button>
                )}
                <button type="button" onClick={() => removeElement?.(el.id)} className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700 sm:ml-auto"><Trash2 size={12} /> Remove from board</button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </DetailSheet>
  )
}

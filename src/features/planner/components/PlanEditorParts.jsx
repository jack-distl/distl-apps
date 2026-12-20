// Small building blocks for the Service Planner's internal editor.
import { useRef, useState } from 'react'
import { ExternalLink, ImagePlus, FileText, Loader2, AlertTriangle, Trash2 } from 'lucide-react'
import { Hint, SortableList, SortableItem, DragHandle } from '../../../components'
import { Fold } from '../../../components/Fold'
import { Badge } from '../../../components/ui/badge'
import { PLAN_RESULTS, VISUAL_ACCEPT, formatMetric, optionLabel } from '../../../lib/servicePlanner'
import { cn } from '../../../lib/utils'

export const inputCls = 'w-full px-3 py-1.5 text-sm text-ink border border-sage-line rounded-xl bg-white placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'
export const smallInputCls = 'px-2 py-1 text-sm text-ink border border-sage-line rounded-xl bg-white placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'

export function ResultPicker({ value, suggested, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {PLAN_RESULTS.map(r => (
        <button
          key={r.id}
          type="button"
          onClick={() => onChange(r.id)}
          className={cn('px-2.5 py-1 text-xs rounded-full border transition-colors', value === r.id ? cn(r.color, 'border-transparent font-medium') : 'border-sage-line text-ink-soft hover:border-ink hover:text-ink')}
        >
          {r.label}
        </button>
      ))}
      {suggested && suggested !== value && suggested !== 'pending' && (
        <span className="text-xs text-ink-faint ml-1">Metrics suggest: {optionLabel(PLAN_RESULTS, suggested)}</span>
      )}
    </div>
  )
}

export { Badge, formatMetric }

// ─── Visuals ─────────────────────────────────────────────────

/**
 * The screenshots on a plan: the ads, the posts, the emails. Drag any
 * number of images (or PDFs) onto the box and they are uploaded and shown
 * to the client as a gallery, in this order, each with a caption. `onAdd`
 * takes a list of Files and may throw with the server's reason.
 */
export function VisualsEditor({ attachments = [], onAdd, onChange, onRemove }) {
  const inputRef = useRef(null)
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState(null)
  const list = [...attachments].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const update = (id, patch) => onChange(list.map(a => a.id === id ? { ...a, ...patch } : a))

  async function addFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean)
    if (!files.length) return
    setError(null)
    setBusy(files.length)
    try { await onAdd(files) }
    catch (err) { setError(err?.message || 'The upload did not work.') }
    finally { setBusy(0) }
  }

  return (
    <Fold
      kicker="What it looks like"
      title="Visuals"
      hint="Screenshots of the ads, the posts, the emails, the landing pages. They show on the client view as a gallery, in this order, with the caption the client reads underneath. Images are saved small, a PDF as one image per page (up to 10). Uploaded files are public."
      summary={list.length ? `${list.length} screenshot${list.length === 1 ? '' : 's'}` : 'None yet'}
      openLabel={list.length ? 'Show and add visuals' : 'Add visuals'}
      closeLabel="Hide visuals"
      peek={list.length > 0 && (
        <div className="flex gap-2 overflow-hidden">
          {list.slice(0, 8).map(a => (
            <div key={a.id} className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-sage-light">
              {a.kind === 'file' && String(a.mime || '').startsWith('image/')
                ? <img src={a.thumb_url || a.url} alt={a.title || ''} className="h-full w-full object-cover object-top" />
                : <div className="flex h-full items-center justify-center text-ink-faint"><FileText size={18} /></div>}
            </div>
          ))}
        </div>
      )}
    >
      {list.length > 0 && (
        <SortableList ids={list.map(a => a.id)} strategy="grid" onReorder={ids => onChange(ids.map(id => list.find(a => a.id === id)))}>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 mb-4">
            {list.map(a => {
              const image = a.kind === 'file' && String(a.mime || '').startsWith('image/')
              return (
                <SortableItem key={a.id} id={a.id} className="group rounded-2xl border border-sage-line bg-white p-2">
                  {({ handle }) => (<>
                    <div className="relative overflow-hidden rounded-xl bg-sage-light">
                      {image ? (
                        <img src={a.thumb_url || a.url} alt="" className="aspect-[4/3] w-full object-cover object-top" />
                      ) : (
                        <a href={a.url} target="_blank" rel="noopener noreferrer" className="flex aspect-[4/3] w-full items-center justify-center text-ink-faint" title="Open"><FileText size={28} /></a>
                      )}
                      <div className="absolute left-1.5 top-1.5 rounded-full bg-white/90 p-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <DragHandle {...handle} size={13} />
                      </div>
                      <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink-soft hover:text-ink" title="Open"><ExternalLink size={13} /></a>
                        <button type="button" onClick={() => onRemove(a.id)} className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink-soft hover:text-red-600" title="Remove" aria-label="Remove visual"><Trash2 size={13} /></button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={a.title || ''}
                      placeholder="Caption for the client"
                      onChange={e => update(a.id, { title: e.target.value })}
                      className="mt-2 w-full border-b border-transparent bg-transparent px-1 py-1 text-sm text-ink placeholder:text-ink-faint hover:border-sage-line focus:border-ink focus:outline-none"
                    />
                  </>)}
                </SortableItem>
              )
            })}
          </div>
        </SortableList>
      )}
      <div
        onDragOver={e => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files) }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
        className={cn(
          'flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-4 transition-colors',
          error ? 'border-red-200 bg-red-50/40' : 'border-sage-deep bg-white hover:border-ink',
          over && 'border-ink bg-sage-light'
        )}
      >
        <div className={cn('shrink-0', error ? 'text-red-600' : 'text-ink-soft')}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : error ? <AlertTriangle size={18} /> : <ImagePlus size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{busy ? `Uploading ${busy} file${busy === 1 ? '' : 's'}…` : list.length ? 'Drop more screenshots here' : 'Drop the screenshots here'}</p>
          <p className="text-xs text-ink-soft">{error || 'Images or PDFs, up to 10 MB each. Several at once is fine.'}</p>
        </div>
        <span className="shrink-0 text-xs font-medium text-pink">Browse</span>
        <input ref={inputRef} type="file" multiple accept={VISUAL_ACCEPT} className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
      </div>
    </Fold>
  )
}

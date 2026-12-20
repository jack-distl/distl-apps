import { useState } from 'react'
import { ExternalLink, FileText, Link2, Plus, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FileDrop } from '../../sitemap/components/FileDrop'
import { EditableText } from '../../sitemap/components/Editable'

const ACCEPT = '.jpg,.jpeg,.png,.gif,.webp,.pdf,image/jpeg,image/png,image/gif,image/webp,application/pdf'

function isImage(a) {
  return a.kind === 'file' && (a.mime || '').startsWith('image/')
}

/** One attachment: a thumbnail or icon, an editable title, open and remove. */
export function AttachmentRow({ attachment: a, readOnly, onUpdate, onRemove }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-sage-line bg-white p-2 group">
      <a href={a.url} target="_blank" rel="noopener noreferrer" className="shrink-0" title="Open">
        {isImage(a) && (a.thumb_url || a.url) ? (
          <img src={a.thumb_url || a.url} alt="" className="w-12 h-12 rounded-lg object-cover bg-sage" />
        ) : (
          <span className="w-12 h-12 rounded-lg bg-sage-light flex items-center justify-center text-ink-faint">
            {a.kind === 'file' ? <FileText size={18} /> : <Link2 size={18} />}
          </span>
        )}
      </a>
      <div className="flex-1 min-w-0">
        {readOnly || !onUpdate ? (
          <p className="text-sm font-medium text-ink truncate">{a.title || a.url}</p>
        ) : (
          <EditableText value={a.title || ''} onChange={v => onUpdate(a.id, { title: v })} placeholder="Give it a name" className="text-sm font-medium text-ink block truncate" />
        )}
        <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-xs text-ink-faint transition-colors hover:text-ink truncate block">
          {a.kind === 'file' ? `${(a.mime || 'file').replace('application/', '').replace('image/', '').toUpperCase()}${a.size ? ` · ${Math.max(1, Math.round(a.size / 1024))} KB` : ''}` : a.url.replace(/^https?:\/\//, '')}
        </a>
      </div>
      <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-sage-deep transition-colors hover:text-ink shrink-0" title="Open"><ExternalLink size={14} /></a>
      {!readOnly && onRemove && (
        <button type="button" onClick={() => onRemove(a.id)} className="text-sage-deep hover:text-red-600 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" title="Remove"><Trash2 size={14} /></button>
      )}
    </li>
  )
}

/**
 * Links and files on one element. Links are typed in; files (images and
 * PDFs) go through the plugin's upload route. `onAddFile` may throw with the
 * server's reason, which is shown under the drop zone.
 */
export function AttachmentsEditor({ attachments = [], readOnly = false, onAddLink, onAddFile, onUpdate, onRemove }) {
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const list = [...attachments].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))

  async function submitLink(e) {
    e.preventDefault()
    let href = url.trim()
    if (!href) return
    if (!/^https?:\/\//i.test(href)) href = `https://${href}`
    await onAddLink?.({ title: title.trim(), url: href })
    setTitle(''); setUrl(''); setAdding(false)
  }

  async function handleFile(file) {
    setBusy(true); setError(null)
    try { await onAddFile?.(file) }
    catch (err) { setError(err?.message || 'The upload did not work.') }
    finally { setBusy(false) }
  }

  return (
    <div>
      {list.length > 0 ? (
        <ul className="space-y-1.5">
          {list.map(a => <AttachmentRow key={a.id} attachment={a} readOnly={readOnly} onUpdate={onUpdate} onRemove={onRemove} />)}
        </ul>
      ) : (
        <p className="text-xs text-ink-faint">{readOnly ? 'Nothing attached.' : 'Links to examples, references or inspiration, and images or PDFs.'}</p>
      )}

      {!readOnly && (
        <div className="mt-3 space-y-2">
          {adding ? (
            <form onSubmit={submitLink} className="rounded-xl border border-sage-line bg-white p-3 space-y-2">
              <input
                autoFocus
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder="https://"
                className="w-full rounded-xl border border-sage-line bg-white px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30"
              />
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="What is it? (optional)"
                className="w-full rounded-xl border border-sage-line bg-white px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setAdding(false); setUrl(''); setTitle('') }} className="inline-flex h-8 items-center rounded-full px-2.5 text-xs text-ink-soft transition-colors hover:text-ink"><X size={12} className="inline mr-1" />Cancel</button>
                <button type="submit" disabled={!url.trim()} className="inline-flex h-8 items-center rounded-full bg-ink px-3 text-xs font-medium text-white transition-colors hover:bg-ink/80 disabled:opacity-40">Add link</button>
              </div>
            </form>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-xs font-medium text-pink hover:text-pink-dark">
              <Plus size={12} /> Add a link
            </button>
          )}
          <FileDrop
            label="Upload an image or PDF"
            description="Saved as small images (a PDF becomes one per page, up to 10). Anything uploaded here is a public file."
            accept={ACCEPT}
            busy={busy}
            error={error}
            onFile={handleFile}
            onClear={() => setError(null)}
          />
        </div>
      )}
    </div>
  )
}

export { isImage }

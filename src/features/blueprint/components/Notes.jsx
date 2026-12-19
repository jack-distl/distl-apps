import { useState } from 'react'
import { Pencil, Trash2, Eye, EyeOff } from 'lucide-react'
import { UndoToast } from '@/components'
import { cn } from '@/lib/utils'
import { shortDate } from '@/lib/blueprint'

const areaCls = 'w-full resize-y rounded-xl border border-sage-line bg-white px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'
const actionCls = 'inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] text-ink-soft transition-colors hover:bg-white hover:text-ink'

/** "3 hours ago", "yesterday", then a date. */
function when(iso) {
  const d = new Date(iso)
  const ms = Date.now() - d.getTime()
  if (Number.isNaN(ms)) return ''
  const min = Math.round(ms / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const days = Math.round(h / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return shortDate(iso)
}

function NoteEditor({ initial = '', placeholder, submitLabel, onSubmit, onCancel, autoFocus, withClientToggle = false }) {
  const [text, setText] = useState(initial)
  const [client, setClient] = useState(false)
  const submit = () => {
    if (!text.trim()) return
    onSubmit(text, { client })
    if (!initial) { setText(''); setClient(false) }
  }
  return (
    <div>
      <textarea
        rows={initial ? 3 : 2}
        value={text}
        autoFocus={autoFocus}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit() } if (e.key === 'Escape' && onCancel) { e.stopPropagation(); onCancel() } }}
        placeholder={placeholder}
        className={areaCls}
      />
      <div className="mt-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
        {withClientToggle && (
          <label className="mr-auto inline-flex cursor-pointer items-center gap-2 text-xs text-ink-soft">
            <input type="checkbox" checked={client} onChange={e => setClient(e.target.checked)} className="accent-pink" />
            Client can read this
          </label>
        )}
        {!withClientToggle && <span className="mr-auto text-[11px] text-ink-faint">Ctrl or ⌘ + Enter to save</span>}
        {onCancel && <button type="button" onClick={onCancel} className="text-xs text-ink-faint hover:text-ink">Cancel</button>}
        <button type="button" onClick={submit} disabled={!text.trim()} className="inline-flex h-8 items-center rounded-full bg-ink px-3.5 text-xs font-medium text-white transition-colors hover:bg-ink/80 disabled:opacity-40">{submitLabel}</button>
      </div>
    </div>
  )
}

/**
 * The board's notes, one list: the team's notes and the ones the client can
 * read (they appear in the client's journey), newest first, each marked.
 * New notes are team only unless "Client can read this" is ticked; any note
 * can be moved between the two, edited, or deleted with an undo.
 */
export function Notes({ notes = [], readOnly = false, onAdd, onUpdate, onRemove, onSetClient, className }) {
  const [editing, setEditing] = useState(null)
  const [undo, setUndo] = useState(null)

  const remove = (note) => {
    const restore = onRemove?.(note)
    if (restore) setUndo({ note, restore })
  }

  return (
    <div className={className}>
      {!readOnly && (
        <NoteEditor
          withClientToggle
          placeholder="A note: a budget conversation, who decides, what we agreed, an idea for later."
          submitLabel="Save note"
          onSubmit={(text, opts) => onAdd?.(text, opts)}
        />
      )}
      {notes.length === 0 ? (
        <p className={cn('text-sm text-ink-faint', !readOnly && 'mt-3')}>No notes yet.</p>
      ) : (
        <ul className={cn('space-y-2', !readOnly && 'mt-4')}>
          {notes.map(n => (
            <li key={n.id} className={cn('rounded-2xl border px-3.5 py-3', n.client ? 'border-pink/30 bg-pink-50/40' : 'border-sage-line bg-sage-light')}>
              {editing === n.id ? (
                <NoteEditor initial={n.body} submitLabel="Save" autoFocus onSubmit={text => { onUpdate?.(n, text); setEditing(null) }} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{n.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-faint">
                    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium', n.client ? 'border-pink/40 text-pink' : 'border-sage-line text-ink-soft')}>
                      {n.client ? <Eye size={10} /> : <EyeOff size={10} />}
                      {n.client ? 'Client can read' : 'Team only'}
                    </span>
                    <span className="font-medium text-ink-soft">{n.actor_name || 'Someone'}</span>
                    <span title={n.created_at}>{when(n.created_at)}</span>
                    {n.updated_at && n.created_at && new Date(n.updated_at) - new Date(n.created_at) > 60000 && <span>· edited</span>}
                    {!readOnly && (
                      <span className="ml-auto flex flex-wrap items-center gap-0.5">
                        <button type="button" onClick={() => onSetClient?.(n, !n.client)} className={actionCls} title={n.client ? 'Take it out of the client view' : 'Show it in the client view'}>
                          {n.client ? <><EyeOff size={11} /> Make team only</> : <><Eye size={11} /> Let the client read it</>}
                        </button>
                        <button type="button" onClick={() => setEditing(n.id)} className={actionCls} aria-label="Edit note"><Pencil size={11} /> Edit</button>
                        <button type="button" onClick={() => remove(n)} className={cn(actionCls, 'hover:text-red-600')} aria-label="Delete note"><Trash2 size={11} /> Delete</button>
                      </span>
                    )}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {undo && (
        <UndoToast
          message="Note deleted"
          onUndo={() => { undo.restore(); setUndo(null) }}
          onDismiss={() => setUndo(null)}
          duration={5500}
        />
      )}
    </div>
  )
}

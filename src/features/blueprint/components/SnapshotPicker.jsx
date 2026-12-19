import { useState } from 'react'
import { Camera, Trash2, ChevronDown } from 'lucide-react'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { Modal, ConfirmDialog } from '@/components'
import { shortDate, suggestedSnapshotLabel } from '@/lib/blueprint'

// Pills like the plan periods: oldest on the left, the live board on the
// right. Past five, the older snapshots fold into a See more menu.
const MAX_PILLS = 5
const pillClass = active => cn(
  'inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pink/40',
  active ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
)
const snapshotTitle = s => `${shortDate(s.created_at)}${s.element_count ? ` · ${s.element_count} item${Number(s.element_count) === 1 ? '' : 's'}` : ''}`

/**
 * Live board or a saved snapshot. Saving asks for a label, suggesting
 * "Proposal, Sep 2026" while the client is a prospect and "Review, Sep 2026"
 * after. Viewing a snapshot makes the board read-only; the caller decides.
 */
export function SnapshotPicker({ snapshots = [], value = 'live', onChange, onSave, onDelete, canSave = true, prospect = false }) {
  const [saving, setSaving] = useState(false)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(null)

  const suggested = () => suggestedSnapshotLabel(prospect)

  async function save(e) {
    e?.preventDefault()
    setBusy(true)
    try {
      const snap = await onSave?.(label.trim() || suggested())
      setSaving(false); setLabel('')
      if (snap?.id) onChange?.(snap.id)
    } finally { setBusy(false) }
  }

  return (
    <div className="flex items-center gap-2">
      {snapshots.length > 0 && <SnapshotPills snapshots={snapshots} value={value} onChange={onChange} />}
      {value !== 'live' && onDelete && (
        <button type="button" onClick={() => setConfirm(snapshots.find(s => s.id === value) || null)} className="text-ink-faint transition-colors hover:text-red-600" title="Delete this snapshot"><Trash2 size={15} /></button>
      )}
      {canSave && value === 'live' && (
        <button type="button" onClick={() => { setLabel(suggested()); setSaving(true) }} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-sage-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-ink" title="Freeze the board as it is now, to come back to at the next review">
          <Camera size={15} /> Save snapshot
        </button>
      )}

      <Modal open={saving} onClose={() => setSaving(false)} title="Save a snapshot" description="Freezes the board as it is right now. Name it after the moment: the proposal, a quarterly review, the day something went live.">
        <form onSubmit={save} className="space-y-4">
          <input
            autoFocus
            value={label}
            onChange={e => setLabel(e.target.value)}
            placeholder={suggested()}
            className="w-full rounded-xl border border-sage-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSaving(false)} className="inline-flex h-9 items-center rounded-full px-3 text-sm text-ink-soft transition-colors hover:text-ink">Cancel</button>
            <button type="submit" disabled={busy} className="inline-flex h-9 items-center rounded-full bg-pink px-4 text-sm font-medium text-white transition-colors hover:bg-pink-dark disabled:opacity-40">{busy ? 'Saving…' : 'Save snapshot'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => { if (confirm) { onDelete(confirm.id); onChange?.('live') } }}
        title={`Delete "${confirm?.label}"?`}
        message="The snapshot is removed for good. The live board and the journey are not affected."
      />
    </div>
  )
}

function SnapshotPills({ snapshots, value, onChange }) {
  const ordered = [...snapshots].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
  const folded = ordered.length + 1 > MAX_PILLS ? ordered.slice(0, ordered.length - (MAX_PILLS - 1)) : []
  const shown = ordered.slice(folded.length)
  const foldedActive = folded.find(s => s.id === value)
  return (
    <div role="tablist" aria-label="Snapshots" className="inline-flex flex-wrap items-center gap-1 rounded-full border border-sage-line bg-white p-1">
      {folded.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={pillClass(!!foldedActive)} title="Older snapshots">
              {foldedActive ? foldedActive.label : 'See more'} <ChevronDown size={14} className="opacity-70" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {[...folded].reverse().map(s => (
              <DropdownMenuItem key={s.id} onClick={() => onChange?.(s.id)}>
                {s.label} <span className="ml-1.5 text-ink-faint">· {snapshotTitle(s)}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {shown.map(s => (
        <button key={s.id} type="button" role="tab" aria-selected={s.id === value} onClick={() => onChange?.(s.id)} className={pillClass(s.id === value)} title={snapshotTitle(s)}>
          {s.label}
        </button>
      ))}
      <button type="button" role="tab" aria-selected={value === 'live'} onClick={() => onChange?.('live')} className={pillClass(value === 'live')} title="The board as it is now">
        Live board
      </button>
    </div>
  )
}

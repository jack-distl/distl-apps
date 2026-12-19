import { useState } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { Modal, ConfirmDialog } from '@/components'
import { shortDate, suggestedSnapshotLabel } from '@/lib/blueprint'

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
      {snapshots.length > 0 && (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="h-9 w-auto min-w-[11rem] bg-white text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="live">Live board</SelectItem>
            {snapshots.map(s => (
              <SelectItem key={s.id} value={s.id}>
                {s.label} <span className="text-ink-faint">· {shortDate(s.created_at)}{s.element_count ? ` · ${s.element_count} item${Number(s.element_count) === 1 ? '' : 's'}` : ''}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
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

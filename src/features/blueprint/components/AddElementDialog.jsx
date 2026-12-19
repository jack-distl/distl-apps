import { useMemo, useState } from 'react'
import { Search, Plus, Check } from 'lucide-react'
import { Modal } from '@/components'
import { cn } from '@/lib/utils'
import { domainById, serviceLine } from '@/lib/blueprint'

/**
 * Add to one column: tick any library items not yet on the board (this
 * column first, the rest below), or write a bespoke one.
 */
export function AddElementDialog({ open, domain, library = [], existingLibraryIds = [], onClose, onAddLibrary, onAddBespoke }) {
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState(() => new Set())
  const [bespoke, setBespoke] = useState('')
  const [saving, setSaving] = useState(false)

  const column = domainById(domain)
  const existing = new Set(existingLibraryIds)
  const q = search.trim().toLowerCase()

  const available = useMemo(() => {
    const list = library.filter(e => !existing.has(e.id) && (!q || `${e.title} ${serviceLine(e)} ${e.what}`.toLowerCase().includes(q)))
    const here = list.filter(e => e.domain === domain)
    const elsewhere = list.filter(e => e.domain !== domain)
    return { here, elsewhere }
  }, [library, existing, domain, q])

  function toggle(id) {
    setPicked(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }

  async function submit() {
    setSaving(true)
    try {
      const items = library.filter(e => picked.has(e.id))
      if (items.length) await onAddLibrary?.(items)
      if (bespoke.trim()) await onAddBespoke?.(bespoke.trim())
      reset(); onClose?.()
    } finally { setSaving(false) }
  }

  function reset() { setSearch(''); setPicked(new Set()); setBespoke('') }

  const Row = ({ e }) => {
    const on = picked.has(e.id)
    return (
      <button
        type="button"
        onClick={() => toggle(e.id)}
        className={cn('w-full text-left rounded-xl border bg-white p-2.5 transition-colors flex items-start gap-3', on ? 'border-pink' : 'border-sage-line hover:border-ink')}
      >
        <span className={cn('mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0', on ? 'bg-pink border-pink text-white' : 'border-sage-deep')}>{on && <Check size={11} />}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium text-ink">{e.title}</span>
          {serviceLine(e) && <span className="block text-xs text-pink mt-0.5">{serviceLine(e)}</span>}
          {e.domain !== domain && <span className="block text-xs text-ink-faint mt-0.5">Usually under {domainById(e.domain)?.name}</span>}
        </span>
      </button>
    )
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose?.() }} title={`Add to ${column?.name || 'the board'}`} description={column?.line}>
      <div className="space-y-4">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search the library"
            className="w-full rounded-xl border border-sage-line bg-white pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30"
          />
        </div>

        <div className="max-h-[40vh] overflow-y-auto space-y-1.5 pr-1">
          {available.here.length === 0 && available.elsewhere.length === 0 && (
            <p className="text-sm text-ink-faint py-4 text-center">{q ? 'Nothing in the library matches.' : 'Everything in the library is already on this board.'}</p>
          )}
          {available.here.map(e => <Row key={e.id} e={e} />)}
          {available.elsewhere.length > 0 && (
            <>
              <p className="text-sm font-medium text-ink pt-2">From other columns</p>
              {available.elsewhere.map(e => <Row key={e.id} e={e} />)}
            </>
          )}
        </div>

        <div className="border-t border-sage-line pt-4">
          <p className="text-sm font-medium text-ink mb-1.5">Or add something bespoke</p>
          <div className="flex gap-2">
            <input
              value={bespoke}
              onChange={e => setBespoke(e.target.value)}
              placeholder="An outcome the client cares about, e.g. A showroom people talk about"
              className="flex-1 rounded-xl border border-sage-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30"
            />
          </div>
          <p className="text-xs text-ink-faint mt-1">A bespoke item lives on this board only. Add it to the library too if other clients will need it.</p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-ink-faint">
            {picked.size > 0 ? `${picked.size} selected` : ''}
            {picked.size > 0 && bespoke.trim() ? ' + ' : ''}
            {bespoke.trim() ? 'one bespoke' : ''}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={() => { reset(); onClose?.() }} className="inline-flex h-9 items-center rounded-full px-3 text-sm text-ink-soft transition-colors hover:text-ink">Cancel</button>
            <button type="button" onClick={submit} disabled={saving || (!picked.size && !bespoke.trim())} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-pink px-4 text-sm font-medium text-white transition-colors hover:bg-pink-dark disabled:opacity-40">
              <Plus size={14} /> {saving ? 'Adding…' : 'Add to board'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}


import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, ExternalLink, Eye, EyeOff, Lock, Loader2, Plus, Trash2 } from 'lucide-react'
import { Hint, Tag, SortableList, SortableItem, DragHandle } from '../../components'
import { cn } from '../../lib/utils'
import { getPlatform } from '../../lib/platform'
import { LIST_GROUPS, LISTS, buildOverride, canEditSettings, listDefaults, mergeList, overrides, saveList } from '../../lib/optionLists'
// Imported for their lists: each registers its defaults with resolveList().
import '../../lib/blueprint'
import '../../lib/taskLibrary'
import '../../lib/sitemap/tree'
import '../../lib/sitemap/defaults'
import '../../lib/servicePlanner'
import '../../lib/retainers'

const inputCls = 'w-full rounded-xl border border-sage-line bg-white px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30 disabled:bg-sage-light disabled:text-ink-soft'

const MODE_TAG = {
  full: { label: 'Add, rename, reorder, hide', tone: 'soft' },
  labels: { label: 'Rename only', tone: 'soft' },
  editor: { label: 'Own editor', tone: 'soft' },
}

const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40)

function ListCard({ list, canEdit, startEditing = false, onCancel }) {
  const defaults = listDefaults(list.id) || []
  const saved = overrides()[list.id]
  const current = useMemo(() => mergeList(defaults, saved, list.mode, list.fields), [defaults, saved, list])
  const [open, setOpen] = useState(startEditing)
  const [draft, setDraft] = useState(() => (startEditing ? current.map(r => ({ ...r })) : null))
  const [newName, setNewName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const rows = draft || current
  const editing = !!draft
  const defaultKeys = new Set(defaults.map(d => d.key))
  const firstField = list.fields[0]?.key

  const start = () => { setDraft(current.map(r => ({ ...r }))); setOpen(true); setError(null) }
  const cancel = () => { setDraft(null); setError(null); setNewName(''); onCancel?.() }
  const setField = (key, field, value) => setDraft(d => d.map(r => (r.key === key ? { ...r, [field]: value } : r)))
  const reorder = keys => setDraft(d => keys.map(k => d.find(x => x.key === k)).filter(Boolean))
  const add = () => {
    const name = newName.trim()
    if (!name) return
    let key = slug(name) || 'item'
    const taken = new Set(draft.map(r => r.key))
    for (let n = 2; taken.has(key); n++) key = `${slug(name).slice(0, 36)}_${n}`
    const blank = Object.fromEntries(list.fields.map(f => [f.key, f.type === 'choice' ? '' : '']))
    setDraft(d => [...d, { ...blank, key, [firstField]: name, added: true }])
    setNewName('')
  }

  async function save(value) {
    setBusy(true)
    setError(null)
    try {
      await saveList(list.id, value)
      window.location.reload()
    } catch (err) {
      setError(err?.message || 'Could not save.')
      setBusy(false)
    }
  }

  const missingName = editing && rows.some(r => !String(r[firstField] ?? '').trim())

  return (
    <section className={cn('rounded-2xl border bg-white transition-colors', editing ? 'border-ink' : 'border-sage-line')}>
      <button type="button" onClick={() => !editing && setOpen(o => !o)} className="flex w-full items-start gap-3 px-5 py-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-medium text-ink">{list.title}</h3>
            <Tag tone={MODE_TAG[list.mode].tone} size="xs">{MODE_TAG[list.mode].label}</Tag>
          </div>
          {list.description && <p className="mt-1 text-xs leading-relaxed text-ink-soft max-w-3xl">{list.description}</p>}
          {!open && list.fields && (
            <p className="mt-1.5 truncate text-xs text-ink-faint">{current.filter(r => !r.hidden).map(r => r[firstField]).join(' · ')}</p>
          )}
        </div>
        {!editing && (open ? <ChevronUp size={16} className="mt-0.5 shrink-0 text-ink-faint" /> : <ChevronDown size={16} className="mt-0.5 shrink-0 text-ink-faint" />)}
      </button>

      {open && (
        <div className="border-t border-sage-line px-5 py-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-faint">
                  {list.mode === 'full' && editing && <th className="w-8 pb-2 font-normal" />}
                  {list.fields.map(f => <th key={f.key} className="pb-2 pr-3 font-normal">{f.label}</th>)}
                  {list.mode === 'full' && <th className="w-20 pb-2 font-normal" />}
                </tr>
              </thead>
              <SortableList ids={rows.map(r => r.key)} onReorder={reorder} disabled={!(list.mode === 'full' && editing)}>
              <tbody>
                {rows.map(r => (
                  <SortableItem key={r.key} id={r.key} as="tr" disabled={!(list.mode === 'full' && editing)} className={cn('border-t border-sage-line/70 align-top bg-white', r.hidden && 'opacity-50')}>
                    {({ handle }) => (<>
                    {list.mode === 'full' && editing && (
                      <td className="py-2 pr-2">
                        <DragHandle {...handle} className="h-7 w-7" />
                      </td>
                    )}
                    {list.fields.map(f => (
                      <td key={f.key} className="py-2 pr-3">
                        {!editing ? (
                          <span className={cn(f.key === firstField ? 'text-ink' : 'text-ink-soft')}>
                            {f.type === 'choice' ? (f.choices.find(c => c.value === (r[f.key] || ''))?.label || '—') : (r[f.key] || <span className="text-ink-faint">—</span>)}
                          </span>
                        ) : f.type === 'choice' ? (
                          <select value={r[f.key] || ''} onChange={e => setField(r.key, f.key, e.target.value)} className={inputCls}>
                            {f.choices.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                          </select>
                        ) : f.type === 'long' ? (
                          <textarea rows={2} value={r[f.key] || ''} onChange={e => setField(r.key, f.key, e.target.value)} maxLength={400} className={cn(inputCls, 'resize-y')} />
                        ) : (
                          <input value={r[f.key] || ''} onChange={e => setField(r.key, f.key, e.target.value)} maxLength={120} className={inputCls} />
                        )}
                        {f.key === firstField && <div className="mt-0.5 text-[10px] text-ink-faint">{r.key}</div>}
                      </td>
                    ))}
                    {list.mode === 'full' && (
                      <td className="py-2 text-right whitespace-nowrap">
                        {editing && (defaultKeys.has(r.key) || !r.added ? (
                          <button type="button" onClick={() => setField(r.key, 'hidden', !r.hidden)} className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-ink" title={r.hidden ? 'Offer it again' : 'Stop offering it. Records that already have it keep their label.'}>
                            {r.hidden ? <><Eye size={12} /> Show</> : <><EyeOff size={12} /> Hide</>}
                          </button>
                        ) : (
                          <button type="button" onClick={() => setDraft(d => d.filter(x => x.key !== r.key))} className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"><Trash2 size={12} /> Remove</button>
                        ))}
                        {!editing && r.hidden && <span className="text-xs text-ink-faint">Hidden</span>}
                      </td>
                    )}
                    </>)}
                  </SortableItem>
                ))}
              </tbody>
              </SortableList>
            </table>
          </div>

          {editing && list.mode === 'full' && (
            <div className="mt-3 flex items-center gap-2">
              <input value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} placeholder="Add one: its name" className={cn(inputCls, 'max-w-xs')} />
              <button type="button" onClick={add} disabled={!newName.trim()} className="inline-flex h-8 items-center gap-1 rounded-full border border-sage-line px-3 text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-40"><Plus size={12} /> Add</button>
            </div>
          )}

          {error && <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {!canEdit ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-faint"><Lock size={12} /> Ask a Distl Admin to change this list.</span>
            ) : editing ? (
              <>
                <button type="button" disabled={busy || missingName} onClick={() => save(buildOverride(list, defaults, draft))} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-ink/80 disabled:opacity-40">
                  {busy && <Loader2 size={14} className="animate-spin" />} Save
                </button>
                <button type="button" onClick={cancel} disabled={busy} className="text-sm text-ink-soft hover:text-ink">Cancel</button>
                {missingName && <span className="text-xs text-red-600">Every entry needs a name.</span>}
                <span className="ml-auto text-xs text-ink-faint">It changes everywhere, for everyone.</span>
              </>
            ) : (
              <button type="button" onClick={start} className="inline-flex h-9 items-center rounded-full border border-sage-line px-4 text-sm font-medium text-ink transition-colors hover:border-ink">Edit</button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

/** One rename-only list as a row of the Wording table; Rename opens its editor in place. */
function WordingRow({ list, canEdit }) {
  const [editing, setEditing] = useState(false)
  const defaults = listDefaults(list.id) || []
  const current = mergeList(defaults, overrides()[list.id], list.mode, list.fields)
  const firstField = list.fields[0]?.key
  if (editing) return <div className="p-2"><ListCard list={list} canEdit={canEdit} startEditing onCancel={() => setEditing(false)} /></div>
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-3 text-sm">
      <span className="w-52 shrink-0 font-medium text-ink">{list.title}</span>
      <span className="min-w-0 flex-1 text-ink-soft">{current.map(r => r[firstField]).join(' · ')}</span>
      {canEdit && <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-ink-faint transition-colors hover:text-ink">Rename</button>}
    </div>
  )
}

function LinkCard({ list }) {
  const inner = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-medium text-ink">{list.title}</h3>
          <Tag tone="soft" size="xs">{MODE_TAG[list.mode].label}</Tag>
        </div>
        {list.description && <p className="mt-1 text-xs leading-relaxed text-ink-soft max-w-3xl">{list.description}</p>}
      </div>
      {list.href && <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-ink-soft">Open <ExternalLink size={11} /></span>}
    </>
  )
  return list.href ? (
    <Link to={list.href} className="flex items-start gap-3 rounded-2xl border border-sage-line bg-white px-5 py-4 transition-colors hover:border-ink">{inner}</Link>
  ) : (
    <div className="flex items-start gap-3 rounded-2xl border border-dashed border-sage-line bg-sage-light px-5 py-4">{inner}</div>
  )
}

/**
 * Settings: every list of options the platform pulls from, grouped
 * by app. Everyone can see them; Distl Admins can change them. Lists whose
 * keys live in a database enum can be renamed but not added to, so saved
 * records never point at something that is gone.
 */
export default function PlatformSettings() {
  const canEdit = canEditSettings()
  const integrationsUrl = getPlatform()?.settingsUrl || null
  const wording = LISTS.filter(l => l.mode === 'labels' && l.fields)

  return (
    <div className="max-w-[85rem]">
      <div className="mb-8">
        <h1 className="text-3xl font-light tracking-tight text-ink">Settings</h1>
        <p className="mt-1.5 max-w-2xl text-ink-soft">
          The words and lists the whole team works from.
          {canEdit ? ' Change a word here and it changes everywhere, for everyone.' : ' Only Distl Admins can change them.'}
        </p>
        {integrationsUrl && (
          <a href={integrationsUrl} className="mt-3 inline-flex items-center gap-1 text-xs text-ink-faint transition-colors hover:text-ink">
            Integrations (WordPress): the GitHub update token and the Monday token <ExternalLink size={11} />
          </a>
        )}
      </div>

      <div className="space-y-10">
        {LIST_GROUPS.map(g => {
          const lists = LISTS.filter(l => l.group === g.id && l.mode !== 'labels')
          if (!lists.length) return null
          return (
            <div key={g.id}>
              <h2 className="mb-3 text-lg font-medium text-ink">{g.title}</h2>
              <div className="space-y-3">
                {lists.map(l => (l.fields ? <ListCard key={l.id} list={l} canEdit={canEdit} /> : <LinkCard key={l.id} list={l} />))}
              </div>
            </div>
          )
        })}

        {wording.length > 0 && (
          <div>
            <h2 className="mb-1 text-lg font-medium text-ink">Wording</h2>
            <p className="mb-3 max-w-2xl text-sm text-ink-soft">The fixed sets the platform is built around. Rename a word and it changes everywhere it appears, including what clients see.</p>
            <div className="divide-y divide-sage-line overflow-hidden rounded-2xl border border-sage-line bg-white">
              {wording.map(l => <WordingRow key={l.id} list={l} canEdit={canEdit} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

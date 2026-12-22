import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Check, Circle, AlertTriangle, Printer, Sparkles, Plus, Library } from 'lucide-react'
import { Badge } from '../../components/ui/badge'
import { UndoToast, Hint, ClientToolbar } from '../../components'
import { useClientRoute } from '../../hooks'
import { useBlueprint } from '../../hooks/useBlueprint'
import { useBlueprintLibrary } from '../../hooks/useBlueprintLibrary'
import { useClientView } from '../../hooks/useClientView'
import { useClientResults } from '../../hooks/useClientResults'
import { clientStage, stageFields, isExample, STAGE_META, STRAPLINE, groupByDomain } from '../../lib/blueprint'
import { resultsForElement } from '../../lib/results'
import { EditableText } from '../sitemap/components/Editable'
import { BlueprintBoard } from './components/BlueprintBoard'
import { ElementSheet } from './components/ElementSheet'
import { Notes } from './components/Notes'
import { AddElementDialog } from './components/AddElementDialog'
import { SnapshotPicker } from './components/SnapshotPicker'
import { JourneyLog } from './components/JourneyLog'
import BlueprintClientView from './BlueprintClientView'
import { useClientChecklists } from '../../hooks/useClientChecklists'
import { useAccess } from '../../hooks/useAccess'
import { checklistProgress } from '../../lib/checklists'
import BlueprintPrint from './BlueprintPrint'

/**
 * One client's Blueprint: the internal board (an item opens full width over
 * it), snapshots, notes, the history, and Export PDF. With the platform's
 * Client view on (the switch in the header) it is the client's report
 * instead, read-only, every item opening into its detail and its plan.
 * Mounted at /clients/:clientRef under the client's tabs, which carry the
 * links to the client's other tools. Opening a client writes nothing: the
 * board is created by its first write.
 */
export default function BlueprintPage({ backTo = '/' }) {
  const navigate = useNavigate()
  const { client, clientId, clients, clientsLoading, updateClient } = useClientRoute()
  const bp = useBlueprint(clientId)
  const lib = useBlueprintLibrary()
  const { clientView: isClientView, setClientView } = useClientView()
  // The high-level results behind each item (its sheet shows them and
  // links on to Results); the client's version keeps to what was shared.
  const { results } = useClientResults(clientId, { clientView: isClientView })
  // Onboarding still under way shows on the client's Blueprint in Client view
  const { checklists } = useClientChecklists(clientId)
  const { can } = useAccess()
  const onboarding = can('onboarding') ? checklists.filter(c => !checklistProgress(c).complete) : []

  const [snapshotId, setSnapshotId] = useState('live')
  const [snapshot, setSnapshot] = useState(null)
  // ?item=<id> opens one (the Customer journey links in this way)
  const [searchParams] = useSearchParams()
  const openItem = searchParams.get('item')
  const [selectedId, setSelectedId] = useState(openItem)
  const [adding, setAdding] = useState(null)
  const [removed, setRemoved] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [moving, setMoving] = useState(false)

  // A saved snapshot, or the live board
  useEffect(() => {
    if (snapshotId === 'live') { setSnapshot(null); return }
    let cancelled = false
    bp.loadSnapshot(snapshotId).then(s => { if (!cancelled) setSnapshot(s) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshotId])

  const viewing = snapshotId !== 'live' ? snapshot : null
  const readOnly = snapshotId !== 'live'
  const elements = viewing ? viewing.elements || [] : bp.elements
  const attachments = viewing ? (viewing.elements || []).flatMap(e => e.attachments || []) : bp.attachments
  const goal = viewing ? viewing.goal : bp.blueprint?.goal || ''
  const summaryText = viewing ? viewing.summary : bp.blueprint?.summary || ''
  const snapshotLabel = readOnly ? bp.snapshots.find(s => s.id === snapshotId)?.label || null : null

  const selected = selectedId ? elements.find(e => e.id === selectedId) || null : null
  useEffect(() => { if (!bp.loading && selectedId && !elements.some(e => e.id === selectedId)) setSelectedId(null) }, [elements, selectedId, bp.loading])
  const siblings = useMemo(() => (selected ? groupByDomain(elements)[selected.domain] || [] : []), [elements, selected])
  const selectedIndex = selected ? siblings.findIndex(e => e.id === selected.id) : -1

  // Export PDF: switch to the client view, name the document, print
  useEffect(() => {
    if (!exporting) return
    const prev = document.title
    document.title = `${client?.name || 'Client'} – Blueprint`
    const restore = () => { document.title = prev; setExporting(false) }
    window.addEventListener('afterprint', restore, { once: true })
    const t = setTimeout(() => window.print(), 350)
    return () => { clearTimeout(t); window.removeEventListener('afterprint', restore) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exporting])

  async function handleRemove(id) {
    const token = await bp.removeElement(id)
    if (token) { setSelectedId(null); setRemoved(token) }
  }

  async function moveToActive() {
    if (!client) return
    setMoving(true)
    try {
      await updateClient(client.id, stageFields('active'))
      bp.logStageChange(clientStage(client), 'active')
    } finally { setMoving(false) }
  }

  // ─── Guards ────────────────────────────────────────────────
  if (!client && clients.length && !clientsLoading) {
    return (
      <div className="text-center py-20">
        <p className="text-ink-soft">Client not found.</p>
        <Link to={backTo} className="text-pink hover:text-pink-dark mt-2 inline-block">Back</Link>
      </div>
    )
  }
  if (clientsLoading || !client || bp.loading) {
    return <div className="max-w-[106rem] mx-auto flex items-center justify-center py-20 text-ink-soft"><Loader2 size={22} className="animate-spin text-pink mr-2" /> Loading the Blueprint…</div>
  }
  if (bp.error) {
    return (
      <div className="max-w-[106rem] mx-auto text-center py-20">
        <p className="text-red-600 mb-4">{bp.error}</p>
        <button onClick={bp.refetch} className="text-pink font-medium">Try again</button>
      </div>
    )
  }

  const stage = clientStage(client)
  const boardEmpty = !readOnly && bp.elements.length === 0
  const history = bp.log.filter(l => l.kind !== 'note')

  return (
    <div className={isClientView ? '' : 'max-w-[146rem] mx-auto'}>
      {(bp.saveError || bp.unsavedLog > 0) && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-2 print:hidden">
          <AlertTriangle size={16} className="text-red-600 shrink-0" />
          <p className="text-sm text-red-700 flex-1">{bp.saveError || `${bp.unsavedLog} history ${bp.unsavedLog === 1 ? 'entry' : 'entries'} not saved yet.`}</p>
          <button onClick={bp.retrySave} className="inline-flex h-8 items-center rounded-full bg-red-100 px-3 text-xs font-medium text-red-700 hover:bg-red-200">Retry</button>
        </div>
      )}

      {/* Header: the tools. In Client view only what is needed to show the client around stays. */}
      {isClientView ? (
        <ClientToolbar>
          {bp.snapshots.length > 0 && (
            <SnapshotPicker snapshots={bp.snapshots} value={snapshotId} onChange={setSnapshotId} onSave={null} onDelete={null} canSave={false} prospect={stage === 'prospect'} />
          )}
          <button type="button" onClick={() => setExporting(true)} disabled={exporting || elements.length === 0} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-ink/80 disabled:opacity-40" title="Print the client view to PDF">
            <Printer size={15} /> {exporting ? 'Preparing…' : 'Export PDF'}
          </button>
        </ClientToolbar>
      ) : (
      <div className="flex items-start gap-4 mb-6 print:hidden">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate(backTo)} className="text-ink-faint hover:text-ink mt-2" title="Back"><ArrowLeft size={20} /></button>
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center gap-2 text-sm text-ink-soft">
              Blueprint
              {stage !== 'active' && <Badge variant={STAGE_META[stage].badge}>{STAGE_META[stage].label}</Badge>}
            </div>
            <h1 className="text-3xl font-light tracking-tight text-ink flex items-center gap-3 flex-wrap">
              {client.name}
              {bp.saveStatus === 'saving' ? <span className="text-xs font-normal tracking-normal text-ink-faint inline-flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Saving…</span>
                : bp.saveStatus === 'error' ? <span className="text-xs font-normal tracking-normal text-red-600 inline-flex items-center gap-1"><Circle size={8} fill="currentColor" /> Save failed</span>
                : bp.saveStatus === 'unsaved' ? <span className="text-xs font-normal tracking-normal text-amber-600 inline-flex items-center gap-1"><Circle size={8} fill="currentColor" /> Unsaved</span>
                : bp.saveStatus === 'saved' ? <span className="text-xs font-normal tracking-normal text-green-600 inline-flex items-center gap-1"><Check size={12} /> Saved</span>
                : null}
            </h1>
            <div className="text-sm text-ink-soft mt-1.5 flex items-center gap-1 flex-wrap">
              <span className="text-ink-faint">Goal:</span>
              {readOnly ? <span className="text-ink-soft">{goal || 'none set'}</span> : (
                <EditableText value={bp.blueprint?.goal || ''} onChange={v => bp.updateBlueprint({ goal: v })} placeholder="Where does this business want to be? e.g. Perth’s go-to custom home builder" className="text-ink-soft" />
              )}
              <Hint>The aspiration every item is judged against. It sits under the client’s name on their view.</Hint>
            </div>
          </div>
        </div>

        <ClientToolbar>
          {stage === 'prospect' && !readOnly && (
            <button type="button" onClick={moveToActive} disabled={moving} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-sage-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-ink disabled:opacity-50" title="Signed on. Moves them into the client list.">
              <Sparkles size={15} /> {moving ? 'Moving…' : 'Move to active'}
            </button>
          )}
          <SnapshotPicker snapshots={bp.snapshots} value={snapshotId} onChange={setSnapshotId} onSave={bp.createSnapshot} onDelete={bp.deleteSnapshot} canSave={bp.elements.length > 0} prospect={stage === 'prospect'} />
          <button type="button" onClick={() => { setClientView(true); setExporting(true) }} disabled={exporting || elements.length === 0} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-ink/80 disabled:opacity-40" title="Switch to the client view and print it to PDF">
            <Printer size={15} /> {exporting ? 'Preparing…' : 'Export PDF'}
          </button>
          <Link to="/blueprint/library" className="inline-flex h-9 items-center gap-1 px-1 text-xs text-ink-faint transition-colors hover:text-ink" title="Everything Distl can put on a Blueprint"><Library size={12} /> Library</Link>
        </ClientToolbar>
      </div>
      )}

      {readOnly && (
        <div className="mb-4 text-sm text-ink-soft bg-sage border border-sage-line rounded-xl px-3 py-2 print:hidden">
          Viewing the snapshot <strong className="font-medium text-ink">{snapshotLabel}</strong>, read-only. Switch back to the live board to edit.
          {!snapshot && <span className="text-ink-faint"> Loading…</span>}
        </div>
      )}

      {isClientView ? (
        <div key="client">
          {elements.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-3xl border border-sage-line max-w-lg mx-auto print:hidden">
              <h3 className="text-lg font-medium text-ink mb-2">Nothing on the board yet</h3>
              <p className="text-ink-soft text-sm">Turn Client view off to add the first items.</p>
            </div>
          ) : (
            <BlueprintClientView
              client={client}
              clientName={client.name}
              goal={goal}
              summary={summaryText}
              elements={elements}
              attachments={attachments}
              log={readOnly ? [] : bp.log}
              results={results}
              snapshotLabel={snapshotLabel}
              prospect={stage === 'prospect'}
              onboarding={readOnly ? [] : onboarding}
              openItem={openItem}
            />
          )}
        </div>
      ) : (
        <div key="internal" className="print:hidden">
          {boardEmpty ? (
            <EmptyBoard lib={lib} onApply={t => bp.applyStartingPoint(t, lib.templateElements, lib.library)} onAddFirst={() => setAdding('be_findable')} />
          ) : (
            <>
              <BlueprintBoard
                elements={elements}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onAdd={readOnly ? null : setAdding}
                onPlace={readOnly ? null : bp.placeElement}
                readOnly={readOnly}
              />
              {selected && (
                <ElementSheet
                  key={selected.id}
                  element={selected}
                  attachments={attachments.filter(a => a.element_id === selected.id)}
                  log={bp.log}
                  library={lib.library}
                  client={client}
                  clientName={client.name}
                  results={resultsForElement(results, selected)}
                  readOnly={readOnly}
                  nav={{
                    hasPrev: selectedIndex > 0,
                    hasNext: selectedIndex < siblings.length - 1,
                    onPrev: () => selectedIndex > 0 && setSelectedId(siblings[selectedIndex - 1].id),
                    onNext: () => selectedIndex < siblings.length - 1 && setSelectedId(siblings[selectedIndex + 1].id),
                    position: `${selectedIndex + 1} of ${siblings.length}`,
                  }}
                  actions={{
                    updateElement: bp.updateElement,
                    removeElement: handleRemove,
                    addLink: bp.addLink,
                    addFile: bp.addFile,
                    updateAttachment: bp.updateAttachment,
                    removeAttachment: bp.removeAttachment,
                  }}
                  onClose={() => setSelectedId(null)}
                />
              )}
            </>
          )}

          {/* Where they sit, the notes and the history */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8 items-start">
            <div className="lg:col-span-1 space-y-6">
              <div className="rounded-2xl border border-sage-line bg-white p-5">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-medium text-ink">Where they sit</h2>
                  <Hint>A short paragraph the client reads under their goal: the honest state of play and what the next stretch is about.</Hint>
                </div>
                {readOnly ? (
                  <p className="text-sm text-ink-soft whitespace-pre-line">{summaryText || <span className="text-ink-faint">Nothing written.</span>}</p>
                ) : (
                  <textarea
                    rows={6}
                    value={bp.blueprint?.summary || ''}
                    onChange={e => bp.updateBlueprint({ summary: e.target.value })}
                    placeholder="The brand and website are on track and pulling their weight. The next twelve months are about being found by more of the people searching for what you sell."
                    className="w-full resize-y rounded-xl border border-sage-line bg-white px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30"
                  />
                )}
              </div>
              <div className="rounded-2xl border border-sage-line bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-medium text-ink">Notes</h2>
                  <Hint>Team only unless you tick “Client can read this”. Those appear in the client’s journey; team notes never reach the client, the PDF or a snapshot.</Hint>
                </div>
                <Notes
                  notes={bp.notes}
                  readOnly={readOnly}
                  onAdd={bp.addNote}
                  onUpdate={bp.updateNote}
                  onRemove={bp.removeNote}
                  onSetClient={bp.setNoteClient}
                />
              </div>
            </div>
            <div className="lg:col-span-2 rounded-2xl border border-sage-line bg-white p-5">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="font-medium text-ink">History</h2>
                <span className="text-xs text-ink-faint text-right">Every change and who made it.</span>
              </div>
              <JourneyLog
                log={history}
                newestFirst
                canLoadMore={!bp.logComplete}
                onLoadMore={bp.loadOlderLog}
                emptyText="Nothing has happened yet. Adding the first item starts the history."
              />
            </div>
          </div>
        </div>
      )}

      {/* Print layout: hidden on screen, the whole document in print */}
      {elements.length > 0 && (
        <BlueprintPrint clientName={client.name} goal={goal} summary={summaryText} elements={elements} snapshotLabel={snapshotLabel} example={isExample(client)} />
      )}

      <AddElementDialog
        open={!!adding}
        domain={adding || 'be_findable'}
        library={lib.activeLibrary}
        existingLibraryIds={bp.elements.map(e => e.library_id).filter(Boolean)}
        onClose={() => setAdding(null)}
        onAddLibrary={async items => { const rows = await bp.addFromLibrary(items); if (rows?.length === 1) setSelectedId(rows[0].id) }}
        onAddBespoke={async title => { const row = await bp.addBespoke(adding, title); if (row) setSelectedId(row.id) }}
      />

      {removed && (
        <UndoToast
          message={`Removed “${removed.element.title}”`}
          onUndo={() => { bp.restoreElement(removed); setRemoved(null) }}
          onDismiss={() => { bp.purgeRemoved(removed); setRemoved(null) }}
          duration={6000}
        />
      )}
    </div>
  )
}

function EmptyBoard({ lib, onApply, onAddFirst }) {
  const [busy, setBusy] = useState(null)
  return (
    <div className="bg-white rounded-3xl border border-sage-line p-8 md:p-10">
      <div className="max-w-2xl">
        <h2 className="text-lg font-medium text-ink mb-2">An empty board</h2>
        <p className="text-ink-soft text-sm leading-relaxed">{STRAPLINE} Pick the starting point for their industry and tailor it, or add items one at a time.</p>
      </div>
      {lib.templates.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mt-6">
          {lib.templates.filter(t => t.is_active !== false && t.is_active !== 0).map(t => {
            const n = lib.templateEntries(t.id).length
            return (
              <button
                key={t.id}
                type="button"
                disabled={!!busy}
                onClick={async () => { setBusy(t.id); try { await onApply(t) } finally { setBusy(null) } }}
                className="text-left rounded-2xl border border-sage-line p-4 transition-colors hover:border-ink disabled:opacity-50"
              >
                <p className="font-medium text-ink">{t.name}</p>
                {t.description && <p className="text-xs text-ink-soft mt-1">{t.description}</p>}
                <p className="text-xs text-pink mt-2 font-medium">{busy === t.id ? 'Applying…' : `${n} item${n === 1 ? '' : 's'}`}</p>
              </button>
            )
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 mt-6">
        <button type="button" onClick={onAddFirst} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-sage-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-ink"><Plus size={15} /> Add the first item</button>
        <Link to="/blueprint/library" className="text-xs text-ink-faint transition-colors hover:text-ink inline-flex items-center gap-1"><Library size={11} /> Edit the library</Link>
      </div>
    </div>
  )
}

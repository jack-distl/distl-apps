import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2, Loader2, Check, Circle, AlertTriangle, X, Copy, Upload } from 'lucide-react'
import { ClientTabs, ClientToolbar } from '../../components/ClientTabs'
import { PeriodPills, periodOrder } from '../../components/PeriodPills'
import { UndoToast } from '../../components/UndoToast'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useClientRoute } from '../../hooks'
import { useClientRetainers } from '../../hooks/useClientRetainers'
import { useClientView } from '../../hooks/useClientView'
import { useServicePlans, uploadPlanFile, deletePlanMedia } from '../../hooks/useServicePlans'
import {
  getService, getPlannerApp, planPeriodLabel, planMonths,
  createBlankPlan, rolloverPlan, suggestResult, createAttachment,
} from '../../lib/servicePlanner'
import { clientPath } from '../../lib/clientRoutes'
import PlanClientView from './PlanClientView'
import { buildExamplePlan, isExamplePlan, withGoal } from '../../lib/planExamples'
import {
  Panel, Field, MetricsEditor, ItemsEditor, LogEditor, ResultPicker, CommercialsRow, SharedSwitch, VisualsEditor, inputCls, smallInputCls,
} from './components/PlanEditorParts'
import { cn } from '../../lib/utils'
import { MondayPushModal } from '../../components/MondayPushModal'
import { useAccess } from '../../hooks/useAccess'
import { isExample } from '../../lib/blueprint'
import { planHours, buildPlanMondayTasks } from '../../lib/planTasks'
import { HoursPanel, TasksEditor } from './components/PlanHours'

// The Monday board each plan pushes to (api/monday/_lib/boards.js has the ids).
const MONDAY_BOARD_LABELS = {
  google_ads: 'Google Ads - Ongoing Campaigns',
  paid_social: 'Paid Media - Ongoing Campaigns',
  organic_social: 'Organic Socials - Ongoing Clients',
  email: 'Email Direct Marketing (EDM) - Ongoing Clients',
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/**
 * The Service Planner for one client and one service: the internal editor,
 * or (with the platform's Client view on) the client's report, on the same
 * period selection. One screen for all four services; the heading switches
 * between them. Routes:
 *   /paid-media/:client/:service   google_ads | paid_social
 *   /social/:client                organic_social
 *   /email/:client                 email
 */
export default function ServicePlanner({ appId }) {
  const { service: serviceParam } = useParams()
  const navigate = useNavigate()
  const app = getPlannerApp(appId)
  const serviceId = serviceParam && app?.services.includes(serviceParam) ? serviceParam : app?.services[0]
  const service = getService(serviceId)

  const { client, clientId, clients, clientsLoading } = useClientRoute()
  const { retainers } = useClientRetainers(clientId)
  const clientRetainer = service ? retainers?.[service.retainerKey] || 0 : 0

  const { plans, setPlans, loading, error, saving, savePlan, setPublished, removePlan, refetch } = useServicePlans(clientId, serviceId)

  const { clientView: isClientView } = useClientView()
  const [selectedId, setSelectedId] = useState(null)
  const [showNew, setShowNew] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [undo, setUndo] = useState(null) // { key, message, restore, onGone }
  const [saveError, setSaveError] = useState(null)
  const [saveStatus, setSaveStatus] = useState('idle') // idle | unsaved | saved
  // Client view shows shared periods only. It keeps its own selection, so
  // peeking at it never moves the period being edited.
  const [clientPlanId, setClientPlanId] = useState(null)
  const [showMondayPush, setShowMondayPush] = useState(false)
  const { can } = useAccess()

  // The first period, or the one the link names (?period=<id>, from Results).
  const [searchParams] = useSearchParams()
  const wantedId = searchParams.get('period')
  useEffect(() => {
    if (plans.length && (!selectedId || !plans.some(p => p.id === selectedId))) {
      const wanted = wantedId && plans.find(p => p.id === wantedId)
      setSelectedId(wanted ? wanted.id : plans[0].id)
      if (wanted?.isPublished) setClientPlanId(wanted.id)
    }
  }, [plans, selectedId, wantedId])

  // An undo belongs to the period it was made in: moving on settles it (a
  // removed visual's file is deleted then).
  const undoRef = useRef(null)
  undoRef.current = undo
  useEffect(() => () => { undoRef.current?.onGone?.() }, [selectedId, serviceId])
  useEffect(() => { setUndo(null) }, [selectedId, serviceId])

  // ─── Debounced autosave (same rhythm as the OKR planner) ───
  const timer = useRef(null)
  const savedTimer = useRef(null)
  const persist = useCallback((plan) => savePlan(plan)
    .then(() => {
      setSaveStatus('saved'); setSaveError(null)
      clearTimeout(savedTimer.current); savedTimer.current = setTimeout(() => setSaveStatus('idle'), 2000)
    })
    .catch(err => {
      console.error('Autosave failed:', err)
      setSaveError(err?.message ? `Save failed: ${err.message}` : 'Could not save. Check your connection and try again.')
      setSaveStatus('unsaved')
    }), [savePlan])

  const queueSave = useCallback((planId) => {
    setSaveStatus('unsaved')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setPlans(current => { const p = current.find(x => x.id === planId); if (p) persist(p); return current })
    }, 1500)
  }, [setPlans, persist])

  useEffect(() => () => {
    clearTimeout(savedTimer.current)
    if (timer.current) {
      clearTimeout(timer.current)
      setPlans(current => { const p = current.find(x => x.id === selectedId); if (p) savePlan(p).catch(() => {}); return current })
    }
  }, [selectedId, savePlan, setPlans])

  const hasUnsaved = saveStatus === 'unsaved' || saving
  useEffect(() => {
    if (!hasUnsaved) return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [hasUnsaved])

  // ─── Plan mutations ────────────────────────────────────────
  const current = plans.find(p => p.id === selectedId) || null
  const updatePlan = useCallback((patch) => {
    if (!selectedId) return
    setPlans(prev => prev.map(p => p.id === selectedId ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch) } : p))
    queueSave(selectedId)
  }, [selectedId, setPlans, queueSave])

  /**
   * Remove one metric, item, note or visual from the period, with an Undo
   * toast that puts it back where it was. `onGone` runs once the toast
   * closes without an undo (a visual's file is deleted then).
   */
  const removeWithUndo = useCallback((key, id, message, onGone = null) => {
    const list = current?.[key] || []
    const index = list.findIndex(x => x.id === id)
    if (index < 0) return
    const removed = list[index]
    updatePlan(p => ({ [key]: (p[key] || []).filter(x => x.id !== id) }))
    setUndo({
      key: `${key}:${id}:${Date.now()}`,
      message,
      restore: () => updatePlan(p => {
        const next = (p[key] || []).filter(x => x.id !== id)
        next.splice(Math.min(index, next.length), 0, removed)
        return { [key]: next }
      }),
      onGone: onGone ? () => onGone(removed) : null,
    })
  }, [current, updatePlan])

  /** Upload the dropped files one by one and append each as a visual. Throws the first refusal after the rest have landed. */
  const addVisuals = useCallback(async (files) => {
    if (!current) return
    let failure = null
    for (const file of files) {
      try {
        const uploaded = await uploadPlanFile(current.id, file)
        updatePlan(p => ({ attachments: [...(p.attachments || []), createAttachment(p, uploaded, file)] }))
      } catch (err) {
        failure = failure || err
      }
    }
    if (failure) throw failure
  }, [current, updatePlan])

  const addPlan = useCallback((plan) => {
    setPlans(prev => [plan, ...prev])
    setSelectedId(plan.id)
    setShowNew(false)
    savePlan(plan).catch(err => { console.error(err); setSaveError(err?.message || 'Failed to create the period.') })
  }, [setPlans, savePlan])

  const deletePlan = useCallback(() => {
    if (!current) return
    removePlan(current.id).catch(err => setSaveError(err?.message || 'Failed to delete.'))
  }, [current, removePlan])

  const setShared = useCallback((shared) => {
    if (!current) return
    if (shared && isExamplePlan(current)) return
    setPublished(current.id, shared).catch(err => setSaveError(err?.message || 'Failed to change whether the client sees this period.'))
  }, [current, setPublished])

  const visiblePlans = isClientView ? plans.filter(p => p.isPublished) : plans

  const suggested = useMemo(() => (current ? suggestResult(current) : 'pending'), [current])

  // The retainer to hours maths, as on the SEO plan, and the tasks for Monday.
  const hours = useMemo(() => (current && service ? planHours(current, service, clientRetainer) : null), [current, service, clientRetainer])
  const mondayTasks = useMemo(() => (current && service ? buildPlanMondayTasks(current, service, client?.abbreviation) : []), [current, service, client])
  const setPlanSetting = useCallback((key, value) => updatePlan(p => ({ settings: { ...(p.settings || {}), [key]: value } })), [updatePlan])

  // ─── Guards ────────────────────────────────────────────────
  if (!app || !service) return <p className="text-ink-soft py-20 text-center">Unknown planner.</p>
  if (!client && !clientsLoading && clients.length) {
    return (
      <div className="text-center py-20">
        <p className="text-ink-soft">Client not found.</p>
        <Link to="/clients" className="text-pink hover:text-pink-dark mt-2 inline-block">← Back to clients</Link>
      </div>
    )
  }
  if (loading || !client) {
    return (
      <div className="max-w-7xl mx-auto flex items-center justify-center py-20 text-ink-soft">
        <Loader2 size={22} className="animate-spin text-pink mr-2" /> Loading {service.label} plans…
      </div>
    )
  }
  if (error) {
    return (
      <div className="max-w-7xl mx-auto text-center py-20">
        <p className="text-red-700 mb-4">{error}</p>
        <button onClick={refetch} className="text-pink font-medium hover:text-pink-dark">Try again</button>
      </div>
    )
  }

  const clientPlan = isClientView ? (visiblePlans.find(p => p.id === clientPlanId) || visiblePlans.find(p => p.id === selectedId) || visiblePlans[0] || null) : null
  const example = current ? isExamplePlan(current) : false

  return (
    <div className={isClientView ? '' : 'max-w-7xl mx-auto'}>
      <ClientTabs client={client} />

      {saveError && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-2">
          <AlertTriangle size={16} className="text-red-700 shrink-0" />
          <p className="text-sm text-red-700 flex-1">{saveError}</p>
          {current && <button onClick={() => persist(current)} className="text-xs font-medium text-red-700 bg-red-100 hover:bg-red-200 px-2.5 py-1 rounded-full">Retry</button>}
          <button onClick={() => setSaveError(null)} className="text-red-400 hover:text-red-700"><X size={14} /></button>
        </div>
      )}

      {/* Header. In Client view the report carries the name and the period, so only the tabs stay. */}
      {!isClientView && (
      <ClientToolbar>
      <div className="!pointer-events-none flex w-full flex-col sm:flex-row sm:items-center justify-between gap-4 [&>*]:pointer-events-auto">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(clientPath('clients', client))} className="text-ink-faint hover:text-ink" title={`Back to ${client.name}`} aria-label={`Back to ${client.name}`}><ArrowLeft size={20} /></button>
          <h1 className="text-3xl font-light tracking-tight text-ink flex flex-wrap items-center gap-x-2">
            {client.name}
            <span className="text-sage-deep">·</span>
            {/* The client tabs switch between services, so the name is a plain label */}
            <span className="text-pink">{getService(serviceId)?.label}</span>
            {saving ? <span className="ml-2 text-xs font-normal tracking-normal text-ink-faint inline-flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Saving…</span>
              : saveError ? <span className="ml-2 text-xs font-normal tracking-normal text-red-700 inline-flex items-center gap-1"><Circle size={8} fill="currentColor" /> Save failed</span>
              : saveStatus === 'unsaved' ? <span className="ml-2 text-xs font-normal tracking-normal text-amber-700 inline-flex items-center gap-1"><Circle size={8} fill="currentColor" /> Unsaved</span>
              : saveStatus === 'saved' ? <span className="ml-2 text-xs font-normal tracking-normal text-emerald-700 inline-flex items-center gap-1"><Check size={12} /> Saved</span>
              : null}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {/* The Example client and example plans are made up: nothing of them goes to Monday. */}
          {current && can('monday_push') && !isExample(client) && !example && (
            <button
              onClick={() => setShowMondayPush(true)}
              disabled={!mondayTasks.length}
              title={mondayTasks.length ? `Create this period's tasks on the ${service.label} board in Monday` : 'Add tasks under Tasks and hours first'}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-sm font-medium rounded-full bg-ink text-white hover:bg-ink/80 transition-colors disabled:opacity-40 disabled:hover:bg-ink"
            >
              <Upload size={16} /> Push to Monday
            </button>
          )}
          {current && (
            <SharedSwitch
              checked={current.isPublished}
              disabled={example && !current.isPublished}
              note={example ? 'Example plan: rewrite the goal before sharing it.' : null}
              onChange={setShared}
            />
          )}
        </div>
      </div>
      </ClientToolbar>
      )}

      {isClientView ? (
        <div key="client" className="animate-in fade-in-0 duration-200">
          {clientPlan ? (
            <PlanClientView
              clientName={client.name}
              service={service}
              plan={clientPlan}
              plans={visiblePlans}
              selectedPlanId={clientPlan.id}
              onPlanChange={setClientPlanId}
            />
          ) : (
            <div className="text-center py-20 bg-white rounded-3xl border border-sage-line max-w-lg mx-auto">
              <h3 className="text-lg font-medium text-ink mb-2">Nothing shared with the client yet</h3>
              <p className="text-ink-soft text-sm">Turn Client view off and switch on Shared with client for a period.</p>
            </div>
          )}
        </div>
      ) : (
        <div key="internal" className="animate-in fade-in-0 duration-200">
          {/* The periods, oldest to newest, with the next one on the end. They stick with the header. */}
          <ClientToolbar>
          <div className="!pointer-events-none flex w-full flex-wrap items-center gap-3 [&>*]:pointer-events-auto">
            <PeriodPills
              periods={[...plans].sort((a, b) => periodOrder(a) - periodOrder(b)).map(p => ({ id: p.id, label: planPeriodLabel(p), note: p.isPublished ? null : 'not shared' }))}
              value={selectedId}
              onChange={setSelectedId}
              onNew={() => setShowNew(true)}
            />
            {current && (
              <button onClick={() => setConfirmDelete(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-red-700 hover:bg-red-50 transition-colors">
                <Trash2 size={14} /> Delete period
              </button>
            )}
          </div>
          </ClientToolbar>

          {!current && (
            <div className="text-center py-20 bg-white rounded-3xl border border-sage-line">
              <h3 className="text-lg font-medium text-ink mb-2">No periods planned yet</h3>
              <p className="text-ink-soft mb-6 max-w-md mx-auto">{service.intro}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button onClick={() => setShowNew(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-pink px-5 text-sm font-medium text-white hover:bg-pink-dark transition-colors">
                  <Plus size={16} /> Plan the first period
                </button>
                <button
                  onClick={() => addPlan(buildExamplePlan(service.id, { retainer: clientRetainer }))}
                  title="A complete plan with example campaigns, targets and notes, shaped to this client's retainer. Edit anything; it cannot be shared with the client until the goal is rewritten."
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-sage-line bg-white px-5 text-sm font-medium text-ink hover:border-ink transition-colors"
                >
                  <Copy size={16} /> Start from an example
                </button>
              </div>
            </div>
          )}

          {current && (
            <div className="space-y-6">
              {/* The plan: dates, goal, strategy; commercials folded underneath */}
              <Panel>
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-4">
                    <Field label="Start">
                      <div className="flex gap-2">
                        <select value={current.startMonth} onChange={e => updatePlan({ startMonth: Number(e.target.value) })} className={smallInputCls}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
                        <input type="number" value={current.startYear} onChange={e => updatePlan({ startYear: Number(e.target.value) })} className={cn(smallInputCls, 'w-20')} />
                      </div>
                    </Field>
                    <Field label="End">
                      <div className="flex gap-2">
                        <select value={current.endMonth} onChange={e => updatePlan({ endMonth: Number(e.target.value) })} className={smallInputCls}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
                        <input type="number" value={current.endYear} onChange={e => updatePlan({ endYear: Number(e.target.value) })} className={cn(smallInputCls, 'w-20')} />
                      </div>
                    </Field>
                    <div className="self-end text-xs text-ink-faint pb-2">{planMonths(current)} month{planMonths(current) === 1 ? '' : 's'}</div>
                  </div>
                  <Field label="Goal" hint={service.goalHint}>
                    <input type="text" value={current.goal} onChange={e => updatePlan(p => withGoal(p, e.target.value))} placeholder={service.goalPlaceholder} className={inputCls} />
                    {!current.goal && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {service.goalExamples.map(g => <button key={g} type="button" onClick={() => updatePlan(p => withGoal(p, g))} className="rounded-full border border-sage-line px-2.5 py-1 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink">{g}</button>)}
                      </div>
                    )}
                  </Field>
                  <Field label={service.strategyLabel} hint="A few sentences the client reads under the goal. Strategy, not tasks.">
                    <textarea rows={3} value={current.strategy} onChange={e => updatePlan({ strategy: e.target.value })} placeholder={service.strategyPlaceholder} className={cn(inputCls, 'resize-y')} />
                  </Field>
                  <div className="border-t border-sage-line pt-4">
                    <CommercialsRow key={current.id} service={service} plan={current} clientRetainer={clientRetainer} onChange={updatePlan} />
                  </div>
                </div>
              </Panel>

              <HoursPanel calc={hours} onSetting={setPlanSetting} />

              <MetricsEditor
                service={service}
                metrics={current.metrics}
                onChange={metrics => updatePlan({ metrics })}
                onRemove={id => removeWithUndo('metrics', id, 'Metric removed')}
              />

              {service.itemKinds.map(kindConfig => (
                <ItemsEditor
                  key={kindConfig.kind}
                  kindConfig={kindConfig}
                  items={current.items}
                  onChange={items => updatePlan({ items })}
                  onRemove={id => removeWithUndo('items', id, `${kindConfig.label} removed`)}
                />
              ))}

              <TasksEditor service={service} plan={current} onChange={tasks => setPlanSetting('tasks', tasks)} />

              <VisualsEditor
                attachments={current.attachments || []}
                onAdd={addVisuals}
                onChange={attachments => updatePlan({ attachments })}
                onRemove={id => removeWithUndo('attachments', id, 'Visual removed', a => { if (a?.kind === 'file' && a.storage_path) deletePlanMedia(a.storage_path) })}
              />

              <LogEditor
                log={current.log}
                onChange={log => updatePlan({ log })}
                onRemove={id => removeWithUndo('log', id, 'Note removed')}
              />

              <Panel title="How the period landed" hint="Set at the review. Drives the badge on the client view and the history strip; the metrics suggest an answer but the team decides.">
                <div className="space-y-3">
                  <ResultPicker value={current.result || 'pending'} suggested={suggested} onChange={result => updatePlan({ result })} />
                  <textarea rows={2} value={current.summary} onChange={e => updatePlan({ summary: e.target.value })} placeholder="One or two sentences summing the period up for the client." className={cn(inputCls, 'resize-y')} />
                </div>
              </Panel>
            </div>
          )}
        </div>
      )}

      {showNew && (
        <NewPlanModal
          service={service}
          plans={plans}
          onClose={() => setShowNew(false)}
          onCreate={addPlan}
        />
      )}

      {current && (
        <MondayPushModal
          open={showMondayPush}
          onClose={() => setShowMondayPush(false)}
          client={client}
          currentPeriod={current}
          service={service.id}
          tasks={mondayTasks}
          boardLabel={MONDAY_BOARD_LABELS[service.id]}
          groupNoun={null}
          specialistLabel={`${service.label} specialist`}
        />
      )}

      <ConfirmDialog
        open={confirmDelete && !!current}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deletePlan}
        title="Delete this period?"
        message={current ? `The ${planPeriodLabel(current)} plan goes, with its targets, structure and notes. This cannot be undone.` : ''}
      />

      {undo && (
        <UndoToast
          key={undo.key}
          message={undo.message}
          onUndo={() => { undo.restore(); setUndo(null) }}
          onDismiss={() => { undo.onGone?.(); setUndo(null) }}
        />
      )}
    </div>
  )
}

/** "a, b and c" */
const listJoin = parts => parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`

function NewPlanModal({ service, plans, onClose, onCreate }) {
  const latest = plans[0] || null
  const [mode, setMode] = useState(latest ? 'rollover' : 'blank')
  const blank = useMemo(() => createBlankPlan(service.id), [service.id])
  const [startMonth, setStartMonth] = useState(blank.startMonth)
  const [startYear, setStartYear] = useState(blank.startYear)
  const [keepItems, setKeepItems] = useState(true)
  const [keepMetrics, setKeepMetrics] = useState(true)

  const create = () => {
    if (mode === 'rollover' && latest) onCreate(rolloverPlan(latest, { keepItems, keepMetrics }))
    else onCreate(createBlankPlan(service.id, { startMonth, startYear }))
  }
  const rolled = latest ? rolloverPlan(latest) : null
  const carried = ['the strategy', 'the commercials and settings', 'the tasks and hours', keepItems && 'the structure', keepMetrics && 'the targets (without actuals)'].filter(Boolean)
  const fresh = ['the goal', !keepItems && 'the structure', !keepMetrics && 'the targets', 'the notes', 'the result', 'the summary'].filter(Boolean)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in-0 duration-200" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-lg shadow-ink/10 w-full max-w-md p-8" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-medium text-ink mb-1">New period</h3>
        <p className="text-sm text-ink-soft mb-5">{service.label} periods run {service.periodMonths} months by default; adjust the dates after creating.</p>
        {latest && (
          <div className="space-y-2 mb-5">
            <label className={cn('flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-colors', mode === 'rollover' ? 'border-ink' : 'border-sage-line hover:border-ink')}>
              <input type="radio" checked={mode === 'rollover'} onChange={() => setMode('rollover')} className="mt-1 accent-pink" />
              <div className="flex-1">
                <p className="text-sm font-medium text-ink">Roll {planPeriodLabel(latest)} forward</p>
                <p className="text-xs text-ink-soft">Creates {planPeriodLabel(rolled)}.</p>
                {mode === 'rollover' && (
                  <>
                    <div className="flex gap-4 mt-2 text-xs text-ink-soft">
                      <label className="inline-flex items-center gap-1"><input type="checkbox" checked={keepItems} onChange={e => setKeepItems(e.target.checked)} className="accent-pink" /> keep structure</label>
                      <label className="inline-flex items-center gap-1"><input type="checkbox" checked={keepMetrics} onChange={e => setKeepMetrics(e.target.checked)} className="accent-pink" /> keep targets</label>
                    </div>
                    <p className="mt-2 text-xs text-ink-soft">
                      <span className="font-medium text-ink">Carried over:</span> {listJoin(carried)}.
                      {' '}<span className="font-medium text-ink">Starts empty:</span> {listJoin(fresh)}. Not shared with the client.
                    </p>
                  </>
                )}
              </div>
            </label>
            <label className={cn('flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-colors', mode === 'blank' ? 'border-ink' : 'border-sage-line hover:border-ink')}>
              <input type="radio" checked={mode === 'blank'} onChange={() => setMode('blank')} className="mt-1 accent-pink" />
              <div>
                <p className="text-sm font-medium text-ink">Start blank</p>
                <p className="text-xs text-ink-soft">An empty plan from a month you choose.</p>
              </div>
            </label>
          </div>
        )}
        {mode === 'blank' && (
          <div className="flex gap-2 mb-5">
            <select value={startMonth} onChange={e => setStartMonth(Number(e.target.value))} className={smallInputCls}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
            <input type="number" value={startYear} onChange={e => setStartYear(Number(e.target.value))} className={cn(smallInputCls, 'w-24')} />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="inline-flex h-9 items-center rounded-full px-4 text-sm text-ink-soft hover:bg-ink/5 hover:text-ink transition-colors">Cancel</button>
          <button onClick={create} className="inline-flex h-9 items-center rounded-full bg-pink px-4 text-sm font-medium text-white hover:bg-pink-dark transition-colors">Create</button>
        </div>
      </div>
    </div>
  )
}

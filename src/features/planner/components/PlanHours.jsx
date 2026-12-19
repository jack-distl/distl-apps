// The plan's hours and tasks: the retainer to hours maths the SEO plan uses,
// and the tasks that spend those hours (pushed to Monday). Internal only.
import { useState } from 'react'
import { Plus, Trash2, StickyNote } from 'lucide-react'
import { Hint, Stat, StatRow } from '../../../components'
import { HOURLY_RATE, formatHours, formatCurrency } from '../../../lib/constants'
import { FREQUENCIES, createPlanTask, groupTasks, planTasks, taskHours, taskForLabel } from '../../../lib/planTasks'
import { optionLabel } from '../../../lib/servicePlanner'
import { Panel, smallInputCls, inputCls } from './PlanEditorParts'
import { cn } from '../../../lib/utils'

const pctInputCls = 'w-14 h-7 px-1.5 text-sm text-center tabular-nums rounded-lg border border-sage-line bg-white text-ink focus:outline-none focus:border-ink focus:ring-2 focus:ring-pink/30'

/**
 * One line ("12h left to plan · 40h planned of 52h · …"), with the workings
 * on demand: the retainer, the two buffers and the AM / specialist split.
 */
export function HoursPanel({ calc, onSetting }) {
  if (!calc) return null
  const { split } = calc
  const over = calc.remainingHours < 0
  return (
    <details className="rounded-2xl border border-sage-line bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-6 gap-y-1 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-baseline gap-2">
          <span className={cn('text-2xl font-light tabular-nums', over ? 'text-red-600' : 'text-ink')}>{formatHours(Math.abs(calc.remainingHours))}</span>
          <span className="text-sm text-ink-soft">{over ? 'over the hours available' : 'left to plan'}</span>
        </span>
        <span className="text-sm tabular-nums text-ink-soft">
          {formatHours(calc.totalTaskHours)} planned of {formatHours(calc.availableForTasks)} · {split.specialistLabel} {formatHours(calc.totalSpecialistHours)} · AM {formatHours(calc.totalAmHours)}
        </span>
        <span className="text-sm tabular-nums text-ink-faint">
          {calc.retainerAmount ? `${formatCurrency(calc.retainerAmount)}/mo × ${calc.months} mo` : 'No retainer set'}
        </span>
        <span className="ml-auto text-xs font-medium text-pink">Show workings</span>
      </summary>
      <div className="border-t border-sage-line px-5 py-5">
        {!calc.retainerAmount && (
          <p className="mb-4 text-sm text-amber-700">No retainer for this service yet. Set one in Commercials and settings, or on the client under Edit client.</p>
        )}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:divide-x md:divide-sage-line md:[&>*]:px-6 md:[&>*:first-child]:pl-0 md:[&>*:last-child]:pr-0">
          <div>
            <h3 className="text-sm font-medium text-ink mb-3">Retainer</h3>
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-ink-soft">{formatCurrency(calc.retainerAmount)}/mo × {calc.months} mo</span>
                <span className="font-medium text-ink">{formatCurrency(calc.gross)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-soft">÷ ${HOURLY_RATE}/hr</span>
                <span className="font-medium text-ink">{formatHours(calc.baseHours)}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-ink mb-3">Buffers</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-soft inline-flex items-center gap-1">Ad hoc <Hint>Hours held back for unplanned requests during the period, so the tasks do not use every hour.</Hint></span>
                <div className="flex items-center gap-2">
                  <input type="number" min={0} max={100} value={calc.adHocPercent} onChange={e => onSetting('adHocPercent', Number(e.target.value) || 0)} className={pctInputCls} aria-label="Ad hoc percent" />
                  <span className="text-xs text-ink-faint">%</span>
                  <span className="w-16 text-right text-ink-faint tabular-nums">−{formatHours(calc.bufferHours)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-soft inline-flex items-center gap-1">Account management <Hint>Hours reserved for account management, taken from the AM's time before the tasks are planned.</Hint></span>
                <div className="flex items-center gap-2">
                  <input type="number" min={0} max={100} value={calc.accountManagementPercent} onChange={e => onSetting('accountManagementPercent', Number(e.target.value) || 0)} className={pctInputCls} aria-label="Account management percent" />
                  <span className="text-xs text-ink-faint">%</span>
                  <span className="w-16 text-right text-ink-faint tabular-nums">−{formatHours(calc.accountManagementHours)}</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-ink mb-3">Available</h3>
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between"><span className="text-ink-soft">Base hours</span><span>{formatHours(calc.baseHours)}</span></div>
              <div className="flex justify-between text-ink-faint"><span>Ad hoc</span><span>−{formatHours(calc.bufferHours)}</span></div>
              <div className="flex justify-between text-ink-faint"><span>Account management</span><span>−{formatHours(calc.accountManagementHours)}</span></div>
              <div className="flex justify-between border-t border-sage-line pt-1.5">
                <span className="font-medium text-ink">Available for tasks</span>
                <span className="font-medium text-ink">{formatHours(calc.availableForTasks)}</span>
              </div>
            </div>
          </div>
        </div>

        <section className="mt-6">
          <h3 className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink">
            AM / {split.specialistLabel.toLowerCase()} split
            <Hint>How the task hours divide between account management and delivery. The target follows the DM Client Health Check in Monday: {Math.round(split.am * 100)}% AM, {Math.round(split.specialist * 100)}% {split.specialistLabel.toLowerCase()}.</Hint>
          </h3>
          <StatRow columns={4}>
            <Stat size="sm" label={`${split.specialistLabel} hours`} value={formatHours(calc.totalSpecialistHours)} sub={`Ideal: ${formatHours(calc.idealSpecialistHours)} (${Math.round(split.specialist * 100)}%)`} />
            <Stat size="sm" label="AM hours" value={formatHours(calc.totalAmHours)} sub={`Ideal: ${formatHours(calc.idealAmHours)} (${Math.round(split.am * 100)}%)`} />
            <Stat size="sm" label="Total planned" value={formatHours(calc.totalTaskHours)} sub={`of ${formatHours(calc.availableForTasks)} available`} />
            <div className="min-w-0">
              <p className="text-sm text-ink-soft">Left</p>
              <p className={cn('mt-1.5 text-2xl font-light leading-none tracking-tight tabular-nums', over ? 'text-red-600' : 'text-emerald-600')}>{formatHours(calc.remainingHours)}</p>
              <p className="mt-2 text-xs text-ink-faint">left to plan</p>
            </div>
          </StatRow>
        </section>
      </div>
    </details>
  )
}

/**
 * The tasks, grouped by what they are for: Account work first, then each
 * campaign, channel or flow on the plan. Hours are for the whole period.
 */
export function TasksEditor({ service, plan, onChange, action }) {
  const tasks = planTasks(plan)
  const split = service?.hours?.specialistLabel || 'Specialist'
  const setTasks = next => onChange(next)
  const update = (id, patch) => setTasks(tasks.map(t => (t.id === id ? { ...t, ...patch } : t)))
  const remove = id => setTasks(tasks.filter(t => t.id !== id))
  const add = (itemId, preset = {}) => setTasks([...tasks, createPlanTask({ itemId, ...preset })])
  const presets = (service?.taskPresets || []).filter(p => !tasks.some(t => (t.task || '').trim().toLowerCase() === p.task.toLowerCase()))

  return (
    <Panel
      title="Tasks and hours"
      hint="Internal only. The work that spends the retainer, with hours for the whole period. Push to Monday creates each task as a subitem on the service's board."
      action={action}
    >
      <div className="space-y-5">
        {groupTasks(plan).map(group => {
          const label = group.item ? taskForLabel(plan, service, { itemId: group.itemId }) : 'Account work'
          const subtotal = group.tasks.reduce((sum, t) => sum + taskHours(t), 0)
          if (group.item && !group.tasks.length) {
            return (
              <div key={group.itemId} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-soft">{label}</span>
                <button type="button" onClick={() => add(group.itemId)} className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-ink"><Plus size={12} /> Add a task</button>
              </div>
            )
          }
          return (
            <div key={group.itemId || 'account'}>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h4 className="text-sm font-medium text-ink">{label}</h4>
                <span className="text-xs tabular-nums text-ink-faint">{formatHours(subtotal)}</span>
              </div>
              {group.tasks.length > 0 && (
                <div className="hidden sm:grid grid-cols-[1fr_7.5rem_4.5rem_4.5rem_4rem] gap-2 px-1 pb-1 text-xs text-ink-faint">
                  <span>Task</span><span>How often</span><span>AM hrs</span><span>{split} hrs</span><span />
                </div>
              )}
              <div className="space-y-1.5">
                {group.tasks.map(t => <TaskRow key={t.id} task={t} onChange={patch => update(t.id, patch)} onRemove={() => remove(t.id)} />)}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => add(group.itemId)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-ink-soft hover:bg-ink/5 hover:text-ink"><Plus size={12} /> Add a task</button>
                {!group.item && presets.map(p => (
                  <button key={p.task} type="button" onClick={() => add(null, p)} className="rounded-full border border-sage-line px-2.5 py-1 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink">
                    {p.task} <span className="text-ink-faint">· {optionLabel(FREQUENCIES, p.frequency).toLowerCase()}</span>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

function TaskRow({ task, onChange, onRemove }) {
  const [open, setOpen] = useState(false)
  const hasNote = !!(task.description || task.internalNotes)
  const hrs = key => (
    <input
      type="number" min={0} step={0.5}
      value={task[key] || ''}
      placeholder="0"
      onChange={e => onChange({ [key]: e.target.value === '' ? 0 : Number(e.target.value) })}
      className={cn(smallInputCls, 'w-full tabular-nums')}
    />
  )
  return (
    <div className="rounded-xl border border-sage-line/70 p-1.5">
      <div className="grid grid-cols-2 sm:grid-cols-[1fr_7.5rem_4.5rem_4.5rem_4rem] items-center gap-2">
        <input type="text" value={task.task} onChange={e => onChange({ task: e.target.value })} placeholder="e.g. Monthly reporting" className={cn(smallInputCls, 'col-span-2 sm:col-span-1 w-full')} />
        <select value={task.frequency || 'once'} onChange={e => onChange({ frequency: e.target.value })} className={cn(smallInputCls, 'w-full')} aria-label="How often">
          {FREQUENCIES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <div className="flex items-center gap-1.5 sm:contents">
          {hrs('amHours')}
          {hrs('specialistHours')}
        </div>
        <div className="flex items-center justify-end gap-0.5">
          <button type="button" onClick={() => setOpen(o => !o)} title="Details and internal notes" aria-label="Details and internal notes" className={cn('rounded-lg p-1.5 hover:bg-ink/5', hasNote || open ? 'text-ink' : 'text-ink-faint')}><StickyNote size={14} /></button>
          <button type="button" onClick={onRemove} title="Remove task" aria-label="Remove task" className="rounded-lg p-1.5 text-ink-faint hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /></button>
        </div>
      </div>
      {open && (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <textarea rows={2} value={task.description} onChange={e => onChange({ description: e.target.value })} placeholder="Details for the specialist" className={cn(inputCls, 'resize-y')} />
          <textarea rows={2} value={task.internalNotes} onChange={e => onChange({ internalNotes: e.target.value })} placeholder="Internal notes" className={cn(inputCls, 'resize-y')} />
          <p className="sm:col-span-2 text-xs text-ink-faint">Both go on the Monday subitem as an update when it is pushed.</p>
        </div>
      )}
    </div>
  )
}

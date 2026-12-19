// POST /api/monday/push
// Creates a plan's tasks as subitems under a chosen Monday parent item, on the
// board for the plan's service (see _lib/boards.js): the SEO plan pushes to
// SEO Project Management, Google Ads, Paid social, Organic social and Email
// to their own "Ongoing" boards.
//
// Body:
//   {
//     service: "seo" | "google_ads" | "paid_social" | "organic_social" | "email",  // default seo
//     parentItemId: "123456",
//     period: { startMonth, startYear, endMonth, endYear },   // 1-based months
//     tasks: [ { name, objectiveTitle, hours, amHours, specialistHours, frequency, description, internalNotes } ],
//     amPersonId, specialistPersonId,                         // optional (seoPersonId still accepted)
//   }
//
// Each task becomes a subitem with its name, estimated hours (AM + specialist),
// a Scheduled For range, the board's "Scheduled" status, its frequency where
// the board has one, and the AM and/or specialist assigned by the task's
// hours. One-off tasks land on single working days spread evenly across the
// period; recurring tasks (weekly, monthly, quarterly) span the whole period.
// What the task is for (objective, campaign, channel) goes in the Objective
// column on the SEO board, and in the update on the others. The task's
// details and internal notes are posted as an update on the subitem.
//
// A task whose name is already a subitem under the parent is skipped, so a
// second push never doubles up.

import { MondayClient } from './_lib/monday-client.js'
import { boardFor } from './_lib/boards.js'
import { requireUser } from '../_lib/auth.js'

const RECURRING = new Set(['weekly', 'monthly', 'quarterly'])

export default async function handler(req, res) {
  if (!(await requireUser(req, res))) return
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { service, parentItemId, period, tasks, amPersonId } = req.body || {}
    const specialistPersonId = req.body?.specialistPersonId || req.body?.seoPersonId
    const board = boardFor(service)

    if (!board) return res.status(400).json({ error: 'Unknown service' })
    if (!parentItemId) {
      return res.status(400).json({ error: 'parentItemId is required' })
    }
    if (!Array.isArray(tasks) || tasks.length === 0) {
      return res.status(400).json({ error: 'tasks must be a non-empty array' })
    }
    if (!period || !period.startMonth || !period.startYear || !period.endMonth || !period.endYear) {
      return res.status(400).json({ error: 'period with start/end month+year is required' })
    }

    const client = new MondayClient()

    // What is already under the client on Monday: those are skipped.
    let existing = new Set()
    try {
      existing = await client.listSubitemNames(parentItemId)
    } catch (err) {
      // Not fatal: without the list the push just cannot skip duplicates.
      console.warn('Could not read existing subitems:', err.message)
    }

    const plan = planSubitems(board, period, tasks, { amPersonId, specialistPersonId, existing })
    const results = []
    const errors = []
    const skipped = plan.filter(p => p.skip).map(p => p.task.name)

    // Sequential creation to respect Monday's complexity/rate limits.
    for (const { task, columnValues, skip } of plan) {
      if (skip) continue
      try {
        const subitemId = await client.createSubitem({
          parentItemId,
          name: task.name || 'Untitled task',
          columnValues,
        })

        // Brief the specialist in the subitem's updates. A failure here must
        // not lose the subitem, so it is reported separately.
        const body = buildUpdateBody(task, { withFor: !board.columns.objective })
        let updatePosted = false
        if (subitemId && body) {
          try {
            await client.createUpdate({ itemId: subitemId, body })
            updatePosted = true
          } catch (err) {
            console.error(`Failed to post update on "${task.name}":`, err)
            // created: the subitem exists, so a retry must not send it again.
            errors.push({ name: task.name, error: `Subitem created, but its update failed: ${err.message}`, created: true })
          }
        }
        results.push({ name: task.name, subitemId, updatePosted })
      } catch (err) {
        console.error(`Failed to create subitem "${task.name}":`, err)
        errors.push({ name: task.name, error: err.message })
      }
    }

    res.json({
      success: errors.length === 0,
      board: board.label,
      parentItemId: String(parentItemId),
      created: results.length,
      updatesPosted: results.filter(r => r.updatePosted).length,
      skipped,
      failed: errors.filter(e => !e.created).length,
      results,
      errors,
    })
  } catch (err) {
    console.error('Monday push error:', err)
    res.status(500).json({ error: err.message })
  }
}

// ─── Subitems ───────────────────────────────────────────────
// Turn the tasks into column values for one board. Pure, so the tests can
// check every board's mapping without Monday.
export function planSubitems(board, period, tasks, { amPersonId, specialistPersonId, existing = new Set() } = {}) {
  const cols = board.columns
  const span = periodSpan(period)
  const oneOffs = tasks.filter(t => !RECURRING.has(t.frequency))
  const schedule = buildSchedule(period, oneOffs.length)
  let o = 0

  return tasks.map(task => {
    const recurring = RECURRING.has(task.frequency)
    const when = recurring ? span : schedule[o++]
    const amHours = Number(task.amHours) || 0
    const specialistHours = Number(task.specialistHours ?? task.seoHours) || 0
    const hours = Number(task.hours) || amHours + specialistHours

    const columnValues = {
      [cols.hours]: String(hours),
      [cols.timeline]: { from: when.from, to: when.to },
      [cols.status]: { label: board.statusLabel },
    }
    if (cols.objective) columnValues[cols.objective] = task.objectiveTitle || ''

    const freqLabel = board.freqLabels?.[task.frequency || 'once']
    if (cols.freq && freqLabel && task.frequency) columnValues[cols.freq] = { label: freqLabel }

    // AM if the task has AM hours, the specialist if it has specialist hours, both if both.
    const assignees = []
    if (amPersonId && amHours > 0) assignees.push(amPersonId)
    if (specialistPersonId && specialistHours > 0) assignees.push(specialistPersonId)
    const unique = [...new Set(assignees)]
    if (cols.assignee && unique.length) {
      columnValues[cols.assignee] = { personsAndTeams: unique.map(id => ({ id: Number(id), kind: 'person' })) }
    }

    const skip = existing.has(String(task.name || '').trim())
    return { task, columnValues, skip }
  })
}

// ─── Update body ────────────────────────────────────────────
// Monday renders updates as HTML. Every field is optional; when none is
// filled in no update is posted at all. `withFor` adds what the task is for
// (on boards with no Objective column).
export function buildUpdateBody(task, { withFor = false } = {}) {
  const parts = []
  const forWhat = withFor ? (task.objectiveTitle || '').trim() : ''
  if (forWhat) parts.push(`<b>For:</b> ${escapeHtml(forWhat)}`)
  const details = (task.description || '').trim()
  const notes = (task.internalNotes || '').trim()
  if (details) parts.push(`<b>Details:</b> ${escapeHtml(details)}`)
  if (notes) parts.push(`<b>Internal notes:</b> ${escapeHtml(notes)}`)
  return parts.join('<br/><br/>')
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>')
}

// ─── Task spacing ───────────────────────────────────────────
// Periods only carry month/year, so derive a concrete Mon–Fri working-day range
// (first day of the start month → last day of the end month) and spread N tasks
// evenly across it by count, in the order they arrive.
export function buildSchedule(period, n) {
  const { startMonth, startYear, endMonth, endYear } = period

  // Month ints are 1-based in the app; JS Date months are 0-based.
  const periodStart = new Date(startYear, startMonth - 1, 1)
  const periodEnd = new Date(endYear, endMonth, 0) // day 0 of next month = last day of end month

  const workingDays = []
  for (let d = new Date(periodStart); d <= periodEnd; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay()
    if (dow >= 1 && dow <= 5) workingDays.push(toIso(d))
  }

  // Guard: no working days (shouldn't happen for a real month) — use the period start.
  if (workingDays.length === 0) {
    const day = toIso(periodStart)
    return Array.from({ length: n }, () => ({ from: day, to: day }))
  }

  const W = workingDays.length

  // Single-day events: each task lands on one working day, spaced evenly across the period.
  return Array.from({ length: n }, (_, i) => {
    const idx = n === 1 ? 0 : Math.round((i * (W - 1)) / (n - 1))
    const day = workingDays[idx]
    return { from: day, to: day }
  })
}

// The whole period as one range (first working day to last), for recurring tasks.
export function periodSpan(period) {
  const days = workingDays(period)
  return { from: days[0], to: days[days.length - 1] }
}

function workingDays({ startMonth, startYear, endMonth, endYear }) {
  const start = new Date(startYear, startMonth - 1, 1)
  const end = new Date(endYear, endMonth, 0)
  const days = []
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay()
    if (dow >= 1 && dow <= 5) days.push(toIso(d))
  }
  return days.length ? days : [toIso(start)]
}

function toIso(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

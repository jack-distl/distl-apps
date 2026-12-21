// Hours left in a client's support block, from WorkflowMax.
//
// A block is a WorkflowMax job with "block" in its name (like "10 Hour
// Website Support Block" or "Studio Block (Summit Group)"). Its tasks carry
// the block as estimated minutes and the time used as actual minutes. The
// daily sync (api/wfm.js) keeps one row per open block; the client hub shows
// what's left across the client's open blocks and a Top up email.
//
// Shared by api/wfm.js, api/hub.js and the hub screens, tested by
// `pnpm test:wfm`.

export const TOP_UP_EMAIL = 'help@distl.com.au'

const BLOCK = /\bblock\b/i

/** True for a WorkflowMax job that is a block of hours. */
export const isBlockJob = job => BLOCK.test(String(job?.name || ''))

const minutes = v => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : 0)

/**
 * The open block jobs from a page of WorkflowMax jobs (with tasks), as the
 * rows the sync saves: { job_uuid, job_number, name, client_uuid,
 * block_minutes, used_minutes }. Jobs with no estimate are skipped: there's
 * no block to count down.
 */
export function blocksFromJobs(jobs = []) {
  const out = []
  for (const j of jobs) {
    if (!j?.uuid || !isBlockJob(j) || j.completedDate) continue
    const tasks = Array.isArray(j.tasks) ? j.tasks : []
    const block = tasks.reduce((s, t) => s + minutes(t.estimatedMinutes), 0)
    if (!block) continue
    out.push({
      job_uuid: String(j.uuid),
      job_number: j.jobNumber ? String(j.jobNumber) : null,
      name: String(j.name).slice(0, 200),
      client_uuid: String(j.clientUUID || j.client?.uuid || ''),
      block_minutes: block,
      used_minutes: tasks.reduce((s, t) => s + minutes(t.actualMinutes), 0),
    })
  }
  return out.filter(b => b.client_uuid)
}

const hrs = m => Math.round((m / 60) * 10) / 10

/**
 * What the hub shows for one client's blocks: hours in the blocks, used and
 * left (never below zero), how far over if they are, and when it was synced.
 * Null with no blocks, so the panel stays hidden.
 */
export function hoursSummary(blocks = [], syncedAt = null) {
  if (!blocks.length) return null
  const block = blocks.reduce((s, b) => s + minutes(b.block_minutes), 0)
  const used = blocks.reduce((s, b) => s + minutes(b.used_minutes), 0)
  return {
    blockHours: hrs(block),
    usedHours: hrs(used),
    leftHours: hrs(Math.max(0, block - used)),
    overHours: hrs(Math.max(0, used - block)),
    usedShare: block ? Math.min(1, used / block) : 1,
    asOf: syncedAt || blocks.map(b => b.synced_at).filter(Boolean).sort().pop() || null,
  }
}

/** "3.1 hours", "1 hour", "0 hours". */
export const hoursLabel = h => `${h} ${h === 1 ? 'hour' : 'hours'}`

/** The prefilled Top up email: to help@, with the client and what's left. */
export function topUpMailto(clientName, summary, from = '') {
  const name = String(clientName || '').trim() || 'our account'
  const subject = `Top up our hours: ${name}`
  const lines = [
    'Hi Distl team,',
    '',
    `We'd like to top up our block of hours for ${name}.`,
    summary ? `The hub shows ${hoursLabel(summary.leftHours)} left of ${hoursLabel(summary.blockHours)}.` : '',
    '',
    'How many hours we would like:',
    '',
    'Thanks,',
    from || '',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '')
  return `mailto:${TOP_UP_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}

/** Simple name match for suggesting a WorkflowMax client for an app client. */
export function nameScore(a, b) {
  const words = s => new Set(String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z0-9]+/).filter(w => w.length > 2 && !['the', 'and', 'pty', 'ltd', 'group'].includes(w)))
  const A = words(a), B = words(b)
  if (!A.size || !B.size) return 0
  let hit = 0
  for (const w of A) if (B.has(w)) hit++
  return hit / Math.max(A.size, B.size)
}

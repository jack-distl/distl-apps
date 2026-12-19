// The Monday boards a plan can push to, with the subitem column ids on each
// board's subitems board. Only the SEO plan pushes: the other plans have no
// big list of tasks to send in one go (Jack, 19 Dec 2026). Kept as a table so
// another board is one entry if that changes. Read from Monday on 19 Dec 2026.
//
//   seo   SEO Project Management   (subitems 1873344886)
//
// `objective`: a text column for what the task is for; without one it goes
// in the update on the subitem instead.
// `freq`: the frequency status column and its labels. A task with no
// frequency (or one the board has no label for) leaves the column empty.

export const MONDAY_BOARDS = {
  seo: {
    label: 'SEO Project Management',
    boardId: '1873344869',
    groupIds: ['duplicate_of_andy'], // Active Clients Accounts
    columns: { objective: 'text', hours: 'numbers2', timeline: 'timeline', status: 'status_1', assignee: 'person', freq: 'color' },
    statusLabel: 'Scheduled',
    freqLabels: { weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' },
  },
}

/** The board for a service; the SEO board when none is named (older callers). */
export function boardFor(service) {
  return MONDAY_BOARDS[service || 'seo'] || null
}

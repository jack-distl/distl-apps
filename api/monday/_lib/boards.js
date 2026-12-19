// The Monday boards each plan pushes to, one per service, with the subitem
// column ids on each board's subitems board. Read from Monday on 19 Dec 2026
// (Marketing workspace). The column ids differ board to board, so everything
// the push writes is named here and nowhere else.
//
//   seo             SEO Project Management          (subitems 1873344886)
//   google_ads      Google Ads - Ongoing Campaigns  (subitems 3518097583)
//   paid_social     Paid Media - Ongoing Campaigns  (subitems 3565835083)
//   organic_social  Organic Socials - Ongoing Clients (subitems 3484044779)
//   email           Email Direct Marketing (EDM) - Ongoing Clients (subitems 9692672164)
//
// `objective`: a text column for what the task is for. Only the SEO board has
// one; on the others it goes in the update on the subitem instead.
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
  google_ads: {
    label: 'Google Ads - Ongoing Campaigns',
    boardId: '3518097531',
    groupIds: ['topics'], // Active Client Accounts
    columns: { hours: 'numbers', timeline: 'scheduled_for', status: 'status2', assignee: 'person', freq: 'status_13' },
    statusLabel: 'Scheduled',
    freqLabels: { once: 'One-Off', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' },
  },
  paid_social: {
    label: 'Paid Media - Ongoing Campaigns',
    boardId: '3565835048',
    groupIds: ['topics', 'new_group__1'], // Active Client Accounts - Meta, - Pinterest
    columns: { hours: 'numbers', timeline: 'scheduled_for', status: 'status2', assignee: 'person', freq: 'status_13' },
    statusLabel: 'Scheduled',
    freqLabels: { once: 'One-Off', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' },
  },
  organic_social: {
    label: 'Organic Socials - Ongoing Clients',
    boardId: '3484029825',
    groupIds: ['topics'], // Active Clients
    columns: { hours: 'numbers99', timeline: 'scheduled_for', status: 'status_1', assignee: 'person', freq: 'dup__of_progress' },
    statusLabel: 'Scheduled',
    freqLabels: { once: 'One-off', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' },
  },
  email: {
    label: 'Email Direct Marketing (EDM) - Ongoing Clients',
    boardId: '9692672105',
    groupIds: ['topics'], // Active Clients
    columns: { hours: 'numbers99', timeline: 'scheduled_for', status: 'status_1', assignee: 'person', freq: 'dup__of_progress' },
    statusLabel: 'Scheduled',
    freqLabels: { once: 'One-off', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' },
  },
}

/** The board for a service; the SEO board when none is named (older callers). */
export function boardFor(service) {
  return MONDAY_BOARDS[service || 'seo'] || null
}

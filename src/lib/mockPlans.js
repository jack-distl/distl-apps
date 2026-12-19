// Mock Service Planner data for `pnpm dev` (no WordPress). Keyed by client id
// from mockData.js, then service. Shapes match useServicePlans' frontend model.

const ids = (() => { let n = 0; return () => `mock-plan-${++n}` })()

const acmeGoogleQ2 = {
  id: ids(), service: 'google_ads', startMonth: 4, startYear: 2026, endMonth: 6, endYear: 2026,
  tier: 2, isPublished: true, result: 'met',
  goal: 'Match last quarter’s 140 enquiries while bringing cost per lead under $85',
  strategy: 'Split brand and non-brand search so the non-brand budget is protected. Move renovation campaigns to target-CPA bidding once each has 30 conversions. Add a Performance Max campaign for the new bathrooms range with dedicated landing pages.',
  summary: 'Enquiries came in ahead of target and cost per lead fell as the renovation campaigns left their learning phase.',
  retainer: 2500, mediaSpend: 9000, settings: { benchmarking: false },
  items: [
    { id: ids(), kind: 'campaign', title: 'Brand search', description: 'Protects the brand term and catches people who saw us elsewhere.', status: 'live', detail: { stage: 'conversion', type: 'search', audience: 'Perth metro · brand terms', share: 10 } },
    { id: ids(), kind: 'campaign', title: 'Renovations · Kitchens', description: 'Exact and phrase match on kitchen renovation terms, target-CPA bidding.', status: 'live', detail: { stage: 'conversion', type: 'search', audience: 'Perth metro · in-market for renovations', share: 35 } },
    { id: ids(), kind: 'campaign', title: 'Renovations · Bathrooms', description: 'New range. Search plus a Performance Max feed of finished projects.', status: 'live', detail: { stage: 'conversion', type: 'performance-max', audience: 'Perth metro', share: 30 } },
    { id: ids(), kind: 'campaign', title: 'Project showcase', description: 'YouTube and Display remarketing to site visitors who did not enquire.', status: 'live', detail: { stage: 'consideration', type: 'youtube', audience: 'Site visitors, 30 days', share: 15 } },
    { id: ids(), kind: 'campaign', title: 'Northern suburbs reach', description: 'Display prospecting into the new service area.', status: 'paused', detail: { stage: 'awareness', type: 'display', audience: 'Joondalup to Two Rocks · homeowners', share: 10 } },
  ],
  metrics: [
    { id: ids(), label: 'Leads', unit: 'number', target: 140, actual: 163, lowerIsBetter: false, isPrimary: true, note: 'Form fills plus tracked calls over 60 seconds.' },
    { id: ids(), label: 'Cost per lead', unit: 'currency', target: 85, actual: 71.4, lowerIsBetter: true, isPrimary: false, note: '' },
    { id: ids(), label: 'Impression share', unit: 'percent', target: 60, actual: 64, lowerIsBetter: false, isPrimary: false, note: 'Non-brand search only.' },
  ],
  log: [
    { id: ids(), kind: 'action', body: 'Rebuilt the renovation campaigns into kitchens and bathrooms with their own landing pages and budgets.', isClient: true },
    { id: ids(), kind: 'action', body: 'Moved kitchens to target-CPA bidding in May once it had 30 conversions; bathrooms followed in June.', isClient: true },
    { id: ids(), kind: 'action', body: 'Added 214 negative keywords from the search term audits, mostly DIY and job-seeker queries.', isClient: true },
    { id: ids(), kind: 'outcome', body: '163 enquiries against a target of 140, and cost per lead down from $96 to $71 as the campaigns left their learning phase.', isClient: true },
    { id: ids(), kind: 'outcome', body: 'The bathrooms Performance Max campaign delivered 31 enquiries in its first full month.', isClient: true },
    { id: ids(), kind: 'recommendation', body: 'Lift the media budget to $11,000 in Q3 to hold impression share through the spring renovation season.', isClient: true },
    { id: ids(), kind: 'recommendation', body: 'Test a lead form extension on the kitchens campaign to capture mobile enquiries without a landing page visit.', isClient: true },
    { id: ids(), kind: 'learning', body: 'Calls convert at twice the rate of forms for this account; keep call tracking as the primary conversion.', isClient: false },
  ],
}

const acmeGoogleQ3 = {
  id: ids(), service: 'google_ads', startMonth: 7, startYear: 2026, endMonth: 9, endYear: 2026,
  tier: 2, isPublished: true, result: 'pending',
  goal: '180 enquiries at or under $75 each through the spring renovation season',
  strategy: 'Hold the Q2 structure, lift budget into kitchens and bathrooms for spring, and re-launch the northern suburbs awareness campaign as YouTube in-feed rather than Display.',
  summary: '',
  retainer: 2500, mediaSpend: 11000, settings: { benchmarking: false },
  items: [
    { id: ids(), kind: 'campaign', title: 'Brand search', description: 'Protects the brand term.', status: 'live', detail: { stage: 'conversion', type: 'search', audience: 'Perth metro · brand terms', share: 10 } },
    { id: ids(), kind: 'campaign', title: 'Renovations · Kitchens', description: 'Target-CPA, now with a lead form extension test.', status: 'live', detail: { stage: 'conversion', type: 'search', audience: 'Perth metro · in-market for renovations', share: 35 } },
    { id: ids(), kind: 'campaign', title: 'Renovations · Bathrooms', description: 'Search plus Performance Max.', status: 'live', detail: { stage: 'conversion', type: 'performance-max', audience: 'Perth metro', share: 30 } },
    { id: ids(), kind: 'campaign', title: 'Project showcase', description: 'Remarketing to site visitors.', status: 'live', detail: { stage: 'consideration', type: 'youtube', audience: 'Site visitors, 30 days', share: 10 } },
    { id: ids(), kind: 'campaign', title: 'Northern suburbs reach', description: 'YouTube in-feed prospecting into the new service area.', status: 'planned', detail: { stage: 'awareness', type: 'youtube', audience: 'Joondalup to Two Rocks · homeowners', share: 15 } },
  ],
  metrics: [
    { id: ids(), label: 'Leads', unit: 'number', target: 180, actual: 97, lowerIsBetter: false, isPrimary: true, note: 'To end of August.' },
    { id: ids(), label: 'Cost per lead', unit: 'currency', target: 75, actual: 78.2, lowerIsBetter: true, isPrimary: false, note: '' },
    { id: ids(), label: 'Impression share', unit: 'percent', target: 65, actual: null, lowerIsBetter: false, isPrimary: false, note: '' },
  ],
  log: [
    { id: ids(), kind: 'action', body: 'Budget lifted to $11,000 a month from 1 July, weighted to kitchens and bathrooms.', isClient: true },
    { id: ids(), kind: 'action', body: 'Lead form extension live on the kitchens campaign since mid July.', isClient: true },
    { id: ids(), kind: 'outcome', body: 'On track on volume at the mid-point; cost per lead a little above target while the extra budget settles.', isClient: true },
  ],
}

const acmePaidSocial = {
  id: ids(), service: 'paid_social', startMonth: 7, startYear: 2026, endMonth: 9, endYear: 2026,
  tier: 1, isPublished: false, result: 'pending',
  goal: 'Benchmark the first full quarter: 40 enquiries from Meta at under $90 each',
  strategy: 'Four weeks of awareness and traffic first so the pixel learns, then add the conversion ad set. Creative built from the Q2 kitchen and bathroom project photography.',
  summary: '',
  retainer: 1800, mediaSpend: 4000, settings: { creatives: 10, benchmarking: true },
  items: [
    { id: ids(), kind: 'campaign', title: 'Project reels · awareness', description: 'Before-and-after reels to homeowners in the service area.', status: 'live', detail: { stage: 'awareness', type: 'meta', audience: 'Homeowners 30–60 · Perth metro', share: 40 } },
    { id: ids(), kind: 'campaign', title: 'Enquiry · lead form', description: 'Instant form to warm audiences after the learning month.', status: 'planned', detail: { stage: 'conversion', type: 'meta', audience: 'Video viewers and site visitors', share: 60 } },
  ],
  metrics: [
    { id: ids(), label: 'Leads', unit: 'number', target: 40, actual: null, lowerIsBetter: false, isPrimary: true, note: '' },
    { id: ids(), label: 'Cost per lead', unit: 'currency', target: 90, actual: null, lowerIsBetter: true, isPrimary: false, note: '' },
  ],
  log: [
    { id: ids(), kind: 'action', body: 'Pixel and conversions API installed; awareness campaign live from 8 July.', isClient: true },
  ],
}

const swanSocial = {
  id: ids(), service: 'organic_social', startMonth: 7, startYear: 2026, endMonth: 12, endYear: 2026,
  tier: 2, isPublished: true, result: 'pending',
  goal: 'Make Instagram the place Perth beer drinkers find out what’s pouring, and grow it 20% by Christmas',
  strategy: 'Instagram carries the brand: what is pouring, the people, the brewery. Facebook is for events and the community. Two quarterly shoots feed a bank of reels and stills; the specialist posts three times a week and the taproom team supplies stories.',
  summary: '',
  retainer: 4000, mediaSpend: null, settings: { postsPerMonth: 12, shoots: 'quarterly', tone: 'Friendly, dry, never salesy' },
  items: [
    { id: ids(), kind: 'channel', title: 'Instagram', description: 'The brand channel.', status: 'live', detail: { platform: 'instagram', goal: 'Grow to 6,000 followers with engagement above 4%', cadence: 8 } },
    { id: ids(), kind: 'channel', title: 'Facebook', description: 'Events and community.', status: 'live', detail: { platform: 'facebook', goal: 'Fill taproom events; 30% of event RSVPs from Facebook', cadence: 4 } },
    { id: ids(), kind: 'pillar', title: 'What’s pouring', description: 'New releases, seasonal beers, tasting notes.', status: 'live', detail: { share: 40, formats: 'Reels, carousels' } },
    { id: ids(), kind: 'pillar', title: 'The people', description: 'Brewers, taproom crew, regulars.', status: 'live', detail: { share: 25, formats: 'Reels, stories' } },
    { id: ids(), kind: 'pillar', title: 'Taproom life', description: 'Events, food trucks, live music.', status: 'live', detail: { share: 25, formats: 'Stories, events, stills' } },
    { id: ids(), kind: 'pillar', title: 'How it’s made', description: 'Process and ingredients.', status: 'live', detail: { share: 10, formats: 'Carousels' } },
  ],
  metrics: [
    { id: ids(), label: 'Instagram followers', unit: 'number', target: 6000, actual: 5320, lowerIsBetter: false, isPrimary: true, note: 'From 5,000 at the start of July.' },
    { id: ids(), label: 'Engagement rate', unit: 'percent', target: 4, actual: 4.6, lowerIsBetter: false, isPrimary: false, note: '' },
    { id: ids(), label: 'Organic reach', unit: 'number', target: 45000, actual: 38900, lowerIsBetter: false, isPrimary: false, note: 'Monthly average.' },
  ],
  log: [
    { id: ids(), kind: 'action', body: 'July shoot delivered 54 stills and 9 reels; the “What’s pouring” pillar is now fully carried by shot content.', isClient: true },
    { id: ids(), kind: 'action', body: 'Profile refreshed: new bio, story highlights for beers, events and visiting.', isClient: true },
    { id: ids(), kind: 'outcome', body: 'Reels of new releases are the best performing format by a distance; the August hazy launch reel reached 41,000 accounts.', isClient: true },
    { id: ids(), kind: 'recommendation', body: 'Shift two of the monthly carousel slots to reels for the rest of the period.', isClient: true },
    { id: ids(), kind: 'learning', body: 'Posts before 5pm on Friday outperform every other slot for this account.', isClient: false },
  ],
}

const dentalEmail = {
  id: ids(), service: 'email', startMonth: 7, startYear: 2026, endMonth: 9, endYear: 2026,
  tier: 2, isPublished: true, result: 'pending',
  goal: 'Get the recall and new-patient flows live and bring 60 lapsed patients back through email',
  strategy: 'Two automations carry the programme: a recall series for patients overdue for a check-up and a welcome series for new patients. Monthly newsletters stay short and lead with one service.',
  summary: '',
  retainer: 2000, mediaSpend: null, settings: { audience: 'b2c', esp: 'mailchimp', campaignsPerMonth: 2, templates: 2 },
  items: [
    { id: ids(), kind: 'flow', title: 'Recall series', description: 'Three emails for patients 6, 7 and 9 months since their last visit.', status: 'live', detail: { trigger: 'Last visit 6 months ago', emails: 3 } },
    { id: ids(), kind: 'flow', title: 'New patient welcome', description: 'What to expect, meet the team, book your next visit.', status: 'live', detail: { trigger: 'First appointment completed', emails: 3 } },
    { id: ids(), kind: 'flow', title: 'Whitening follow-up', description: 'Aftercare and a top-up offer.', status: 'planned', detail: { trigger: 'Whitening appointment completed', emails: 2 } },
    { id: ids(), kind: 'campaign', title: 'Dental Health Week', description: 'Kids’ check-up push across all three practices.', status: 'ended', detail: { segment: 'Families' } },
    { id: ids(), kind: 'campaign', title: 'Invisalign open evening', description: 'Invitations and a follow-up to non-attendees.', status: 'live', detail: { segment: 'Adults 25–45, no ortho history' } },
  ],
  metrics: [
    { id: ids(), label: 'Lapsed patients rebooked', unit: 'number', target: 60, actual: 38, lowerIsBetter: false, isPrimary: true, note: 'From the recall series.' },
    { id: ids(), label: 'Open rate', unit: 'percent', target: 45, actual: 51, lowerIsBetter: false, isPrimary: false, note: '' },
    { id: ids(), label: 'Click rate', unit: 'percent', target: 3, actual: 2.4, lowerIsBetter: false, isPrimary: false, note: '' },
    { id: ids(), label: 'Unsubscribe rate', unit: 'percent', target: 0.3, actual: 0.2, lowerIsBetter: true, isPrimary: false, note: '' },
  ],
  log: [
    { id: ids(), kind: 'action', body: 'Both templates built in Stripo and approved; recall and welcome flows live in Mailchimp from 21 July.', isClient: true },
    { id: ids(), kind: 'outcome', body: 'Recall email two (the direct “book online” one) is doing most of the rebooking; email one is mostly opened, not clicked.', isClient: true },
    { id: ids(), kind: 'recommendation', body: 'Move the booking button into the first recall email and cut the copy in half.', isClient: true },
  ],
}

// Visuals start empty in the mock data; drop an image onto a plan to see the
// gallery (the file stays in the browser).
for (const p of [acmeGoogleQ2, acmeGoogleQ3, acmePaidSocial, swanSocial, dentalEmail]) p.attachments = []

export const mockPlans = {
  '1': { google_ads: [acmeGoogleQ3, acmeGoogleQ2], paid_social: [acmePaidSocial] },
  '2': { organic_social: [swanSocial] },
  '3': { email: [dentalEmail] },
}

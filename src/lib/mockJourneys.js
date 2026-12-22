// Mock Customer journeys for `pnpm dev` without a database. The hook mutates
// the store so a change survives moving between pages, the way mockPlans does.

const msg = (id, audience_id, stage, message, extra = {}) => ({ id, audience_id, stage, message, proof: '', places: '', element_ids: [], sort_order: 0, ...extra })

export const mockJourneys = {
  '1': {
    audiences: [
      {
        id: 'ja-1', client_id: '1', name: 'Homeowners', sort_order: 0,
        who: 'Families planning a build in the next year or two.',
        moments: 'A second baby and no third bedroom\nAnother big quote to fix the old place',
        stages: {
          awareness: { thinking: 'We’ve outgrown this place.', hold_back: 'Prices and “book a consult”.', signal: 'They look Acme up by name.' },
          consideration: { thinking: 'Is building smarter than renovating?', signal: 'They come back to the site.' },
          conversion: { thinking: 'Which builder won’t muck us around?', signal: 'They book a consult.' },
          retention: { thinking: 'Everyone keeps asking who built it.', next_step: 'An email series after handover, with a referral ask at three months.' },
        },
      },
      { id: 'ja-2', client_id: '1', name: 'Developers', sort_order: 1, who: '', moments: '', stages: {} },
    ],
    messages: [
      msg('jm-1', 'ja-1', 'awareness', 'The house you want, on the street you’ve got.', { proof: 'A walkthrough of a finished build.', places: 'Signs on site' }),
      msg('jm-2', 'ja-1', 'awareness', 'Your block is worth more than the house on it.', { sort_order: 1 }),
      msg('jm-3', 'ja-1', 'conversion', 'One supervisor from slab to keys.', { proof: 'Reviews from past clients.' }),
      msg('jm-4', 'ja-1', 'retention', 'Know someone who loves their street too?'),
    ],
  },
}

export const mockJourneyFor = clientId => (mockJourneys[clientId] ||= { audiences: [], messages: [] })

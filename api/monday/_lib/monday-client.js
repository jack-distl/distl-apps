// Monday.com API client.
// Single GraphQL endpoint, JSON, long-lived personal/API token.
//
// API endpoint: https://api.monday.com/v2
// Auth: Authorization header with a personal API token (no OAuth dance).
// Note: Monday returns HTTP 200 even for GraphQL errors — always check json.errors.

const MONDAY_API_URL = 'https://api.monday.com/v2'
const API_VERSION = '2026-07'

// SEO Project Management board + the "Active Clients Accounts" group.
// Trial-hardcoded; promote to config if this ever targets other boards.
export const SEO_BOARD_ID = '1873344869'
export const ACTIVE_CLIENTS_GROUP_ID = 'duplicate_of_andy'

export class MondayClient {
  constructor(token = process.env.MONDAY_API_TOKEN) {
    if (!token) throw new Error('Missing MONDAY_API_TOKEN environment variable')
    this.token = token
  }

  // POST a GraphQL query/mutation. Retries once on rate-limit (429).
  async query(query, variables = {}, { retried = false } = {}) {
    const res = await fetch(MONDAY_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': this.token,
        'Content-Type': 'application/json',
        'API-Version': API_VERSION,
      },
      body: JSON.stringify({ query, variables }),
    })

    if (res.status === 429 && !retried) {
      const retryAfter = parseInt(res.headers.get('retry-after') || '5', 10)
      await sleep(retryAfter * 1000)
      return this.query(query, variables, { retried: true })
    }

    const json = await res.json().catch(() => null)

    if (!res.ok) {
      throw new Error(`Monday API HTTP ${res.status}: ${JSON.stringify(json)}`)
    }
    if (json?.errors) {
      throw new Error(`Monday API error: ${json.errors.map(e => e.message).join('; ')}`)
    }

    return json.data
  }

  // List parent items in the active-clients group(s) of a board.
  // Returns [{ id, name }], in board order, group by group.
  async listActiveClientItems({ boardId = SEO_BOARD_ID, groupId = ACTIVE_CLIENTS_GROUP_ID, groupIds } = {}) {
    const ids = groupIds?.length ? groupIds : [groupId]
    const data = await this.query(
      `query ($boardId: [ID!], $groupIds: [String]) {
        boards(ids: $boardId) {
          groups(ids: $groupIds) {
            id
            items_page(limit: 200) {
              items { id name }
            }
          }
        }
      }`,
      { boardId: [boardId], groupIds: ids }
    )

    const groups = data?.boards?.[0]?.groups || []
    const ordered = ids.map(id => groups.find(g => g.id === id)).filter(Boolean)
    const seen = new Set()
    const items = []
    for (const g of ordered) {
      for (const i of g.items_page?.items || []) {
        if (seen.has(String(i.id))) continue
        seen.add(String(i.id))
        items.push({ id: String(i.id), name: i.name })
      }
    }
    return items
  }

  // The names of the subitems already under a parent item, so a push can
  // skip what is already there. Returns a Set of trimmed names.
  async listSubitemNames(parentItemId) {
    const data = await this.query(
      `query ($ids: [ID!]) { items(ids: $ids) { subitems { name } } }`,
      { ids: [String(parentItemId)] }
    )
    const subs = data?.items?.[0]?.subitems || []
    return new Set(subs.map(s => String(s.name || '').trim()))
  }

  // List active staff (non-guest, ACTIVE, not deleted, not view-only service accounts).
  // Returns [{ id, name }] sorted by name.
  async listActiveStaff() {
    let users
    try {
      // Preferred: filter out deactivated + view-only/service accounts using detail fields.
      const data = await this.query(
        `query { users(kind: non_guests, limit: 200) { id name status kind is_deleted } }`
      )
      users = (data?.users || [])
        .filter(u => u.status === 'ACTIVE' && !u.is_deleted && u.kind !== 'view_only')
    } catch (err) {
      // Fallback: some API versions gate the detail fields — fetch just id/name so the
      // pickers still populate (kind: non_guests already excludes guests server-side).
      console.warn('listActiveStaff detail query failed, falling back to id/name:', err.message)
      const data = await this.query(
        `query { users(kind: non_guests, limit: 200) { id name } }`
      )
      users = data?.users || []
    }
    return users
      .map(u => ({ id: String(u.id), name: u.name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  // Create a single subitem under a parent item, setting all columns in one call.
  // columnValues is a plain object keyed by subitem column id; it is JSON-stringified here.
  // Returns the new subitem id.
  async createSubitem({ parentItemId, name, columnValues }) {
    const data = await this.query(
      `mutation ($parentItemId: ID!, $itemName: String!, $columnValues: JSON!) {
        create_subitem(
          parent_item_id: $parentItemId,
          item_name: $itemName,
          column_values: $columnValues,
          create_labels_if_missing: false
        ) { id }
      }`,
      {
        parentItemId: String(parentItemId),
        itemName: name,
        columnValues: JSON.stringify(columnValues),
      }
    )

    return String(data?.create_subitem?.id || '')
  }

  /** Post an update (the conversation entry) on an item or subitem. */
  async createUpdate({ itemId, body }) {
    const data = await this.query(
      `mutation ($itemId: ID!, $body: String!) {
        create_update(item_id: $itemId, body: $body) { id }
      }`,
      { itemId: String(itemId), body }
    )
    return String(data?.create_update?.id || '')
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

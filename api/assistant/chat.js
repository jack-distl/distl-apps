// POST /api/assistant/chat   { messages: [{ role, content }], path }
// Pip, the space penguin in the bottom right (components/assistant). Answers
// questions about the platform's data and takes the person to the right page.
//
// Claude reads the data through two tools (a database read and a process page
// read) that run with the signed-in person's own session and Team access
// switches (api/assistant/_lib/data.js), and a third that opens a page for
// them. The key is ANTHROPIC_API_KEY on Vercel, never in the repo.
//
// Replies with { reply, navigate: { path, label } | null }.

import Anthropic from '@anthropic-ai/sdk'
import { requireUser } from '../_lib/auth.js'
import {
  loadAccess, schemaFor, visibleClients, runQuery, readProcess, PROCESS_KEYS,
} from './_lib/data.js'
import { slugify } from '../../src/lib/clientRoutes.js'
import { helpFilesFor } from './_lib/helpDocs.js'
import { parseHelpDoc, searchHelp } from '../../src/lib/assistant/helpDocs.js'

const MODEL = 'claude-opus-5-5'
const MAX_ROUNDS = 10
const MAX_RESULT_CHARS = 40000

const TOOLS = [
  {
    name: 'query',
    description: 'Read rows from one table of the Distl platform database, optionally embedding related tables PostgREST style (e.g. select "*, okr_objectives(*, okr_key_results(*))"). Rows are already limited to what this person may see. Use filters to narrow by client_id, ids, dates or text (ilike with * or % as wildcards). Prefer a few well-aimed reads over many.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['table', 'select', 'filters', 'order', 'limit'],
      properties: {
        table: { type: 'string', description: 'A table from the list in the instructions' },
        select: { type: 'string', description: 'Columns, with embeds, e.g. "id,name" or "*, okr_objectives(title,is_actioned)". "*" for everything.' },
        filters: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['column', 'op', 'value'],
            properties: {
              column: { type: 'string' },
              op: { type: 'string', enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in'] },
              value: { type: 'string', description: 'For "in", comma separated. For "is": null, true or false.' },
            },
          },
        },
        order: { type: 'string', description: 'e.g. "start_year.desc,start_month.desc", or "" for none' },
        limit: { type: 'integer', description: 'Up to 300' },
      },
    },
  },
  {
    name: 'read_process',
    description: 'Read one Retainers and processes page: how a service is priced, run and reported, the onboarding steps and the standard client emails.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['key'],
      properties: { key: { type: 'string', description: 'The page key' } },
    },
  },
  {
    name: 'search_help',
    description: "Search the platform's help docs: how the app works and how to do things in it (adding clients and services, the SEO plan, sitemaps and reviews, plans, Blueprint, Results, snapshots, the Claude connector, Team access, Pip). Use it for any 'how do I', 'can I', 'where is' or 'what is' question about the app before answering. Returns the closest sections with their page paths.",
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['query'],
      properties: { query: { type: 'string', description: 'The question or its key words' } },
    },
  },
  {
    name: 'open_page',
    description: 'Take the person straight to a page in the app once you know exactly where they want to land. Use only app paths from the instructions. Call it at most once, near the end.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['path', 'label'],
      properties: {
        path: { type: 'string', description: 'App path starting with /, e.g. /okr/amped-digital?period=<id>' },
        label: { type: 'string', description: 'Short name of the page, e.g. "Amped Digital SEO plan"' },
      },
    },
  },
]

// The stable part of the instructions, the same for everyone with the same
// access, so it caches.
function stableSystem(schema, access) {
  return `You are Pip, a small penguin in a space suit who lives in the bottom right corner of Distl's internal platform. Distl is a digital marketing agency in Perth (branding, web, SEO, Google Ads, social, email). The platform is the team's big-picture client hub: who the clients are, what services they're on and why, retainers and hours, the SEO plan, sitemaps and search results, Blueprints (strategy boards), plans for Google Ads, paid social, organic social and email, results, and the retainer processes.

Your job: answer any question about what's in the platform, using the tools to read the real data, and point the person straight to the page where they'll find it or do it. For questions about how the app works or how to do something in it, search the help docs first and answer from them.

Only answer when you're sure. Never make numbers up, and never guess how the app works: if the data or the help docs don't clearly answer it, say you're not sure rather than giving a best guess, then suggest the two or three pages or help sections that look closest, as links. "I'm not sure, but these might help" is a good answer.

How to talk: like a friendly, switched-on colleague. Short, warm, plain Australian English, a touch playful but never cutesy, and get to the answer first. A few short sentences or a tight list. No headings. Money in dollars, hours rounded sensibly, months by name.

Links: whenever you mention a page, link it with Markdown using an app path, e.g. [Amped Digital SEO plan](/okr/amped-digital). When the person asks to go somewhere, or one page clearly answers what they asked, also call open_page to take them there. Never invent a path that isn't below.

App pages (":client" is the client slug given in the client list):
- /clients: every client, prospect and past client
- /clients/:client: the client Overview (the big picture: services and why, retainers and hours, the period running now, latest results, timeline, next moves, notes)
${access.can('blueprint') ? '- /clients/:client/blueprint: the Blueprint (strategy board: what we do and why, status, next up)\n' : ''}${access.can('results') ? '- /clients/:client/results: every service\'s periods and results\n' : ''}${access.can('seo_plan') ? '- /okr/:client: the SEO plan; /okr/:client?period=<okr_periods.id> opens one period. /okr/templates: objective templates\n' : ''}${access.can('sitemap') ? '- /sitemap/:client: the Sitemap Tool (page tree, keywords, reviews of Search Console data, templates, copywriting). /sitemap: Sitemap home\n' : ''}${access.planServices.includes('google_ads') ? '- /paid-media/:client/google_ads: Google Ads plan\n' : ''}${access.planServices.includes('paid_social') ? '- /paid-media/:client/paid_social: Paid social plan\n' : ''}${access.planServices.includes('organic_social') ? '- /social/:client: Organic social plan\n' : ''}${access.planServices.includes('email') ? '- /email/:client: Email plan\n' : ''}${access.can('processes') ? `- /processes/:key: Retainers and processes pages. Keys: ${PROCESS_KEYS}\n` : ''}${access.can('blueprint_library') ? '- /blueprint/library: the Blueprint library\n' : ''}${access.can('settings') ? '- /settings: lists and wording\n' : ''}${access.isAdmin ? '- /admin/access: Team access (who sees which features)\n' : ''}
How the numbers work: every retainer is worked out at $180 an hour (internal only, never for clients). A client's total monthly_retainer sits on clients; each service's retainer is in client_retainers; an SEO plan period's seo_retainer and a plan's retainer override for that period. The SEO plan takes buffers off the hours (ad hoc 10%, account management, offsite) and splits the rest between AM and SEO; other plans split the hours AM / specialist (30 / 70, email all AM) with no buffers. Periods are usually quarters, stored as start_month/start_year to end_month/end_year (months 1 to 12). Today's date is in the context below.

Tables you can read (Postgres through PostgREST, join on the *_id columns):
${schema}

Tips: find a client's id from the client list in the context before querying by client_id. For "latest" or "now", order by start_year and start_month descending. Sitemap review numbers live in sitemap_version_page_metrics per sitemap_versions row. If a table isn't in your list, it's switched off for this person: say it isn't switched on for them and that Jack can turn it on in Team access.`
}

function contextSystem({ user, access, clients, path }) {
  const today = new Date().toLocaleDateString('en-AU', { timeZone: 'Australia/Perth', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const list = clients.map(c => `${c.name} | slug ${slugify(c.name) || c.id} | id ${c.id} | ${c.stage || (c.is_active ? 'active' : 'past')}${c.is_example ? ' | made-up example' : ''}`).join('\n')
  return `Context for this conversation:
- Today is ${today} (Perth).
- You're talking to ${access.member?.name || user.email} (${access.isAdmin ? 'admin' : 'team member'}).
- They are looking at ${path || '/'} right now; "this client" or "here" means the client in that path.
- Clients they can see (name | slug | id | stage):
${list || '(none)'}`
}

const clip = value => {
  const text = JSON.stringify(value)
  return text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}… (cut: ask for fewer columns or rows)` : text
}

const safePath = p => typeof p === 'string' && /^\/(?![/\\])[^\s<>"'\\]*$/.test(p) && p.length < 300

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const user = await requireUser(req, res)
  if (!user) return
  const token = (req.headers.authorization || '').slice(7)

  let access
  try {
    access = await loadAccess(user)
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
  if (!access.can('assistant')) return res.status(403).json({ error: "Pip isn't switched on for you yet. Jack can turn it on in Team access." })
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ code: 'no_key', error: "I'm not hooked up to Claude yet: ANTHROPIC_API_KEY needs adding to the project on Vercel." })
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const history = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-20)
    .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }))
  while (history.length && history[0].role !== 'user') history.shift()
  if (!history.length || history[history.length - 1].role !== 'user') return res.status(400).json({ error: 'Ask me something first' })

  try {
    const clients = await visibleClients(token, access)
    // The Example client stays out of every answer unless it's switched on
    const allIds = await fetchExampleIds(token)
    const hiddenClients = new Set(access.can('example_client') ? [] : allIds)

    const system = [
      { type: 'text', text: stableSystem(schemaFor(access), access), cache_control: { type: 'ephemeral' } },
      { type: 'text', text: contextSystem({ user, access, clients, path: String(body.path || '').slice(0, 300) }) },
    ]

    const anthropic = new Anthropic()
    const messages = [...history]
    let navigate = null

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const response = await anthropic.beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        tools: TOOLS,
        messages,
      })

      if (response.stop_reason === 'refusal') {
        return res.json({ reply: "Sorry, I can't help with that one.", navigate })
      }
      const text = response.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim()
      if (response.stop_reason !== 'tool_use') {
        return res.json({ reply: text || (navigate ? `Taking you to ${navigate.label}.` : 'Hmm, I came up empty there.'), navigate })
      }

      messages.push({ role: 'assistant', content: response.content })
      const results = []
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue
        try {
          let out
          if (block.name === 'query') out = clip(await runQuery(block.input, { token, access, hiddenClients }))
          else if (block.name === 'read_process') out = clip(await readProcess(block.input?.key, { token, access }))
          else if (block.name === 'search_help') out = clip(searchHelpFor(block.input?.query, access))
          else if (block.name === 'open_page') {
            if (!safePath(block.input?.path)) throw new Error('That path isn\'t an app path.')
            navigate = { path: block.input.path, label: String(block.input.label || 'that page').slice(0, 80) }
            out = 'Opening it for them now.'
          } else throw new Error(`Unknown tool ${block.name}`)
          results.push({ type: 'tool_result', tool_use_id: block.id, content: out })
        } catch (err) {
          results.push({ type: 'tool_result', tool_use_id: block.id, content: String(err.message || err), is_error: true })
        }
      }
      messages.push({ role: 'user', content: results })
    }
    return res.json({ reply: 'That took me more digging than I can do in one go. Can you narrow it down a bit?', navigate })
  } catch (err) {
    console.error('Assistant error:', err)
    if (err instanceof Anthropic.AuthenticationError) return res.status(503).json({ error: "My API key isn't working. Check ANTHROPIC_API_KEY on Vercel." })
    if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "I'm a bit swamped. Try again in a minute." })
    if (err instanceof Anthropic.APIError) return res.status(502).json({ error: `Claude had a problem (${err.status}). Try again.` })
    return res.status(500).json({ error: err.message || 'Something went wrong' })
  }
}

// The closest help sections this person may read, with their page paths
function searchHelpFor(query, access) {
  const docs = helpFilesFor(access).map(f => parseHelpDoc(f.key, f.text))
  const hits = searchHelp(String(query || ''), docs, { limit: 4 })
  if (!hits.length) return 'Nothing in the help docs matches that.'
  return hits.map(h => ({ doc: h.doc.title, section: h.section.title, page: h.section.page, close_match: h.confident, text: h.section.body }))
}

async function fetchExampleIds(token) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const r = await fetch(`${url}/rest/v1/clients?select=id&is_example=is.true`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } })
  return r.ok ? (await r.json()).map(c => c.id) : []
}

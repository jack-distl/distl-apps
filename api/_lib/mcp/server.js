// The Claude connector's MCP server: the instructions Claude gets when it
// connects (how the app works, our house rules, workshop-first) and the
// tools, filtered to what this person's Team access switches open.

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import * as reads from './reads.js'
import { ACTIONS, proposeChange, applyChange } from './changes.js'
import { schemaFor, PROCESS_KEYS } from '../../assistant/_lib/data.js'

export const INSTRUCTIONS = `This is the Distl app, Distl's internal tool for the big picture of each client: what we do for them and why, the plans for each service, and the results. Distl is a digital marketing agency in Perth. The person talking to you is on the Distl team, signed in as themselves, and you only see what their Team access lets them see.

How the app hangs together:
- The client Overview is the internal big picture: stage, retainers, what they're on, what's next.
- The Blueprint is the strategy board: what we do for the client and why, in five columns (Be Findable, Be There When Intent Is High, Be Known and Trusted, Be Worth Choosing, Be Remembered). Item status is On track (green), Ready for a lift (amber, an opportunity, never a failure) or Later (grey). Ongoing services never finish, so nothing is ever "done".
- The SEO plan turns the SEO retainer into hours, period by period (usually quarters): objectives (Working on it or Parked, with a reason the client sees) and tasks with AM and SEO hours. Future tasks are things we might do later.
- Plans for Google Ads, Paid social, Organic social and Email: a goal, a strategy, items (campaigns, channels, pillars, flows) and targets per period.
- Results holds each period's numbers. The Sitemap is the SEO Foundations page tree, keyword clusters and Search Console reviews.
- Retainers and processes: how each service is priced, run and reported, plus the standard client emails.

House rules:
- Talk about retainers in dollars. Hours only come up when planning the SEO plan or a plan, and never as "$X means Y hours".
- $180 an hour. On the SEO plan, ad hoc 10%, account management 5% and offsite 5% are baselines to push and pull per client. Specialist to AM splits: SEO 60/40, Google Ads, paid and organic social 70/30, Email all AM.
- Plain, warm, direct wording. Sentence case. Use the app's own names: "SEO plan", "Blueprint", "Future tasks".
- Client-facing wording (a parked reason, a Blueprint item's what and why) is fine when the person asks for it. Team notes stay internal.

Work with the person, workshop first:
1. Read before suggesting: the client, their Blueprint, the plan, recent results, and the process page for the service.
2. Talk it through. Ask what they're thinking, offer options with reasons, and say when something doesn't fit the Blueprint or the hours.
3. When there's something to save, call propose_change. It saves nothing. Show the person exactly what will change, before and after, in plain words.
4. Only call apply_change after the person has clearly said yes to that change. Never apply on your own initiative, never bundle in changes they didn't see, and propose again if they change their mind on any detail.
5. After saving, give them the link so they can see it in the app.

What you can't do here: delete anything, change retainers, dates or media budgets, add clients, or push to Monday. Send the person to the link for those, and for anything visual (drag and drop, Client view, imports and exports).`

const ok = data => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 1).slice(0, 60000) }] })
const fail = err => ({ isError: true, content: [{ type: 'text', text: err?.message || String(err) }] })
const wrap = fn => async args => { try { return ok(await fn(args)) } catch (err) { return fail(err) } }

const READ = { readOnlyHint: true, openWorldHint: false }

/** One server per request (the endpoint is stateless), with this person's tools. */
export function buildServer(ctx) {
  const server = new McpServer({ name: 'distl-app', title: 'Distl app', version: '1.0.0' }, { instructions: INSTRUCTIONS })
  const { access } = ctx
  const add = (name, config, fn) => server.registerTool(name, config, wrap(args => fn(args || {}, ctx)))
  const clientArg = z.string().describe("The client's name (or part of it)")

  add('find_clients', {
    title: 'Find clients',
    description: 'List the clients and prospects this person can see, with stage, monthly retainer per service and a link. Leave search empty for everyone.',
    inputSchema: { search: z.string().optional().describe('Part of a name') },
    annotations: READ,
  }, reads.findClients)

  add('get_client', {
    title: 'Client overview',
    description: "One client's big picture: stage, retainers, Blueprint goal and what's running, next up and later, the SEO plan periods and the plans, with links to each screen.",
    inputSchema: { client: clientArg },
    annotations: READ,
  }, reads.getClient)

  if (access.can('seo_plan')) {
    add('get_seo_plan', {
      title: 'SEO plan',
      description: 'An SEO plan period with its goal, objectives and tasks (with ids for changes), and the hours available, planned and left. Defaults to the period running now.',
      inputSchema: { client: clientArg, period_id: z.string().optional().describe('A period id, to open a different period') },
      annotations: READ,
    }, reads.getSeoPlan)
    if (access.can('future_tasks')) {
      add('get_future_tasks', {
        title: 'Future tasks',
        description: "A client's Future tasks: SEO objectives we might do later, grouped by category.",
        inputSchema: { client: clientArg },
        annotations: READ,
      }, reads.getFutureTasks)
    }
  }

  if (access.can('blueprint')) {
    add('get_blueprint', {
      title: 'Blueprint',
      description: "A client's Blueprint: goal, summary, every item (with ids for changes) and the recent journey log and team notes.",
      inputSchema: { client: clientArg },
      annotations: READ,
    }, reads.getBlueprint)
  }

  if (access.planServices.length) {
    add('get_plan', {
      title: 'Plan',
      description: `A client's plan for one service: goal, strategy, items, targets and notes, with ids for changes. Defaults to the period running now. Services: ${access.planServices.join(', ')}.`,
      inputSchema: { client: clientArg, service: z.enum(access.planServices), plan_id: z.string().optional() },
      annotations: READ,
    }, reads.getPlan)
  }

  if (access.can('sitemap')) {
    add('get_sitemap', {
      title: 'Sitemap',
      description: "A client's SEO Foundations sitemap: pages, status, primary keyword and the review versions.",
      inputSchema: { client: clientArg },
      annotations: READ,
    }, reads.getSitemap)
  }

  if (access.can('processes')) {
    add('get_process', {
      title: 'Retainers and processes',
      description: `A Retainers and processes page: pricing, tiers, how the hours work, onboarding, reporting and the client emails. Keys: ${PROCESS_KEYS}`,
      inputSchema: { key: z.string() },
      annotations: READ,
    }, reads.getProcess)
  }

  add('query', {
    title: 'Look something up',
    description: `Read rows from one table when the tools above don't cover it. Rows are already limited to what this person may see. Embed related tables PostgREST style, e.g. select "*, okr_objectives(*)". Tables:\n${schemaFor(access)}`,
    inputSchema: {
      table: z.string(),
      select: z.string().describe('Columns with embeds, or "*"'),
      filters: z.array(z.object({ column: z.string(), op: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in']), value: z.string() })).optional(),
      order: z.string().optional().describe('e.g. "created_at.desc"'),
      limit: z.number().int().optional().describe('Up to 300'),
    },
    annotations: READ,
  }, reads.query)

  const actions = Object.entries(ACTIONS)
  add('propose_change', {
    title: 'Propose a change',
    description: `Check a change and show what it would do. Saves nothing. Returns a change code plus the before and after to show the person; only apply it after they say yes. Changes:\n${actions.map(([k, a]) => `- ${k}: ${a.describe} Fields: ${Object.keys(a.fields).join(', ')}.`).join('\n')}`,
    inputSchema: {
      action: z.enum(actions.map(([k]) => k)),
      target: z.string().describe('What it applies to: an id, a client name or a process page/section, as the change says'),
      fields: z.record(z.string(), z.any()).describe('Only the fields to set'),
    },
    annotations: READ,
  }, proposeChange)

  add('apply_change', {
    title: 'Save a change',
    description: 'Save a change the person has said yes to, using the change code from propose_change. Refuses if anything moved since it was proposed.',
    inputSchema: { change: z.string().describe('The change code from propose_change') },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, applyChange)

  return server
}

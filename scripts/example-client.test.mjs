// Tests for the Example client (src/lib/exampleClient.js): the rows are
// what the platform stores, they hang together, and the screens built from
// them tell a two-year story that went well.
//
//   node scripts/example-client.test.mjs

const ex = await import('../src/lib/exampleClient.js')
const bp = await import('../src/lib/blueprint.js')
const results = await import('../src/lib/results.js')
const overview = await import('../src/lib/clientOverview.js')
const planner = await import('../src/lib/servicePlanner.js')
const examples = await import('../src/lib/planExamples.js')
const ct = await import('../src/lib/clientTools.js')
const { roundToHalf, HOURLY_RATE } = await import('../src/lib/constants.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

const data = ex.exampleClient()
const T = Object.fromEntries(data.tables.map(t => [t.table, t.rows]))
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

console.log('Rows')
const ids = data.tables.flatMap(t => t.rows.map(r => r.id))
check(ids.every(id => UUID.test(id)) && new Set(ids).size === ids.length, `${ids.length} rows, each with its own UUID`)
check(ex.exampleId('client') === ex.EXAMPLE_CLIENT_ID && ex.exampleId('client') === data.client_id && ex.exampleId('a') !== ex.exampleId('b'), 'ids are fixed per name, so every build writes the same file')
check(JSON.stringify(ex.exampleClient()) === JSON.stringify(data), 'building it twice gives the same thing')
check(data.tables.map(t => t.table).join() === ex.EXAMPLE_TABLES.join(), 'the tables come in the order they are written')
const known = new Set(ids)
const refs = [
  ['client_retainers', 'client_id'], ['okr_periods', 'client_id'], ['okr_objectives', 'period_id'], ['okr_key_results', 'objective_id'],
  ['sitemap_page_templates', 'sitemap_id'], ['sitemap_pages', 'sitemap_id'], ['sitemap_pages', 'template_id'], ['sitemap_keywords', 'page_id'],
  ['sitemap_versions', 'sitemap_id'], ['sitemap_version_uploads', 'version_id'], ['sitemap_version_page_metrics', 'page_id'],
  ['sitemap_version_keyword_positions', 'keyword_id'], ['sitemap_version_queries', 'page_id'], ['okr_objective_pages', 'objective_id'],
  ['okr_objective_pages', 'page_id'], ['service_plans', 'client_id'], ['service_plan_items', 'plan_id'], ['service_plan_metrics', 'plan_id'],
  ['service_plan_log', 'plan_id'], ['blueprints', 'client_id'], ['blueprint_elements', 'blueprint_id'], ['blueprint_log', 'element_id'],
  ['blueprint_snapshots', 'blueprint_id'], ['blueprint_notes', 'blueprint_id'], ['okr_future_key_results', 'objective_id'],
]
check(refs.every(([table, col]) => T[table].every(r => r[col] == null || known.has(r[col]))), 'every reference points at a row of the Example')
check(T.clients.length === 1 && bp.isExample(T.clients[0]) && bp.clientStage(T.clients[0]) === 'active' && T.clients[0].abbreviation.length <= 5, 'one active client, flagged as the Example')
check(!bp.isExample({ is_example: false }) && !bp.isExample({}) && bp.isExample({ is_example: 1 }) && bp.isExample({ is_example: '1' }), 'isExample reads the flag however the API returns it')
check(JSON.stringify(bp.stageFields('active')) === '{"stage":"active","is_active":true}', 'changing the stage never touches the flag')

console.log('Blueprint')
const els = T.blueprint_elements
const services = bp.activeServices(els)
check(els.length === 19 && bp.DOMAIN_IDS.every(d => els.some(e => e.domain === d)), 'nineteen items, something in every column')
check(['seo', 'ai_seo', 'google_ads', 'paid_social', 'organic_social', 'email', 'content', 'brand', 'design', 'photo_video', 'web'].every(s => services.has(s)), 'a huge range of services is on track or ready for a lift')
check(els.filter(e => e.status === 'green').length === 16 && bp.nextMoves(els).map(e => e.title).join('|') === 'Get recommended by ChatGPT and Google’s AI|An app, portal or online tool built for your business', 'sixteen on track; the next moves are AI search and the client portal')
const lastStatus = {}
for (const l of [...T.blueprint_log].sort((a, b) => a.created_at.localeCompare(b.created_at))) if (l.kind === 'status') lastStatus[l.element_id] = l.to_value
check(els.every(e => (lastStatus[e.id] ?? null) === null || lastStatus[e.id] === e.status), 'every item sits where its journey left it')
const journey = bp.buildJourney(T.blueprint_log, { clientOnly: true })
check(journey[0].label === 'October 2024' && journey[journey.length - 1].label === 'September 2026' && journey.length >= 18, `the journey runs from October 2024 to September 2026 (${journey.length} months)`)
check(T.blueprint_log.some(l => l.kind === 'stage' && l.from_value === 'prospect' && l.to_value === 'active' && l.created_at.startsWith('2024-11')), 'signed on in November 2024, after the proposal')
check(T.blueprint_snapshots.map(s => `${s.label}:${s.element_count}`).join() === 'Proposal, Oct 2024:16,Review, Oct 2025:16,Review, Sep 2026:19', 'three snapshots: the proposal, a year in, two years in')
check(T.blueprint_snapshots[0].snapshot.elements.every(e => e.status !== 'green'), 'on the proposal nothing was on track yet')
check(Object.keys(data.library_titles).length === 19 && els.every(e => e.library_id === null && data.library_titles[e.id] === e.title), 'library items are matched by title on install')

console.log('SEO plan and Sitemap')
const sitemap = {
  ...T.sitemaps[0],
  pages: T.sitemap_pages.map(p => ({ ...p, keywords: T.sitemap_keywords.filter(k => k.page_id === p.id) })),
  versions: T.sitemap_versions.map(v => ({ ...v,
    pageMetrics: Object.fromEntries(T.sitemap_version_page_metrics.filter(m => m.version_id === v.id).map(m => [m.page_id, m])),
    keywordPositions: Object.fromEntries(T.sitemap_version_keyword_positions.filter(m => m.version_id === v.id).map(m => [m.keyword_id, m])),
    queries: T.sitemap_version_queries.filter(q => q.version_id === v.id) })),
}
const periods = [...T.okr_periods].sort((a, b) => b.start_year - a.start_year || b.start_month - a.start_month).map(p => ({
  id: p.id, startMonth: p.start_month, startYear: p.start_year, endMonth: p.end_month, endYear: p.end_year, isPublished: p.is_published, goal: p.goal,
  objectives: T.okr_objectives.filter(o => o.period_id === p.id).map(o => ({ id: o.id, title: o.title, isActioned: o.is_actioned,
    keyResults: T.okr_key_results.filter(k => k.objective_id === o.id).map(k => ({ amHours: k.am_hours, seoHours: k.seo_hours })) })),
}))
check(T.sitemap_pages.every(p => T.sitemap_keywords.filter(k => k.page_id === p.id && k.is_primary).length <= 1), 'at most one primary keyword per page')
check(T.sitemap_pages.every(p => p.url === '/' || /^\/[a-z0-9-]+(\/[a-z0-9-]+)*\/$/.test(p.url)), 'page addresses are the Sitemap\'s own shape')
const byPageVersion = {}
for (const q of T.sitemap_version_queries) byPageVersion[`${q.version_id}:${q.page_id}`] = (byPageVersion[`${q.version_id}:${q.page_id}`] || 0) + q.clicks
check(T.sitemap_version_page_metrics.every(m => (byPageVersion[`${m.version_id}:${m.page_id}`] || 0) <= m.clicks), 'no page\'s search terms add up to more clicks than the page had')
const ov = overview.buildClientOverview(sitemap, periods)
check(ov.reviews.length === 6 && ov.reviews.every(r => r.okrPeriods.length === 1), 'six quarterly reviews, each matched to exactly one SEO plan period')
check(ov.unmatchedOkr.map(u => u.label).join() === 'Oct – Dec 2026,Jul – Sep 2026', 'the running quarter and the next are still to be reviewed')
const seo = results.buildSeoResults(sitemap, periods)
const reviewed = seo.periods.filter(p => p.reviewed)
const num = s => Number(String(s).replace(/[^0-9.]/g, ''))
const clicks = reviewed.map(p => num(p.stats[0].value))
const ranking = reviewed.map(p => num(p.stats[2].value))
check(clicks.every((c, i) => i === 0 || c > clicks[i - 1]) && clicks[clicks.length - 1] > clicks[0] * 8, `search clicks grow every quarter (${clicks.join(' → ')})`)
check(ranking.every((r, i) => i === 0 || r < ranking[i - 1]) && ranking[0] > 20 && ranking[ranking.length - 1] < 10, `the average Google ranking improves every quarter (${ranking.join(' → ')})`)
check(reviewed.slice(1).every(p => num(p.stats[3].value) > 0), 'pages improve in every review after the first')
const available = p => { const base = roundToHalf(4500 * 3 * 0.95 / HOURLY_RATE); return roundToHalf(roundToHalf(base - roundToHalf(base * 0.1)) - roundToHalf(base * 0.05)) }
const used = p => p.objectives.reduce((n, o) => n + o.keyResults.reduce((m, k) => m + k.amHours + k.seoHours, 0), 0)
check(periods.every(p => used(p) <= available(p)), `no period is over its hours (${periods.map(used).reverse().join(', ')} of ${available(periods[0])})`)
check(periods.filter(p => p.isPublished).length === 7 && !periods[0].isPublished, 'every period but the one being planned is shared with the client')
check(T.okr_objectives.filter(o => !o.is_actioned).length === 1 && T.okr_objectives.find(o => !o.is_actioned).not_actioned_reason.length > 20, 'one objective is parked, with the reason the client reads')

console.log('Plans')
const plans = T.service_plans.map(p => ({
  ...p, startMonth: p.start_month, startYear: p.start_year, endMonth: p.end_month, endYear: p.end_year, isPublished: p.is_published, mediaSpend: p.media_spend,
  items: T.service_plan_items.filter(i => i.plan_id === p.id),
  metrics: T.service_plan_metrics.filter(m => m.plan_id === p.id).map(m => ({ ...m, lowerIsBetter: m.lower_is_better, isPrimary: m.is_primary })),
  log: T.service_plan_log.filter(l => l.plan_id === p.id).map(l => ({ ...l, isClient: l.is_client })),
}))
check(plans.every(p => !examples.isExamplePlan(p)), 'no plan reads as a starter example, so all of them can be shared')
check(plans.every(p => planner.getService(p.service) && planner.planMonths(p) === planner.getService(p.service).periodMonths), 'every period is its service\'s length: quarters, and half-years for organic social')
const scored = plans.filter(p => p.result !== 'pending' && p.metrics.some(m => m.target != null))
check(scored.every(p => planner.suggestResult(p) === p.result), 'every result is the one its numbers suggest')
const tally = plans.reduce((n, p) => ({ ...n, [p.result]: (n[p.result] || 0) + 1 }), {})
check(tally.met === 10 && tally.partial === 4 && tally.missed === 1 && tally.pending === 4, 'mostly met: ten goals met, four partly, one short (paid social\'s first quarter), four running now')
check(plans.filter(p => p.result === 'pending').every(p => p.startYear === 2026 && p.startMonth === 7), 'only the periods running now are still pending')
check(plans.every(p => p.items.every(i => planner.getService(p.service).itemKinds.some(k => k.kind === i.kind))), 'every card is a kind its plan knows')
check(plans.filter(p => p.service === 'google_ads' || p.service === 'paid_social').every(p => p.items.reduce((n, i) => n + i.detail.share, 0) === 100), 'each paid plan\'s campaigns share the whole budget')
check(plans.filter(p => p.result === 'pending').every(p => p.items.every(i => i.status === 'live')), 'everything in the quarters running now is live')
const byService = {}
for (const p of plans) (byService[p.service] ||= []).push(p)
const all = results.buildClientResults({ sitemap, okrPeriods: periods, plansByService: byService }, { clientView: true })
check(all.services.map(s => s.id).join() === 'seo,google_ads,paid_social,organic_social,email' && all.since === 'Jan – Mar 2025', 'Results has every service, since January 2025')

console.log('Tabs')
const retainers = Object.fromEntries(T.client_retainers.map(r => [r.service_type, r.monthly_amount]))
const tabs = ct.clientTabs(T.clients[0], { active: services, retainers, plans: byService })
check(tabs.map(t => t.id).join() === 'overview,blueprint,journey,okr,sitemap,google_ads,paid_social,organic_social,email,results,support', 'the Example has every tab')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

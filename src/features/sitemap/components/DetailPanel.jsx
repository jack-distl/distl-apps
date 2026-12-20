import { useState } from 'react'
import { X, ExternalLink, Trash2, ChevronDown, ChevronUp, Flag, Layers } from 'lucide-react'
import { motion } from 'framer-motion'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { EditableText } from './Editable'
import { StatusChip, ChangeIndicator } from './Chips'
import { KeywordTable } from './KeywordTable'
import { STATUS_META, STATUSES, normaliseUrl, cascadeUrlChange, templateLabel, formatNumber, buildHierarchy, isHome, visualDescendants } from '@/lib/sitemap/tree'
import { hasPerf, pagePerfSummary, averagePosition, previousReview, pageClickBreakdown, pageMetric, change, versionPeriodLabel, aggregatePages } from '@/lib/sitemap/perf'
import { cn } from '@/lib/utils'
import { Hint } from '@/components'
import { TemplateBuilder } from './TemplateBuilder'
import { showUnderTargets } from '@/lib/sitemap/tidy'
import { normaliseBlocks, parseDetails, dynamicValues, resolveDynamic, parseWords, formatWords } from '@/lib/sitemap/templateBlocks'

const TOP_QUERIES = 3

function Section({ label, hint, children, className }) {
  return (
    <div className={cn('pt-4 mt-4 border-t border-gray-100', className)}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold text-gray-400">{label}</span>
        {hint && <span className="text-[11px] text-gray-400">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

function StatBox({ value, change: chg, label, sub }) {
  return (
    <div className="rounded-lg bg-gray-50 p-3 min-w-0">
      <div className="text-xl font-semibold text-charcoal tabular-nums leading-none">{value}</div>
      <div className="h-4 mt-1 mb-0.5 leading-4"><ChangeIndicator change={chg} /></div>
      <div className="text-[11px] text-gray-500 leading-tight">{label}{sub ? <><br /><span className="text-gray-400">{sub}</span></> : null}</div>
    </div>
  )
}

/** A metadata field as plain text, for Client view. */
/** The chosen template's sections, as a small read-only outline. */
function TemplateOutline({ template, values, onOpen }) {
  const sections = template ? normaliseBlocks(template.blocks) : []
  if (!template || !sections.length) {
    return (
      <div className="rounded-lg border-2 border-dashed border-gray-200 px-4 py-8 text-center">
        <p className="text-[11px] font-semibold text-gray-300">Page wireframe will be added here</p>
        <p className="mt-1 text-xs text-gray-400">{template ? 'This template has no sections yet.' : 'Choose a template above.'}</p>
      </div>
    )
  }
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-2 space-y-1.5">
      {sections.map(sec => {
        const lines = parseDetails(resolveDynamic(sec.details, values))
        const words = parseWords(sec.words)
        return (
          <div key={sec.id} className="relative rounded-md border border-[#DCDCDC] bg-[#EBEBEB] px-2.5 py-1.5">
            {words && <span className="absolute right-2 top-1.5 text-[10px] tabular-nums text-gray-400">{formatWords(words)} words</span>}
            <p className="pr-16 text-[12px] font-semibold leading-snug text-charcoal break-words">{sec.title ? resolveDynamic(sec.title, values) : <span className="italic font-normal text-gray-400">Untitled</span>}</p>
            {lines.length > 0 && (
              <div className="mt-0.5 text-[11px] leading-snug text-[#6B6B6B] space-y-px">
                {lines.map((l, i) => l.kind === 'bullet'
                  ? <p key={i} className="flex gap-1.5 pl-0.5"><span aria-hidden>•</span><span className="min-w-0 break-words">{l.text}</span></p>
                  : <p key={i} className="break-words">{l.text}</p>)}
              </div>
            )}
          </div>
        )
      })}
      {onOpen && (
        <button type="button" onClick={onOpen} className="w-full pt-1 text-[11px] text-gray-400 hover:text-coral inline-flex items-center justify-center gap-1">
          <ExternalLink size={11} /> Edit this template
        </button>
      )}
    </div>
  )
}

function fmtDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** `readOnly` (Client view) shows the page as the client sees it: every field as text, nothing to edit. */
export function DetailPanel({ sitemap, version, page, onClose, onJumpTemplate, onDeletePage, onBulkEdit, rolledUp = null, actions = {}, readOnly = false }) {
  const { updatePage, updatePageUrl, addKeyword, updateKeyword, setPrimaryKeyword, deleteKeyword, addTemplate } = actions
  const isReview = version?.type === 'review'
  const showPerf = isReview && hasPerf(version, page)
  const foundations = sitemap.is_foundations !== false
  const template = sitemap.templates.find(t => t.id === page.template_id) || null
  const [showAllQueries, setShowAllQueries] = useState(false)
  const period = versionPeriodLabel(version)

  // "Show under": any page but home, this one and what sits beneath it
  const h = buildHierarchy(sitemap.pages)
  const naturalParent = h.parentOf(page)
  const groupTargets = showUnderTargets(sitemap.pages, [page.id])

  function commitUrl(raw) {
    const next = normaliseUrl(raw)
    if (next === normaliseUrl(page.url)) return
    if (sitemap.pages.some(p => p.id !== page.id && normaliseUrl(p.url) === next)) {
      window.alert(`Another page already uses ${next}.`)
      return
    }
    const children = cascadeUrlChange(sitemap.pages, page.url, next)
    let cascade = false
    if (children.length) {
      cascade = window.confirm(
        `${children.length} page${children.length === 1 ? '' : 's'} sit${children.length === 1 ? 's' : ''} under ${page.url}.\n\nAlso update ${children.length === 1 ? 'its' : 'their'} URL${children.length === 1 ? '' : 's'} to start with ${next}?\n\nOK = update children too. Cancel = only change this page.`
      )
    }
    updatePageUrl(page.id, next, { cascade })
  }

  // ─── Review data ───────────────────────────────────────
  let perfBlock = null
  if (showPerf) {
    const summary = pagePerfSummary(sitemap, version, page)
    const avg = averagePosition(version, page)
    const prev = previousReview(sitemap, version)
    const metric = pageMetric(version, page.id)
    const prevMetric = prev ? pageMetric(prev, page.id) : null
    const breakdown = pageClickBreakdown(version, page.id)
    const prevBreakdown = prev ? pageClickBreakdown(prev, page.id) : null
    const prevHad = prev ? hasPerf(prev, page) : false
    const prevQuery = q => (prevHad ? prevBreakdown.queries.find(x => x.query === q.query) || null : null)
    const uploads = version.uploads || []
    const rankUpload = uploads.find(u => u.kind === 'rankings')
    const gscUpload = uploads.find(u => u.kind === 'gsc_queries') || uploads.find(u => u.kind === 'gsc_pages')
    const queries = showAllQueries ? breakdown.queries : breakdown.queries.slice(0, TOP_QUERIES)
    const hidden = breakdown.queries.length - queries.length

    perfBlock = (
      <>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <StatBox
            value={avg ?? '—'}
            change={summary.avgPositionChange}
            label={<>Avg position <Hint size={11}>Average rank across this page's tracked keywords, from the rank tracker upload. The chip on the card is the primary keyword only. The change compares keywords that ranked in both reviews, so keywords entering or leaving do not read as movement.</Hint></>}
            sub={rankUpload ? fmtDate(rankUpload.uploaded_at) : null}
          />
          <StatBox value={formatNumber(summary.clicks)} change={summary.clicksChange} label="Clicks" sub={period || null} />
          <StatBox
            value={metric ? formatNumber(metric.impressions) : '—'}
            change={metric ? change(metric.impressions, prevHad && prevMetric ? prevMetric.impressions : null) : null}
            label="Impressions"
            sub={period || null}
          />
        </div>

        {!(readOnly && breakdown.queries.length === 0 && breakdown.total === 0) && <Section label="Search Console queries" hint={gscUpload ? `GSC · ${fmtDate(gscUpload.uploaded_at)}${breakdown.queries.some(q => q.attribution === 'page') ? '' : ' · ≈ inferred from keywords'}` : 'GSC'}>
          {breakdown.queries.length === 0 && breakdown.total === 0 ? (
            <p className="text-xs text-gray-400 italic">No Search Console data matched this page.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] text-gray-400">
                  <th className="text-left font-semibold pb-1.5">Query</th>
                  <th className="text-right font-semibold pb-1.5">Clicks</th>
                  <th className="text-right font-semibold pb-1.5">Imp.</th>
                  <th className="text-right font-semibold pb-1.5">Change</th>
                </tr>
              </thead>
              <tbody>
                {queries.map(q => {
                  const pq = prevQuery(q)
                  return (
                    <tr key={q.id || q.query} className="border-t border-gray-100">
                      <td className="py-1.5 text-gray-700 break-words">
                        {q.query}
                        {q.attribution === 'inferred' && <span className="ml-1 text-[10px] text-gray-400" title="Attributed to this page because it contains one of its tracked keywords">≈</span>}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{formatNumber(q.clicks)}</td>
                      <td className="py-1.5 text-right tabular-nums text-gray-500">{formatNumber(q.impressions)}</td>
                      <td className="py-1.5 text-right"><ChangeIndicator change={change(q.clicks, prevHad ? (pq ? pq.clicks : null) : null)} /></td>
                    </tr>
                  )
                })}
                {hidden > 0 && (
                  <tr className="border-t border-gray-100">
                    <td colSpan={4} className="py-1.5">
                      <button type="button" onClick={() => setShowAllQueries(true)} className="inline-flex items-center gap-1 text-xs text-coral hover:text-coral-dark">
                        <ChevronDown size={12} /> See {hidden} more quer{hidden === 1 ? 'y' : 'ies'}
                      </button>
                    </td>
                  </tr>
                )}
                {showAllQueries && breakdown.queries.length > TOP_QUERIES && (
                  <tr className="border-t border-gray-100">
                    <td colSpan={4} className="py-1.5">
                      <button type="button" onClick={() => setShowAllQueries(false)} className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-charcoal">
                        <ChevronUp size={12} /> Show top {TOP_QUERIES} only
                      </button>
                    </td>
                  </tr>
                )}
                <tr className="border-t border-gray-100 text-gray-500 italic">
                  <td className="py-1.5">Additional clicks from other queries <Hint size={11}>Clicks Google reports for this page that did not match a listed query, including the queries Google keeps anonymous. Included so the total matches the Search Console pages export.</Hint></td>
                  <td className="py-1.5 text-right tabular-nums">{formatNumber(breakdown.anonymous)}</td>
                  <td className="py-1.5 text-right tabular-nums text-gray-400">{metric ? formatNumber(Math.max(0, (metric.impressions || 0) - breakdown.queries.reduce((s, q) => s + (Number(q.impressions) || 0), 0))) : ''}</td>
                  <td className="py-1.5 text-right"><ChangeIndicator change={change(breakdown.anonymous, prevHad ? prevBreakdown.anonymous : null)} /></td>
                </tr>
                <tr className="border-t border-gray-200 font-semibold text-charcoal">
                  <td className="py-1.5">Total page</td>
                  <td className="py-1.5 text-right tabular-nums">{formatNumber(breakdown.total)}</td>
                  <td className="py-1.5 text-right tabular-nums">{metric ? formatNumber(metric.impressions) : ''}</td>
                  <td className="py-1.5 text-right"><ChangeIndicator change={summary.clicksChange} /></td>
                </tr>
              </tbody>
            </table>
          )}
        </Section>}
      </>
    )
  }

  return (
    <motion.aside
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.18 }}
      className="w-[26rem] shrink-0 rounded-xl border border-gray-200 bg-white shadow-sm p-5 self-start sticky top-[calc(5rem+var(--client-band,0px))] max-h-[calc(100vh-7rem-var(--client-band,0px))] overflow-y-auto"
    >
      <div className="flex items-start justify-between gap-3">
        {/* Status and post type belong to SEO Foundations (the planning version) */}
        {isReview ? (
          <div className="text-[11px] font-semibold text-gray-400 pt-1">{versionPeriodLabel(version) || version?.name}</div>
        ) : readOnly ? (
          <div className="pt-1"><StatusChip status={page.status} /></div>
        ) : (
        <div className="flex items-center gap-2">
          <Select value={page.status} onValueChange={v => updatePage(page.id, { status: v }, { immediate: true })}>
            <SelectTrigger className="h-7 w-auto border-0 bg-transparent p-0 shadow-none focus:ring-0 gap-1 [&>svg]:opacity-40">
              <StatusChip status={page.status} />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map(s => <SelectItem key={s} value={s}>{STATUS_META[s].label}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex rounded-md border border-gray-200 text-[10px] overflow-hidden">
            {['page', 'post'].map(t => (
              <button
                key={t}
                type="button"
                onClick={() => updatePage(page.id, { post_type: t }, { immediate: true })}
                className={cn('px-1.5 py-0.5', (page.post_type || 'page') === t ? 'bg-charcoal text-white' : 'text-gray-400 hover:bg-gray-50')}
                title="WordPress post type"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        )}
        <div className="flex items-center gap-2">
          {readOnly ? (page.is_priority && (
            <span className="inline-flex items-center gap-1 rounded-full border border-coral bg-coral px-2 py-0.5 text-[11px] font-medium text-white">
              <Flag size={11} fill="currentColor" /> Priority
            </span>
          )) : (
          <button
            type="button"
            onClick={() => updatePage(page.id, { is_priority: !page.is_priority }, { immediate: true })}
            title={page.is_priority ? 'Priority: actively being worked on. Click to clear.' : 'Mark as a priority hub or page'}
            className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors', page.is_priority ? 'border-coral bg-coral text-white' : 'border-gray-200 text-gray-400 hover:border-coral hover:text-coral')}
          >
            <Flag size={11} fill={page.is_priority ? 'currentColor' : 'none'} /> Priority
          </button>
          )}
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600" title="Close"><X size={16} /></button>
        </div>
      </div>

      <h2 className="text-lg font-semibold text-charcoal mt-3 leading-tight">
        <EditableText value={page.name} onChange={v => v && updatePage(page.id, { name: v })} disabled={readOnly} />
      </h2>
      <div className="text-xs text-gray-500 font-mono mt-1">
        <EditableText value={page.url} onChange={commitUrl} title="Click to edit URL. Children can follow." disabled={readOnly} />
      </div>

      {!foundations ? null : readOnly ? (template && (
        <div className="flex items-center gap-2 mt-3 text-xs">
          <span className="text-gray-400 w-20 shrink-0">Template</span>
          <span className="text-charcoal">{templateLabel(template)}</span>
        </div>
      )) : (
      <div className="flex items-center gap-2 mt-3 text-xs">
        <span className="text-gray-400 w-20 shrink-0">Template</span>
        <Select value={page.template_id || '__none__'} onValueChange={v => updatePage(page.id, { template_id: v === '__none__' ? null : v }, { immediate: true })}>
          <SelectTrigger className="h-7 w-auto min-w-[10rem] text-xs">
            <SelectValue placeholder="Choose template" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__"><span className="text-gray-400">No template</span></SelectItem>
            {sitemap.templates.map(t => <SelectItem key={t.id} value={t.id}>{templateLabel(t)}</SelectItem>)}
          </SelectContent>
        </Select>
        {template && (
          <button type="button" onClick={() => onJumpTemplate(template.id)} className="inline-flex items-center gap-1 text-coral hover:text-coral-dark" title="View template">
            <ExternalLink size={12} /> View
          </button>
        )}
      </div>
      )}

      {!isHome(page) && !readOnly && (
        <div className="flex items-center gap-2 mt-2 text-xs">
          <span className="text-gray-400 w-20 shrink-0 whitespace-nowrap inline-flex items-center gap-1">Show under <Hint>Shows this page under another page on the board so related pages sit together, like team profiles under the Team page. Visual only: the URL, hierarchy and WordPress export do not change.</Hint></span>
          <Select value={page.group_parent_id || '__auto__'} onValueChange={v => updatePage(page.id, { group_parent_id: v === '__auto__' ? null : v }, { immediate: true })}>
            <SelectTrigger className="h-7 w-auto min-w-[10rem] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-80">
              <SelectItem value="__auto__">
                <span className="text-gray-500">{naturalParent && !isHome(naturalParent) ? `Its URL parent (${naturalParent.name})` : 'Its own column'}</span>
              </SelectItem>
              {groupTargets.map(t => <SelectItem key={t.id} value={t.id}>{t.name} <span className="text-gray-400 font-mono">{t.url}</span></SelectItem>)}
            </SelectContent>
          </Select>
          {page.group_parent_id && <span className="text-[10px] text-gray-400">grouped</span>}
        </div>
      )}

      {rolledUp && (() => {
        const under = rolledUp === 'site' ? sitemap.pages.filter(p => p.id !== page.id) : visualDescendants(sitemap.pages, page)
        if (!under.length) return null
        const agg = aggregatePages(sitemap, version, [page, ...under])
        return (
          <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
            <div className="flex items-center gap-1.5 text-charcoal font-medium mb-1.5">
              <Layers size={12} className="text-gray-400" />
              {rolledUp === 'site' ? `All ${agg.pageCount} pages` : <>All {agg.pageCount} pages under <span className="font-mono font-normal text-gray-600">{page.url}</span></>}
            </div>
            <div className="grid grid-cols-4 gap-2 tabular-nums">
              {isReview && (
                <div>
                  <div className="text-base font-semibold text-charcoal flex items-baseline gap-1">{agg.avgPosition ?? '—'} <ChangeIndicator change={agg.avgPositionChange} /></div>
                  <div className="text-gray-500">avg position</div>
                </div>
              )}
              <div><div className="text-base font-semibold text-charcoal">{formatNumber(agg.volume)}</div><div className="text-gray-500">volume /mo</div></div>
              {isReview && <div><div className="text-base font-semibold text-charcoal flex items-baseline gap-1">{formatNumber(agg.clicks)} <ChangeIndicator change={agg.clicksChange} /></div><div className="text-gray-500">clicks</div></div>}
              {isReview && <div><div className="text-base font-semibold text-charcoal">{formatNumber(agg.impressions)}</div><div className="text-gray-500">impressions</div></div>}
              {!isReview && <div><div className="text-base font-semibold text-charcoal">{agg.keywordCount}</div><div className="text-gray-500">keywords</div></div>}
            </div>
            <div className="text-gray-400 mt-1.5">The figures below are this page on its own.</div>
          </div>
        )
      })()}

      {perfBlock}

      {!(readOnly && !(page.keywords || []).length) && (
      <Section label={showPerf ? 'Keyword cluster and rankings' : 'Keyword cluster'} hint={showPerf ? 'Click a heading to sort' : 'Volumes /mo · click a heading to sort'}>
        <KeywordTable
          sitemap={sitemap}
          version={version}
          page={page}
          onAdd={addKeyword}
          onUpdate={updateKeyword}
          onSetPrimary={setPrimaryKeyword}
          onDelete={deleteKeyword}
          onBulkEdit={onBulkEdit ? () => onBulkEdit(page.id) : null}
          readOnly={readOnly}
        />
      </Section>
      )}

      {foundations && !(readOnly && !(template && normaliseBlocks(template.blocks).length)) && (
      <Section label={template ? `Page template · ${templateLabel(template)}` : 'Page template'}>
        {!template && !readOnly && addTemplate ? (
          <TemplateBuilder
            sitemap={sitemap}
            page={page}
            onSave={async fields => {
              const tpl = addTemplate(fields)
              await tpl.saved
              updatePage(page.id, { template_id: tpl.id }, { immediate: true })
            }}
          />
        ) : (
          <TemplateOutline template={template} values={dynamicValues(page, h, sitemap.dynamic_fields)} onOpen={template && !readOnly ? () => onJumpTemplate(template.id) : null} />
        )}
      </Section>
      )}

      {!readOnly && (
      <div className="pt-4 mt-4 border-t border-gray-100 flex justify-end">
        <button
          type="button"
          onClick={() => onDeletePage(page)}
          className="inline-flex items-center gap-1.5 text-xs text-red-500 hover:text-red-700 hover:bg-red-50 rounded-md px-2 py-1 transition-colors"
        >
          <Trash2 size={13} /> Remove page
        </button>
      </div>
      )}
    </motion.aside>
  )
}

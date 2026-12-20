import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import {
  ArrowLeft, Download, Upload, ChevronDown, Loader2, Check, Circle, AlertTriangle, Map as MapIcon, FileSpreadsheet, ListTree, Plus, Globe, Flag, MoreHorizontal, RotateCcw, FileText, FolderTree, Sparkles,
} from 'lucide-react'
import { LoadingSpinner, UndoToast, Hint, ConfirmDialog } from '@/components'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu'
import { useClientRoute, useAuth } from '@/hooks'
import { useClientView } from '@/hooks/useClientView'
import { useAccess } from '@/hooks/useAccess'
import { ClientTabs, ClientToolbar } from '@/components/ClientTabs'
import { useSitemapData } from '@/hooks/useSitemapData'
import { REVIEW_CADENCES } from '@/lib/sitemap/defaults'
import { sortedVersions, versionPeriodLabel } from '@/lib/sitemap/perf'
import { moveAmong } from '@/lib/sitemap/tree'
import { generateId } from '@/lib/constants'
import { buildReviewSnapshot } from '@/lib/sitemap/matching'
import { downloadText } from '@/lib/sitemap/csv'
import { buildWordPressCsv, wordPressFilename } from '@/lib/sitemap/wordpressExport'
import { buildSitemapDataCsv, buildKeywordClusterCsv, buildCopyCsv, dataFilename } from '@/lib/sitemap/dataExport'
import { buildCopyBrief, copyBriefFilename } from '@/lib/sitemap/copyBrief'
import { VersionPills } from './components/VersionPills'
import { Legend } from './components/Legend'
import { TreeView } from './components/TreeView'
import { TableView } from './components/TableView'
import { DetailPanel } from './components/DetailPanel'
import { KeywordsTab } from './components/KeywordsTab'
import { UrlsTab } from './components/UrlsTab'
import { TemplatesTab } from './components/TemplatesTab'
import { CopyTab } from './components/CopyTab'
import { CopyImportModal } from './components/CopyImportModal'
import { DynamicFieldsModal } from './components/DynamicFieldsModal'
import { SourceStrip } from './components/SourceStrip'
import { PriorityKeywords } from './components/PriorityKeywords'
import { ImportModal } from './components/ImportModal'
import { NewVersionModal } from './components/NewVersionModal'
import { AddPageModal } from './components/AddPageModal'
import { MenusModal } from './components/MenusModal'
import { BulkKeywordsModal } from './components/BulkKeywordsModal'
import { TidyModal } from './components/TidyModal'
import { looseFolders } from '@/lib/sitemap/tidy'

const TABS = [
  { value: 'sitemap', label: 'Sitemap' },
  { value: 'keywords', label: 'Keyword Research', feature: 'sitemap_keywords' },
  { value: 'urls', label: 'URL Architecture', foundationsOnly: true, feature: 'sitemap_urls' },
  { value: 'templates', label: 'Templates', foundationsOnly: true, feature: 'sitemap_templates' },
  { value: 'copy', label: 'Copywriting', foundationsOnly: true, feature: 'sitemap_copy' },
]

const ROLLUPS = [
  { value: 'site', label: 'Site', title: 'Everything rolled up into Home' },
  { value: 'hubs', label: 'Hubs', title: 'Each top-level page summed over its children' },
  { value: 'all', label: 'All pages', title: 'Every page with its own numbers' },
]

export default function SitemapTool() {
  const { client, clientId, clientsLoading } = useClientRoute()
  const { user } = useAuth()
  const { can } = useAccess()
  const { clientView } = useClientView()
  const data = useSitemapData(clientId)
  const { sitemap, loading, error, saveStatus, saveError, retrySave } = data

  const [tab, setTab] = useState('sitemap')
  const [view, setView] = useState('tree')
  const [versionId, setVersionId] = useState(null)
  const [selectedPageId, setSelectedPageId] = useState(null)
  const [highlightTemplateId, setHighlightTemplateId] = useState(null)
  const [showImport, setShowImport] = useState(false)
  const [versionModal, setVersionModal] = useState(null) // null | { existing: version|null }
  const [addPage, setAddPage] = useState(null)           // null | defaults
  const [showMenus, setShowMenus] = useState(false)
  const [bulkEdit, setBulkEdit] = useState(null)          // null | { pageId: string|null, pageIds?: string[] }
  // Defaults on arrival: Sitemap tab, latest version, Priority keywords on, Tracked keywords off, Hubs roll-up, Tree view
  const [filters, setFilters] = useState({ hideNoKeyword: false, priorityOnly: false, looseOnly: false })
  const [showTidy, setShowTidy] = useState(false)
  const [confirmFoundations, setConfirmFoundations] = useState(null) // null | true (turn on) | false (turn off)
  const [confirmRemake, setConfirmRemake] = useState(false)
  const [showCopyImport, setShowCopyImport] = useState(false)
  const [showFields, setShowFields] = useState(false)
  const openFields = useCallback(() => setShowFields(true), [])
  const [rollup, setRollup] = useState('hubs')            // 'site' | 'hubs' | 'all'
  const [collapsed, setCollapsed] = useState(new Set())    // hub ids rolled up individually
  const [undo, setUndo] = useState(null)
  const [creating, setCreating] = useState(false)

  // /sitemap/:id?start=foundations (or =site) creates the sitemap and opens the matching import once
  const [searchParams, setSearchParams] = useSearchParams()
  const autoStarted = useRef(false)
  useEffect(() => {
    if (loading || sitemap || autoStarted.current) return
    const start = searchParams.get('start')
    if (start !== 'foundations' && start !== 'site') return
    autoStarted.current = true
    setSearchParams({}, { replace: true })
    startSitemap(start === 'foundations' ? 'files' : 'site', { foundations: start === 'foundations' })
  }, [loading, sitemap, searchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  const versions = useMemo(() => (sitemap ? sortedVersions(sitemap) : []), [sitemap])
  // Client view has no version switching: the client sees the latest
  const version = (!clientView && versions.find(v => v.id === versionId)) || versions[versions.length - 1] || null
  const isReview = version?.type === 'review'
  const selectedPage = sitemap?.pages.find(p => p.id === selectedPageId) || null
  // Templates and URL Architecture belong to SEO Foundations (the planning
  // version) and to the team; Client view keeps the Sitemap and Keyword Research
  // A sitemap of the current site (not SEO Foundations) has no Templates, URL Architecture or Copywriting
  const foundations = sitemap?.is_foundations !== false
  const visibleTabs = TABS.filter(t => (!t.foundationsOnly || (foundations && !isReview && !clientView)) && (!t.feature || can(t.feature)))
  // Loose pages: no page at their URL folder, so they fall to the home page (team profiles at /team/x/ with the team page at /about/team/)
  const loose = useMemo(() => (sitemap ? looseFolders(sitemap.pages) : []), [sitemap])
  const looseCount = loose.reduce((n, g) => n + g.pages.length, 0)
  const looseIds = useMemo(() => new Set(loose.flatMap(g => g.pages.map(p => p.id))), [loose])
  const viewFilters = useMemo(() => ({ ...filters, looseIds: filters.looseOnly && looseCount ? looseIds : null }), [filters, looseIds, looseCount])
  useEffect(() => { if (filters.looseOnly && !looseCount) setFilters(f => ({ ...f, looseOnly: false })) }, [filters.looseOnly, looseCount])
  // A tab switched off for this person (Team access) falls back to the Sitemap
  useEffect(() => { if (!visibleTabs.some(t => t.value === tab)) setTab('sitemap') }, [visibleTabs, tab])

  useEffect(() => { if ((isReview || clientView || !foundations) && (tab === 'templates' || tab === 'urls' || tab === 'copy')) setTab('sitemap') }, [isReview, clientView, foundations, tab])

  function toggleCollapse(id) {
    if (id === '__site__') { setRollup('hubs'); return }
    if (rollup === 'hubs') { setRollup('all'); setCollapsed(new Set(sitemap.pages.filter(p => p.id !== id && !p.group_parent_id).map(p => p.id))); return }
    setCollapsed(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }

  useEffect(() => { if (!selectedPage && selectedPageId) setSelectedPageId(null) }, [selectedPage, selectedPageId])
  useEffect(() => { if (tab !== 'templates') setHighlightTemplateId(null) }, [tab])

  const selectPage = useCallback((id) => {
    setSelectedPageId(id)
    if (tab === 'keywords' || tab === 'templates') setTab('sitemap')
  }, [tab])

  function jumpToTemplate(templateId) {
    setTab('templates')
    setHighlightTemplateId(templateId)
  }

  function handleAddPage(defaults) {
    if (defaults.url === '/' && defaults.name) {
      const tpl = sitemap.templates.find(t => t.name.toLowerCase() === 'home') || null
      const page = data.addPage({ ...defaults, template_id: tpl?.id || null })
      setSelectedPageId(page.id)
      return
    }
    setAddPage(defaults)
  }

  function handleDeletePage(page) {
    const removed = data.deletePage(page.id)
    setSelectedPageId(null)
    if (removed) setUndo({ message: `Removed "${removed.name}"`, pages: [removed] })
  }

  // Table bulk edit: the ticked pages edited together
  const bulkActions = {
    updatePages: data.updatePages,
    editKeywords: (pageIds) => setBulkEdit({ pageId: null, pageIds }),
    deletePages: (pageIds) => {
      const removed = data.deletePages(pageIds)
      if (pageIds.includes(selectedPageId)) setSelectedPageId(null)
      if (removed.length) setUndo({ message: removed.length === 1 ? `Removed "${removed[0].name}"` : `Removed ${removed.length} pages`, pages: removed })
    },
  }

  /**
   * Create or replace a review from uploaded rows. If the files revealed pages
   * or keywords the tree lacks and the user kept the option on, those land
   * first, then the rows are matched against the grown tree so the new pages
   * carry their performance data straight away.
   */
  /** Reorder a page among the siblings shown on the board (left/right for silos, up/down within a column). */
  function handleMove(pageId, direction, { siblings }) {
    const next = moveAmong(siblings, pageId, direction)
    if (!next) return
    // Re-number just these siblings, keeping their existing sort slots so the rest of the tree is untouched
    const slots = siblings.map(p => p.sort_order ?? 0).sort((a, b) => a - b)
    const distinct = new Set(slots).size === slots.length
    const base = distinct ? slots : next.map((_, i) => i + Math.min(...slots))
    data.reorderPages(next, base)
  }

  async function handleReviewConfirm({ name, period_start, period_end, rows, additions, applyVolumes, uploadsMeta, existingVersionId, hasFiles }) {
    // Name or period change only
    if (existingVersionId && !hasFiles) {
      data.updateVersion(existingVersionId, { name, period_start, period_end })
      return
    }
    // Pick the new version straight away; the modal has already closed and
    // the writes below run behind the save indicator.
    const newId = existingVersionId || generateId()
    if (!existingVersionId) setVersionId(newId)
    try {
      let matchSitemap = sitemap
      if (additions && (additions.pageInserts.length || additions.keywordInserts.length)) {
        const result = await data.applyOperations({ pageInserts: additions.pageInserts, keywordInserts: additions.keywordInserts })
        if (result?.pages) matchSitemap = { ...sitemap, pages: result.pages }
      }
      const snapshot = buildReviewSnapshot({ sitemap: matchSitemap, ...rows })
      const uploads = uploadsMeta.map(u => {
        const unmatchedKey = { gsc_pages: 'pages', gsc_queries: 'queries', rankings: 'keywords', volumes: 'volumes' }[u.kind]
        return { ...u, row_count: snapshot.stats[u.kind].rows, matched_count: snapshot.stats[u.kind].matched, unmatched: (snapshot.unmatched[unmatchedKey] || []).slice(0, 500) }
      })
      if (existingVersionId) {
        data.updateVersion(existingVersionId, { name, period_start, period_end })
        await data.replaceVersionData(existingVersionId, { snapshot, uploads })
      } else {
        await data.addVersion({ id: newId, name, type: 'review', snapshot, uploads, period_start, period_end })
      }
      if (applyVolumes && snapshot.volumeUpdates.length) {
        await data.applyOperations({ keywordUpdates: snapshot.volumeUpdates.map(u => ({ keywordId: u.keyword_id, fields: { volume: u.to } })) })
      }
    } catch (err) {
      console.error('Review version error:', err)
    }
  }

  async function startSitemap(thenImport, { foundations: asFoundations = false } = {}) {
    setCreating(true)
    try {
      await data.createSitemap({ foundations: asFoundations })
      if (thenImport) setShowImport(thenImport)
    } finally {
      setCreating(false)
    }
  }

  async function remakeFoundations() {
    setSelectedPageId(null)
    setVersionId(null)
    setTab('sitemap')
    await data.deleteSitemap()
  }

  function exportWordPress() { downloadText(wordPressFilename(client?.name), buildWordPressCsv(sitemap)) }
  function exportData() { downloadText(dataFilename(client?.name, isReview ? version : null, 'sitemap'), buildSitemapDataCsv(sitemap, isReview ? version : null)) }
  function exportCopyBrief() { downloadText(copyBriefFilename(client?.name), buildCopyBrief(sitemap, client?.name), 'text/markdown;charset=utf-8') }
  function exportCopy() { downloadText(dataFilename(client?.name, null, 'copywriting'), buildCopyCsv(sitemap)) }
  function exportKeywords() { downloadText(dataFilename(client?.name, null, 'keyword-clusters'), buildKeywordClusterCsv(sitemap)) }

  // ─── Render ───────────────────────────────────────────────
  if (clientsLoading || (client && loading)) {
    return <div className="flex items-center justify-center py-20"><LoadingSpinner /></div>
  }
  if (!client) {
    return (
      <div className="max-w-2xl">
        <Link to="/clients" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-coral mb-6"><ArrowLeft size={16} /> Back to clients</Link>
        <p className="text-gray-500">Client not found.</p>
      </div>
    )
  }

  const saveIndicator = saveStatus === 'saving' ? (
    <span className="text-xs font-normal text-gray-400 inline-flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Saving…</span>
  ) : saveStatus === 'error' ? (
    <span className="text-xs font-normal text-red-500 inline-flex items-center gap-1"><Circle size={8} fill="currentColor" /> Save failed</span>
  ) : saveStatus === 'unsaved' ? (
    <span className="text-xs font-normal text-amber-500 inline-flex items-center gap-1"><Circle size={8} fill="currentColor" /> Unsaved changes</span>
  ) : saveStatus === 'saved' ? (
    <span className="text-xs font-normal text-green-500 inline-flex items-center gap-1"><Check size={12} /> Saved</span>
  ) : null

  return (
    <div className="w-full">
      <ClientTabs client={client} />
      {!clientView && saveError && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center gap-2">
          <AlertTriangle size={16} className="text-red-500 shrink-0" />
          <p className="text-sm text-red-700 flex-1">{saveError}</p>
          <button onClick={retrySave} className="text-xs font-medium text-red-700 hover:text-red-900 bg-red-100 hover:bg-red-200 px-2.5 py-1 rounded transition-colors">Retry</button>
        </div>
      )}
      {error && <div className="mb-4 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{error}</div>}

      {/* Header. Client view: the name and the period the sitemap covers; no
          review cadence, import, export or versions. */}
      {clientView ? (
        <div className="mb-5">
          <div className="text-[11px] font-semibold text-gray-400">Sitemap{version ? ` · ${isReview ? (versionPeriodLabel(version) || version.name) : version.name}` : ''}</div>
          <h1 className="text-2xl font-semibold text-charcoal">{client.name}</h1>
        </div>
      ) : (
      <ClientToolbar>
      <div className="!pointer-events-none flex w-full flex-col lg:flex-row lg:items-start justify-between gap-4 [&>*]:pointer-events-auto">
        <div className="flex items-start gap-3">
          <Link to="/sitemap" className="text-gray-400 hover:text-gray-600 mt-1.5" title="Back to Sitemap Tool"><ArrowLeft size={20} /></Link>
          <div>
            <div className="text-[11px] font-semibold text-gray-400">Sitemap Tool{sitemap ? (foundations ? ' · SEO Foundations' : ' · Current site') : ''}</div>
            <h1 className="text-2xl font-semibold text-charcoal flex items-center gap-3">
              {client.name}
              {saveIndicator}
            </h1>
            {sitemap && (
              <div className="flex items-center gap-2 mt-1.5 text-sm text-gray-500">
                <span className="inline-flex items-center gap-1">Review cadence <Hint>How often a performance review version is added for this client. A reminder for the team; nothing is scheduled automatically.</Hint></span>
                <Select value={sitemap.review_cadence} onValueChange={v => data.updateSitemap({ review_cadence: v })}>
                  <SelectTrigger className="h-7 w-auto text-sm border-0 bg-transparent p-0 shadow-none font-medium text-charcoal gap-1 focus:ring-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REVIEW_CADENCES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </div>

        {sitemap && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setShowImport('files')}>
              <Upload size={15} className="mr-1.5" /> Import
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary"><Download size={15} className="mr-1.5" /> Export <ChevronDown size={14} className="ml-1 opacity-60" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                {foundations && <>
                <DropdownMenuLabel className="text-[10px] text-gray-400">For the build</DropdownMenuLabel>
                <DropdownMenuItem onClick={exportWordPress}><FileSpreadsheet size={14} className="mr-2 text-gray-400" /> WordPress import CSV</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowMenus(true)}><ListTree size={14} className="mr-2 text-gray-400" /> Edit WordPress menus…</DropdownMenuItem>
                <DropdownMenuSeparator />
                </>}
                <DropdownMenuLabel className="text-[10px] text-gray-400">Sitemap data</DropdownMenuLabel>
                <DropdownMenuItem onClick={exportData}><MapIcon size={14} className="mr-2 text-gray-400" /> Sitemap &amp; metadata CSV{isReview ? ' (with performance)' : ''}</DropdownMenuItem>
                <DropdownMenuItem onClick={exportKeywords}><FileSpreadsheet size={14} className="mr-2 text-gray-400" /> Keyword clusters CSV</DropdownMenuItem>
                {foundations && can('sitemap_copy') && <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[10px] text-gray-400">Copywriting</DropdownMenuLabel>
                <DropdownMenuItem onClick={exportCopyBrief}><FileText size={14} className="mr-2 text-gray-400" /> Copywriting brief (for a writer or Claude)</DropdownMenuItem>
                <DropdownMenuItem onClick={exportCopy}><FileSpreadsheet size={14} className="mr-2 text-gray-400" /> Copywriting CSV</DropdownMenuItem>
                </>}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" aria-label="More"><MoreHorizontal size={16} /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuItem onClick={() => setShowTidy(true)}>
                  <FolderTree size={14} className="mr-2 text-gray-400" /> Tidy up{looseCount ? ` (${looseCount} loose page${looseCount === 1 ? '' : 's'})` : ''}…
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {foundations ? (
                  <DropdownMenuItem onClick={() => setConfirmFoundations(false)}>
                    <Sparkles size={14} className="mr-2 text-gray-400" /> Turn off SEO Foundations…
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => setConfirmFoundations(true)}>
                    <Sparkles size={14} className="mr-2 text-coral" /> Start SEO Foundations…
                  </DropdownMenuItem>
                )}
                {foundations && can('sitemap_copy') && (
                  <DropdownMenuItem onClick={() => setShowCopyImport(true)}>
                    <Upload size={14} className="mr-2 text-gray-400" /> Import copywriting brief…
                  </DropdownMenuItem>
                )}
                {can('sitemap_remake') && <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setConfirmRemake(true)} className="text-red-600 focus:text-red-700">
                    <RotateCcw size={14} className="mr-2" /> {foundations ? 'Remake SEO Foundations…' : 'Start the sitemap again…'}
                  </DropdownMenuItem>
                </>}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
      </ClientToolbar>
      )}

      {/* No sitemap yet */}
      {!sitemap && clientView && (
        <div className="mx-auto mt-10 max-w-lg rounded-xl border border-gray-200 bg-white px-8 py-16 text-center">
          <h2 className="text-lg font-medium text-charcoal">No sitemap yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-gray-500">Turn Client view off to start one for {client.name}.</p>
        </div>
      )}
      {!sitemap && !clientView && (
        <div className="max-w-3xl mx-auto mt-10">
          <h2 className="text-2xl font-extralight tracking-tight text-charcoal text-center">What are we doing for {client.name}?</h2>
          <div className="grid sm:grid-cols-2 gap-4 mt-6">
            <Card className="p-6 rounded-[1.75rem] flex flex-col">
              <div className="text-3xl font-extralight text-coral-light">01</div>
              <h3 className="mt-2 text-lg font-medium text-charcoal">Just the current site</h3>
              <p className="mt-1.5 text-sm text-gray-500 flex-1">Pull in the sitemap of the site as it is, to track pages and keywords and review Search Console against it.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button onClick={() => startSitemap('site')} disabled={creating}>{creating ? <Loader2 size={16} className="animate-spin mr-1.5" /> : <Globe size={16} className="mr-1.5" />} Import from website</Button>
              </div>
            </Card>
            <Card className="p-6 rounded-[1.75rem] flex flex-col">
              <div className="text-3xl font-extralight text-coral-light">02</div>
              <h3 className="mt-2 text-lg font-medium text-charcoal">Planning a new site</h3>
              <p className="mt-1.5 text-sm text-gray-500 flex-1">SEO Foundations for a web build: the proposed sitemap, keyword clusters, page templates and copywriting.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => startSitemap('files', { foundations: true })} disabled={creating}><Sparkles size={16} className="mr-1.5" /> Start SEO Foundations</Button>
                <Button variant="ghost" onClick={() => startSitemap(false, { foundations: true })} disabled={creating}><Plus size={16} className="mr-1.5" /> Start blank</Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {sitemap && (
        <>
          {/* Toolbar: tabs + versions. Sticks under the client's tabs with the header; the versions are its floor. */}
          <ClientToolbar>
          <div className="!pointer-events-none flex w-full flex-col xl:flex-row xl:items-center justify-between gap-3 [&>*]:pointer-events-auto">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="bg-gray-100">
                {visibleTabs.map(t => (
                  <TabsTrigger key={t.value} value={t.value} className="data-[state=active]:bg-charcoal data-[state=active]:text-white">{t.label}</TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            {!clientView && (
              <VersionPills
                sitemap={sitemap}
                currentId={version?.id}
                onSelect={setVersionId}
                onRename={(id, name) => data.updateVersion(id, { name })}
                onDelete={(id) => { data.deleteVersion(id); if (id === version?.id) setVersionId(null) }}
                onNew={() => setVersionModal({ existing: null })}
              />
            )}
          </div>
          </ClientToolbar>

          {isReview && !clientView && (
            <div className="mb-4">
              <SourceStrip
                version={version}
                onReplace={() => setVersionModal({ existing: version })}
                onDeleteUpload={(uploadId) => data.deleteUpload(version.id, uploadId)}
              />
              <div className="mt-2">
                <PriorityKeywords sitemap={sitemap} version={version} onSave={(ids, opts) => data.setReviewPriorityKeywords(version.id, ids, opts)} />
              </div>
            </div>
          )}

          <div className="flex gap-5 items-start">
            <div className="flex-1 min-w-0">
              {tab === 'sitemap' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <Legend isReview={isReview} />
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer select-none">
                        <input type="checkbox" className="accent-[#E8806A]" checked={filters.priorityOnly} onChange={e => setFilters(f => ({ ...f, priorityOnly: e.target.checked }))} />
                        <Flag size={11} className="text-coral" fill="currentColor" /> Priority keywords
                        <Hint>Only the hubs and pages flagged Priority in their panel: the ones actively being worked on for this client.</Hint>
                      </label>
                      {!clientView && looseCount > 0 && (
                        <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer select-none">
                          <input type="checkbox" className="accent-[#E8806A]" checked={filters.looseOnly} onChange={e => setFilters(f => ({ ...f, looseOnly: e.target.checked }))} />
                          No parent ({looseCount})
                          <Hint>Pages with no page at their URL folder, so they sit loose on the home page. Tidy up (the ⋯ menu) puts them under the page they belong to.</Hint>
                        </label>
                      )}
                      <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer select-none" title="Only pages with a tracked keyword cluster">
                        <input type="checkbox" className="accent-[#E8806A]" checked={filters.hideNoKeyword} onChange={e => setFilters(f => ({ ...f, hideNoKeyword: e.target.checked }))} />
                        Tracked keywords
                        <Hint>Only pages with a keyword cluster. Hides functional pages such as About and Contact.</Hint>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold text-gray-400 inline-flex items-center gap-1">Roll up <Hint>Sums clicks, impressions and volume up the tree. Site rolls every page into Home. Hubs sums each top-level page with the pages beneath it. All pages shows each page on its own.</Hint></span>
                        <div className="flex bg-gray-100 rounded-lg p-0.5">
                          {ROLLUPS.map(r => (
                            <button
                              key={r.value}
                              title={r.title}
                              onClick={() => { setRollup(r.value); if (r.value !== 'all') setCollapsed(new Set()) }}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${rollup === r.value && !(r.value === 'all' && collapsed.size) ? 'bg-white text-charcoal shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex bg-gray-100 rounded-lg p-0.5">
                        {['tree', 'table'].map(v => (
                          <button
                            key={v}
                            onClick={() => setView(v)}
                            className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${view === v ? 'bg-white text-charcoal shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  {!clientView && !isReview && loose.some(g => g.pages.length > 1) && !filters.looseOnly && (
                    <button type="button" onClick={() => setShowTidy(true)} className="mb-3 inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-coral">
                      <FolderTree size={12} className="text-coral" /> {looseCount} page{looseCount === 1 ? ' has' : 's have'} no parent page. Tidy up
                    </button>
                  )}
                  {view === 'tree'
                    ? <TreeView sitemap={sitemap} version={version} selectedPageId={selectedPageId} onSelectPage={selectPage} onAddPage={handleAddPage} onMove={handleMove} filters={viewFilters} rollup={rollup} collapsed={collapsed} onToggleCollapse={toggleCollapse} readOnly={clientView} />
                    : <TableView sitemap={sitemap} version={version} selectedPageId={selectedPageId} onSelectPage={selectPage} filters={viewFilters} rollup={rollup} collapsed={collapsed} bulk={clientView ? null : bulkActions} />}
                </>
              )}
              {tab === 'keywords' && <KeywordsTab sitemap={sitemap} onSelectPage={selectPage} onBulkEdit={clientView ? null : (pageId) => setBulkEdit({ pageId })} />}
              {tab === 'urls' && <UrlsTab sitemap={sitemap} selectedPageId={selectedPageId} onSelectPage={selectPage} />}
              {tab === 'templates' && (
                <TemplatesTab
                  sitemap={sitemap}
                  highlightId={highlightTemplateId}
                  onSelectPage={selectPage}
                  actions={{ addTemplate: data.addTemplate, updateTemplate: data.updateTemplate, deleteTemplate: data.deleteTemplate }}
                  onManageFields={openFields}
                />
              )}
              {tab === 'copy' && (
                <CopyTab
                  sitemap={sitemap}
                  selectedPageId={selectedPageId}
                  onSelectPage={setSelectedPageId}
                  onJumpTemplate={jumpToTemplate}
                  actions={{ setCopy: data.setCopy, updatePage: data.updatePage }}
                  onExportBrief={exportCopyBrief}
                  onImportBrief={() => setShowCopyImport(true)}
                />
              )}
            </div>

            <AnimatePresence>
              {selectedPage && tab !== 'templates' && tab !== 'copy' && (
                <DetailPanel
                  key={selectedPage.id}
                  sitemap={sitemap}
                  version={version}
                  page={selectedPage}
                  onClose={() => setSelectedPageId(null)}
                  onJumpTemplate={jumpToTemplate}
                  onDeletePage={handleDeletePage}
                  onBulkEdit={(pageId) => setBulkEdit({ pageId })}
                  readOnly={clientView}
                  rolledUp={rollup === 'site' ? 'site' : (rollup === 'hubs' || collapsed.has(selectedPage.id)) ? 'hub' : null}
                  actions={{
                    updatePage: data.updatePage,
                    updatePageUrl: data.updatePageUrl,
                    addKeyword: data.addKeyword,
                    updateKeyword: data.updateKeyword,
                    setPrimaryKeyword: data.setPrimaryKeyword,
                    deleteKeyword: data.deleteKeyword,
                    addTemplate: data.addTemplate,
                  }}
                />
              )}
            </AnimatePresence>
          </div>

          <ImportModal open={!!showImport} initialFocus={showImport === 'site' ? 'site' : null} onClose={() => setShowImport(false)} sitemap={sitemap} onApply={data.applyOperations} />
          <NewVersionModal
            open={!!versionModal}
            onClose={() => setVersionModal(null)}
            sitemap={sitemap}
            existingVersion={versionModal?.existing || null}
            userName={user?.user_metadata?.name || user?.email || null}
            onConfirm={handleReviewConfirm}
          />
          <AddPageModal
            open={!!addPage}
            onClose={() => setAddPage(null)}
            sitemap={sitemap}
            defaults={addPage}
            onAdd={fields => { const p = data.addPage(fields); setSelectedPageId(p.id); setTab('sitemap') }}
          />
          <ConfirmDialog
            open={confirmRemake}
            onClose={() => setConfirmRemake(false)}
            onConfirm={remakeFoundations}
            title={foundations ? `Remake ${client.name}'s SEO Foundations?` : `Start ${client.name}'s sitemap again?`}
            message="This deletes the whole sitemap: every page, keyword, template, menu and review version, and any SEO plan objectives linked to its pages lose that link. You then choose again: just the current site, or SEO Foundations. Export a CSV first if you might want anything back."
            confirmLabel="Delete and start again"
          />
          <ConfirmDialog
            open={confirmFoundations !== null}
            onClose={() => setConfirmFoundations(null)}
            onConfirm={() => { data.setFoundations(confirmFoundations); setConfirmFoundations(null) }}
            title={confirmFoundations ? `Start SEO Foundations for ${client.name}?` : 'Turn off SEO Foundations?'}
            message={confirmFoundations
              ? 'For a web build. Adds Templates, URL Architecture and Copywriting, and gives every page without a template the usual one for its depth. The pages and keywords stay as they are.'
              : 'Hides Templates, URL Architecture and Copywriting and goes back to a plain sitemap of the current site. Nothing is deleted: turn it back on and it all comes back.'}
            confirmLabel={confirmFoundations ? 'Start SEO Foundations' : 'Turn it off'}
          />
          <TidyModal open={showTidy} onClose={() => setShowTidy(false)} sitemap={sitemap} groups={loose} onApply={(pageIds, targetId) => data.updatePages(pageIds, { group_parent_id: targetId })} />
          {showFields && (
            <DynamicFieldsModal
              open
              onClose={() => setShowFields(false)}
              sitemap={sitemap}
              onSave={config => data.updateSitemap({ dynamic_fields: config })}
            />
          )}
          <CopyImportModal
            open={showCopyImport}
            onClose={() => setShowCopyImport(false)}
            sitemap={sitemap}
            onApply={items => items.forEach(i => data.setCopy(i.pageId, i.sectionId, i.body))}
          />
          <MenusModal open={showMenus} onClose={() => setShowMenus(false)} menus={sitemap.menus || []} onChange={data.setMenus} />
          <BulkKeywordsModal open={!!bulkEdit} onClose={() => setBulkEdit(null)} sitemap={sitemap} pageId={bulkEdit?.pageId || null} pageIds={bulkEdit?.pageIds || null} onRemove={data.deleteKeywords} />
        </>
      )}

      {undo && (
        <UndoToast
          message={undo.message}
          onUndo={() => { data.restorePages(undo.pages); setUndo(null) }}
          onDismiss={() => setUndo(null)}
        />
      )}
    </div>
  )
}

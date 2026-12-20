import { useState, useEffect, useMemo } from 'react'
import { ArrowLeft, Loader2, Globe, FileSpreadsheet, Check, X, RotateCw, FolderTree } from 'lucide-react'
import { Modal } from '@/components'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FileDrop } from './FileDrop'
import { StatusChip } from './Chips'
import { readFileText } from '@/lib/sitemap/csv'
import { detectKind, parseKeywordClusters, parseSitemapSheet } from '@/lib/sitemap/importers'
import { parseWordPressCsv } from '@/lib/sitemap/wordpressExport'
import { parseSitemapXml, looksLikeSitemapXml } from '@/lib/sitemap/sitemapXml'
import { pathSections, urlsToSitemapRows, originFromInput } from '@/lib/sitemap/discovery'
import { buildLandingPlan, diffLanding, planOperations } from '@/lib/sitemap/landing'
import { looseFolders } from '@/lib/sitemap/tidy'
import { normaliseUrl } from '@/lib/sitemap/tree'
import { cn } from '@/lib/utils'
import { apiFetch } from '@/lib/apiFetch'

const FIELD_LABELS = { name: 'Name', status: 'Status', title_tag: 'Title tag', meta_description: 'Meta description', h1: 'H1', post_type: 'Post type', template_id: 'Template' }

const SLOTS = [
  { key: 'sitemap', label: 'Proposed sitemap', description: 'Page | Parent | Title | Meta Description. A WordPress import CSV or an XML sitemap file also work here. Extra columns (URL, Status, Template, H1) are picked up when present.', accept: '.csv,.tsv,.txt,.xml' },
  { key: 'keywords', label: 'Keyword clusters', description: 'Category | Keywords | Search Volume, one row per keyword. "Parent > Page" categories nest. Pages named here but missing from the sitemap are created as opportunities.' },
  { key: 'metadata', label: 'Metadata sheet', description: 'Page (or URL) | Title | Meta Description | H1. Only needed if metadata lives in a separate file.', optional: true },
]

const MODES = [
  { value: 'add', label: 'Add new pages and keywords only', hint: 'Existing pages are left exactly as they are.' },
  { value: 'fill', label: 'Add new, and fill in blank fields', hint: 'Recommended. Edits you have made are never overwritten.' },
  { value: 'replace', label: 'Add new, and replace changed fields', hint: 'The files win over what is currently in the tool.' },
]

/**
 * Landing. Three sources, any combination:
 *   - the live website's XML sitemap (fetched server-side) or an uploaded sitemap.xml
 *   - the SEO Foundations CSVs (sitemap sheet, keyword clusters, metadata)
 *   - a WordPress import CSV
 * Discovered URLs go through a "choose sections" step, then everything
 * merges into one landing plan and is diffed against the current tree.
 */
export function ImportModal({ open, onClose, sitemap, onApply, initialFocus }) {
  const [files, setFiles] = useState({})
  const [site, setSite] = useState('')
  const [fetching, setFetching] = useState(false)
  const [discovered, setDiscovered] = useState(null) // { source, urls: [paths], sitemaps, files: [{ url, ok, count, error }] }
  const [retrying, setRetrying] = useState(null)      // url of the sitemap file being retried
  const [skipped, setSkipped] = useState(new Set())    // failed files the user chose to leave out
  const [tidyPicks, setTidyPicks] = useState({})       // folder → url of the page to show it under ('' = leave)
  const [excluded, setExcluded] = useState(new Set())
  const [postSections, setPostSections] = useState(new Set())
  const [step, setStep] = useState('files')
  const [mode, setMode] = useState('fill')
  const [plan, setPlan] = useState(null)
  const [diff, setDiff] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setFiles({}); setSite(sitemap?.domain || ''); setDiscovered(null); setExcluded(new Set()); setPostSections(new Set()); setSkipped(new Set()); setTidyPicks({})
    setStep('files'); setMode('fill'); setPlan(null); setDiff(null); setError(null)
  }, [open, sitemap?.domain])

  function setDiscoveredUrls(source, urls, sitemaps = [], files = []) {
    const paths = urls.map(u => (typeof u === 'string' ? u : u.loc))
    const sections = pathSections(paths)
    setDiscovered({ source, urls: paths, sitemaps, files })
    setSkipped(new Set())
    setExcluded(new Set())
    setPostSections(new Set(sections.filter(s => s.suggestPost).map(s => s.key)))
  }

  async function fetchSite() {
    const origin = originFromInput(site)
    if (!origin) return setError('Enter the website address, e.g. example.com.au')
    setError(null)
    setFetching(true)
    try {
      const res = await apiFetch(`/api/sitemap/fetch?url=${encodeURIComponent(site.trim())}`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `Could not fetch the sitemap (${res.status})`)
      if (!data.urls?.length) throw new Error('The sitemap was found but contained no URLs')
      setDiscoveredUrls(data.origin, data.urls, data.sitemaps, data.files || [])
    } catch (err) {
      setError(err.message || 'Could not fetch the sitemap')
    } finally {
      setFetching(false)
    }
  }

  /** Try one sitemap file again and fold its pages in. */
  async function retryFile(url) {
    setRetrying(url)
    try {
      const res = await apiFetch(`/api/sitemap/fetch?only=1&url=${encodeURIComponent(url)}`)
      const data = await res.json().catch(() => ({}))
      const again = (data.files || []).find(f => f.url === url) || { url, ok: false, count: 0, error: data.error || `Failed again (${res.status})` }
      const paths = (data.urls || []).map(u => u.loc)
      setDiscovered(d => {
        const known = new Set(d.urls)
        const added = paths.filter(u => !known.has(u))
        const files = d.files.map(f => (f.url === url ? { ...again, count: added.length } : f))
        // Anything this file indexes that came back too
        for (const f of data.files || []) if (f.url !== url && !files.some(x => x.url === f.url)) files.push(f)
        return { ...d, urls: [...d.urls, ...added], sitemaps: res.ok ? [...d.sitemaps, url] : d.sitemaps, files }
      })
    } catch (err) {
      setDiscovered(d => ({ ...d, files: d.files.map(f => (f.url === url ? { ...f, error: err.message || 'Failed again' } : f)) }))
    } finally {
      setRetrying(null)
    }
  }

  async function handleFile(slot, file) {
    setFiles(f => ({ ...f, [slot]: { busy: true, name: file.name } }))
    try {
      const text = await readFileText(file)
      if (slot === 'sitemap' && (looksLikeSitemapXml(text) || /\.xml$/i.test(file.name))) {
        const { urls, sitemaps } = parseSitemapXml(text)
        if (!urls.length && sitemaps.length) throw new Error('This is a sitemap index. Upload one of the sitemaps it lists, or use "Fetch" with the website address.')
        if (!urls.length) throw new Error('No URLs found in this XML file')
        setDiscoveredUrls(file.name, urls)
        setFiles(f => { const n = { ...f }; delete n[slot]; return n })
        return
      }
      const kind = detectKind(text)
      let parsed
      let summary
      if (slot === 'sitemap') {
        if (kind === 'wordpress') { parsed = { wordpress: parseWordPressCsv(text) }; summary = `${parsed.wordpress.pages.length} pages, ${parsed.wordpress.templates.length} templates (WordPress format)` }
        else { const rows = parseSitemapSheet(text); parsed = { sitemapRows: rows }; summary = `${rows.length} pages` }
      } else if (slot === 'keywords') {
        const rows = parseKeywordClusters(text)
        parsed = { keywordRows: rows }
        summary = `${rows.length} keywords in ${new Set(rows.map(r => r.category)).size} clusters`
      } else {
        const rows = parseSitemapSheet(text)
        parsed = { metadataRows: rows }
        summary = `${rows.length} rows`
      }
      if (kind && kind !== 'wordpress' && kind !== slot && !(slot === 'metadata' && kind === 'sitemap') && !(slot === 'sitemap' && kind === 'metadata')) {
        summary += ` · looks like a ${kind.replace('_', ' ')} file`
      }
      setFiles(f => ({ ...f, [slot]: { name: file.name, summary, parsed } }))
    } catch (err) {
      setFiles(f => ({ ...f, [slot]: { name: file.name, error: err.message || 'Could not read this file' } }))
    }
  }

  const sections = useMemo(() => (discovered ? pathSections(discovered.urls) : []), [discovered])
  const discoveredRows = useMemo(() => (discovered ? urlsToSitemapRows(discovered.urls, { excludedSections: excluded, postSections }) : []), [discovered, excluded, postSections])
  const failedFiles = (discovered?.files || []).filter(f => !f.ok && !skipped.has(f.url))
  const ready = (Object.values(files).some(f => f?.parsed) || discoveredRows.length > 0) && failedFiles.length === 0
  const foundations = sitemap?.is_foundations !== false

  function preview() {
    setError(null)
    try {
      const merged = {}
      for (const f of Object.values(files)) if (f?.parsed) Object.assign(merged, f.parsed)
      // Discovered URLs are plain sitemap rows; any sheet rows are appended so they can enrich them
      if (discoveredRows.length) merged.sitemapRows = [...discoveredRows, ...(merged.sitemapRows || [])]
      // Templates are SEO Foundations: a plain sitemap of the current site lands without them
      const p = buildLandingPlan({ ...merged, templates: foundations ? sitemap.templates : [] })
      if (!foundations) for (const pg of p.pages) pg.templateId = null
      const d = diffLanding(sitemap.pages, p.pages)
      setPlan(p)
      setDiff(d)
      // Tidy: folders of pages with no page of their own, each with the page it likely belongs under
      const picks = {}
      for (const g of looseFoldersAfter(sitemap.pages, d.added)) picks[g.folder] = g.suggestion ? normaliseUrl(g.suggestion.url) : ''
      setTidyPicks(picks)
      setStep('preview')
    } catch (err) {
      setError(err.message || 'Could not build the import preview')
    }
  }

  // Local state lands at once; the writes finish behind the save indicator.
  function apply() {
    const ops = planOperations(diff, mode)
    // Tidy picks: new pages carry the URL of the page to show under; existing ones get an update
    const under = new Map()
    for (const g of tidy) if (tidyPicks[g.folder]) for (const pg of g.pages) under.set(normaliseUrl(pg.url), tidyPicks[g.folder])
    if (under.size) {
      ops.pageInserts = ops.pageInserts.map(pg => (under.has(normaliseUrl(pg.url)) ? { ...pg, group_parent_url: under.get(normaliseUrl(pg.url)) } : pg))
      const existingByUrl = new Map(sitemap.pages.map(pg => [normaliseUrl(pg.url), pg]))
      for (const [url, target] of under) {
        const ex = existingByUrl.get(url)
        if (!ex) continue
        const upd = ops.pageUpdates.find(u => u.pageId === ex.id)
        if (upd) upd.fields.group_parent_url = target
        else ops.pageUpdates.push({ pageId: ex.id, fields: { group_parent_url: target } })
      }
    }
    onClose()
    Promise.resolve(onApply(ops)).catch(err => console.error('Import apply error:', err))
  }

  function toggle(setter, key) {
    setter(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n })
  }

  const tidy = useMemo(() => (diff ? looseFoldersAfter(sitemap.pages, diff.added) : []), [diff, sitemap.pages])
  const tidyCount = tidy.reduce((n, g) => n + (tidyPicks[g.folder] ? g.pages.length : 0), 0)
  const changedCount = diff ? diff.matched.reduce((s, m) => s + m.changes.length, 0) : 0
  const newKwCount = diff ? diff.matched.reduce((s, m) => s + m.newKeywords.length, 0) : 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={step === 'files' ? 'Import sitemap' : 'Review import'}
      description={step === 'files'
        ? (foundations
          ? 'Start from the live website, the SEO Foundations files, or both. The tree lands filled in and everything stays editable.'
          : 'Pull the live website\'s sitemap, or upload a sitemap file. Everything stays editable.')
        : 'Nothing is overwritten unless you choose it below.'}
    >
      {step === 'files' ? (
        <div className="space-y-4">
          {/* Live website */}
          <div className="rounded-xl border border-gray-200 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-medium text-charcoal"><Globe size={15} className="text-coral" /> From the live website</div>
            <div className="flex gap-2">
              <Input
                value={site}
                onChange={e => setSite(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), fetchSite())}
                placeholder="example.com.au or a sitemap.xml URL"
                autoFocus={initialFocus === 'site'}
              />
              <Button type="button" variant="secondary" onClick={fetchSite} disabled={fetching || !site.trim()}>
                {fetching ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null} Fetch
              </Button>
            </div>
            {discovered && (
              <div className="rounded-lg bg-green-50/60 border border-green-200 p-3 text-xs space-y-2">
                {discovered.files?.length > 0 ? (
                  <SitemapFiles files={discovered.files} skipped={skipped} retrying={retrying} onRetry={retryFile} onSkip={url => toggle(setSkipped, url)} />
                ) : null}
                <div className="text-green-800"><b>{discovered.urls.length} URLs</b> found in {discovered.source}. Choose what to bring in:</div>
                <ul className="space-y-1 max-h-44 overflow-y-auto pr-1">
                  {sections.map(s => {
                    const kept = urlsToSitemapRows(discovered.urls.filter(u => {
                      const segs = u.replace(/^https?:\/\/[^/]+/, '').split('/').filter(Boolean)
                      return (segs.length <= 1 ? '' : segs[0]) === s.key
                    }), {}).length
                    if (kept === 0) return null
                    return (
                      <li key={s.key} className="flex items-center gap-2">
                        <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                          <input type="checkbox" checked={!excluded.has(s.key)} onChange={() => toggle(setExcluded, s.key)} className="accent-[#E8806A]" />
                          <span className="font-mono text-gray-700 truncate">{s.label}</span>
                          <span className="text-gray-400 shrink-0">{kept}{kept !== s.count ? ` of ${s.count}` : ''} page{s.count === 1 ? '' : 's'}</span>
                        </label>
                        {s.key !== '' && !excluded.has(s.key) && (
                          <label className={cn('flex items-center gap-1 text-[10px] cursor-pointer shrink-0', postSections.has(s.key) ? 'text-charcoal' : 'text-gray-400')}>
                            <input type="checkbox" checked={postSections.has(s.key)} onChange={() => toggle(setPostSections, s.key)} className="accent-[#E8806A]" /> posts
                          </label>
                        )}
                      </li>
                    )
                  })}
                </ul>
                <div className="text-gray-500">Assets, tag and category archives, pagination and date archives are skipped automatically. Names come from the URL slug and can be edited afterwards.</div>
              </div>
            )}
          </div>

          {/* Files */}
          <div className="rounded-xl border border-gray-200 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-medium text-charcoal"><FileSpreadsheet size={15} className="text-coral" /> From files</div>
            {SLOTS.filter(s => foundations || s.key !== 'metadata').map(s => (
              <FileDrop
                key={s.key}
                label={s.label}
                description={s.description}
                optional={s.optional}
                accept={s.accept}
                busy={files[s.key]?.busy}
                file={files[s.key]?.parsed ? files[s.key] : null}
                error={files[s.key]?.error}
                onFile={file => handleFile(s.key, file)}
                onClear={() => setFiles(f => { const n = { ...f }; delete n[s.key]; return n })}
              />
            ))}
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}
          {failedFiles.length > 0 && (
            <p className="text-xs text-amber-700">{failedFiles.length === 1 ? 'One sitemap file' : `${failedFiles.length} sitemap files`} didn't load. Retry or skip {failedFiles.length === 1 ? 'it' : 'them'} before you preview, so nothing goes missing without you knowing.</p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={preview} disabled={!ready}>Preview import</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat n={diff.added.length} label="pages to add" />
            <Stat n={diff.matched.length} label="existing pages touched" />
            <Stat n={newKwCount} label="keywords to add" />
          </div>

          {sitemap.pages.length > 0 && (
            <fieldset className="space-y-1.5">
              {MODES.map(m => (
                <label key={m.value} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 cursor-pointer ${mode === m.value ? 'border-coral bg-coral-50/40' : 'border-gray-200'}`}>
                  <input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="mt-0.5 accent-[#E8806A]" />
                  <span>
                    <span className="text-sm text-charcoal">{m.label}</span>
                    <span className="block text-xs text-gray-500">{m.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          {tidy.length > 0 && (
            <TidyCard groups={tidy} picks={tidyPicks} onPick={(folder, url) => setTidyPicks(p => ({ ...p, [folder]: url }))} pages={[...sitemap.pages, ...diff.added]} />
          )}

          <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100 text-sm">
            {diff.added.map(p => (
              <div key={p.url} className="flex items-center gap-2 px-3 py-1.5 min-w-0">
                <StatusChip status={p.status} />
                <span className="font-medium text-charcoal truncate">{p.name}</span>
                <span className="font-mono text-[11px] text-gray-400 truncate">{p.url}</span>
                <span className="ml-auto text-xs text-gray-400 shrink-0">{p.keywords.length} kw</span>
              </div>
            ))}
            {diff.matched.map(m => (
              <div key={m.existing.id} className="px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-charcoal">{m.existing.name}</span>
                  <span className="font-mono text-[11px] text-gray-400 truncate">{m.existing.url}</span>
                  {m.newKeywords.length > 0 && <span className="ml-auto text-xs text-green-600">+{m.newKeywords.length} kw</span>}
                </div>
                {m.changes.map(c => (
                  <div key={c.field} className="text-xs text-gray-500 mt-0.5 pl-2 break-words">
                    <span className="text-gray-400">{FIELD_LABELS[c.field] || c.field}:</span>{' '}
                    <span className={c.blank ? 'text-gray-300 italic' : 'line-through text-gray-400'}>{c.blank ? 'blank' : String(c.from)}</span>
                    {' → '}<span className="text-charcoal">{String(c.to)}</span>
                    {!c.blank && mode !== 'replace' && <span className="text-gray-300"> (kept)</span>}
                  </div>
                ))}
              </div>
            ))}
            {diff.added.length === 0 && diff.matched.length === 0 && (
              <div className="px-3 py-6 text-center text-gray-400 text-sm">Nothing new in these files. The tree already matches.</div>
            )}
          </div>

          {plan.warnings.length > 0 && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 space-y-0.5">
              {plan.warnings.slice(0, 8).map((w, i) => <div key={i}>{w}</div>)}
              {plan.warnings.length > 8 && <div>… and {plan.warnings.length - 8} more</div>}
            </div>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={() => setStep('files')} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-charcoal"><ArrowLeft size={14} /> Back</button>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={onClose}>Cancel</Button>
              <Button onClick={apply} disabled={diff.added.length === 0 && changedCount === 0 && newKwCount === 0 && tidyCount === 0}>
                Import
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

function Stat({ n, label }) {
  return (
    <div className="rounded-lg bg-gray-50 py-2">
      <div className="text-xl font-semibold text-charcoal tabular-nums">{n}</div>
      <div className="text-[11px] text-gray-500">{label}</div>
    </div>
  )
}

/** Loose folders across the current pages plus the ones about to land (new ones get a temporary id). */
function looseFoldersAfter(existing, added) {
  const pages = [...existing, ...added.map(p => ({ ...p, id: `new:${normaliseUrl(p.url)}`, sort_order: 1e6 + (p.sort_order || 0) }))]
  return looseFolders(pages)
}

function fileName(url) {
  try { return new URL(url).pathname.replace(/^\//, '') || url } catch { return url }
}

/** One line per sitemap file: loaded with its page count, or failed with why, Retry and Skip. */
function SitemapFiles({ files, skipped, retrying, onRetry, onSkip }) {
  return (
    <ul className="space-y-1 rounded-md bg-white/70 border border-green-100 px-2.5 py-2">
      {files.map(f => (
        <li key={f.url} className="flex items-center gap-2 min-w-0">
          {f.ok
            ? <Check size={12} className="text-green-600 shrink-0" />
            : <X size={12} className={cn('shrink-0', skipped.has(f.url) ? 'text-gray-300' : 'text-red-500')} />}
          <span className={cn('font-mono truncate', f.ok ? 'text-gray-700' : skipped.has(f.url) ? 'text-gray-400 line-through' : 'text-red-700')} title={f.url}>{fileName(f.url)}</span>
          {f.ok ? (
            <span className="text-gray-400 shrink-0">{f.index ? 'index' : `${f.count} page${f.count === 1 ? '' : 's'}`}</span>
          ) : (
            <>
              <span className="text-gray-500 shrink-0">{skipped.has(f.url) ? 'skipped' : f.error}</span>
              <span className="ml-auto flex items-center gap-2 shrink-0">
                {!skipped.has(f.url) && (
                  <button type="button" onClick={() => onRetry(f.url)} disabled={!!retrying} className="inline-flex items-center gap-1 text-coral hover:text-coral-dark disabled:opacity-50">
                    {retrying === f.url ? <Loader2 size={11} className="animate-spin" /> : <RotateCw size={11} />} Retry
                  </button>
                )}
                <button type="button" onClick={() => onSkip(f.url)} className="text-gray-400 hover:text-charcoal">{skipped.has(f.url) ? 'Undo' : 'Skip'}</button>
              </span>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * The tidy step: folders of pages with no page of their own (all the
 * /team/<name>/ profiles when the team page lives at /about/team/), each with
 * the page they'll be shown under. URLs don't change.
 */
function TidyCard({ groups, picks, onPick, pages }) {
  const targets = [...pages]
    .filter(p => normaliseUrl(p.url) !== '/')
    .sort((a, b) => normaliseUrl(a.url).localeCompare(normaliseUrl(b.url)))
  return (
    <div className="rounded-lg border border-gray-200 p-3 text-xs space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium text-charcoal"><FolderTree size={14} className="text-coral" /> Tidy up</div>
      <p className="text-gray-500">These pages have no parent page, so they'd sit loose on the home page. Show them under the page they belong to. Their URLs don't change.</p>
      <ul className="space-y-1.5">
        {groups.map(g => (
          <li key={g.folder} className="flex flex-wrap items-center gap-2">
            <span className="text-charcoal"><b>{g.pages.length}</b> page{g.pages.length === 1 ? '' : 's'} in <span className="font-mono">{g.folder}</span></span>
            <span className="text-gray-400">under</span>
            <select
              value={picks[g.folder] || ''}
              onChange={e => onPick(g.folder, e.target.value)}
              className="h-7 max-w-[16rem] rounded-md border border-gray-200 bg-white px-1.5 text-xs text-charcoal"
            >
              <option value="">Leave them loose</option>
              {targets.filter(t => !g.pages.some(p => normaliseUrl(p.url) === normaliseUrl(t.url))).map(t => (
                <option key={normaliseUrl(t.url)} value={normaliseUrl(t.url)}>{t.name} ({normaliseUrl(t.url)})</option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </div>
  )
}

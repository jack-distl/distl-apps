import { useState } from 'react'
import { BookOpen } from 'lucide-react'
import { DetailSheet } from '../../components'
import { useAccess } from '../../hooks/useAccess'
import { useProcesses } from '../../hooks/useProcesses'
import { useClientView } from '../../hooks/useClientView'
import { processKeyForService } from '../../lib/processLibrary'
import { ProcessView } from './ProcessView'

/**
 * "Process" on a plan: opens that service's retainer and process page over
 * the plan, with the client's name filled into the emails. Hidden in Client
 * view and for anyone without the Retainers and processes switch.
 */
export function ProcessButton({ service, client, className }) {
  const { can } = useAccess()
  const { clientView } = useClientView()
  const { pages, savePage, resetPage } = useProcesses()
  const [open, setOpen] = useState(false)
  const page = pages.find(p => p.key === processKeyForService(service))
  if (!page || clientView || !can('processes')) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-detail-origin
        className={className || 'inline-flex items-center gap-1.5 rounded-full border border-ink/30 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:border-ink'}
        title={`How the ${page.title} retainer works, and its client emails`}
      >
        <BookOpen size={13} /> Process
      </button>
      {open && (
        <DetailSheet onClose={() => setOpen(false)} backLabel="Back to the plan" title={`${page.title} · retainer and process`} label={page.title}>
          <ProcessView page={page} client={client} onSavePage={savePage} onResetPage={resetPage} compact />
        </DetailSheet>
      )}
    </>
  )
}

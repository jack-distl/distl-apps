import { useEffect, useMemo, useState } from 'react'
import { useOkrData } from './useOkrData'
import { fetchClientSitemap } from './useSitemapData'
import { fetchClientPlans } from './useServicePlans'
import { buildClientResults } from '../lib/results'

/**
 * Everything Results reads for one client, built into the per-service
 * shape lib/results.js describes: the Sitemap (its reviews), the SEO plan's
 * periods and every plan. `clientView` keeps to what the client has been
 * shown. Loaded once per client; the Blueprint's item sheets and the
 * Results tab share it.
 */
export function useClientResults(clientId, { clientView = false } = {}) {
  const { periods, loading: okrLoading } = useOkrData(clientId)
  const [sitemap, setSitemap] = useState(undefined) // undefined = loading, null = none
  const [plans, setPlans] = useState(undefined)

  useEffect(() => {
    let live = true
    setSitemap(undefined)
    setPlans(undefined)
    if (!clientId) return undefined
    fetchClientSitemap(clientId).then(sm => { if (live) setSitemap(sm) })
    fetchClientPlans(clientId).then(p => { if (live) setPlans(p || {}) })
    return () => { live = false }
  }, [clientId])

  const loading = !clientId || okrLoading || sitemap === undefined || plans === undefined
  const results = useMemo(
    () => (loading ? null : buildClientResults({ sitemap, okrPeriods: periods || [], plansByService: plans || {} }, { clientView })),
    [loading, sitemap, periods, plans, clientView]
  )
  return { loading, results, sitemap: sitemap ?? null, periods: periods || [], plans: plans || {} }
}

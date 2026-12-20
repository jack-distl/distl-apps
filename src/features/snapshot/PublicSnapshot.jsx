import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import SnapshotView from './SnapshotView'

// A client snapshot link (/s/:token): the page a client opens with no
// login. Reads the saved page through api/snapshot.js.

export default function PublicSnapshot() {
  const { token } = useParams()
  const [state, setState] = useState({ loading: true, data: null })

  useEffect(() => {
    let live = true
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.appendChild(robots)
    fetch(`/api/snapshot?token=${encodeURIComponent(token || '')}`)
      .then(r => (r.ok ? r.json() : null))
      .then(j => { if (live) setState({ loading: false, data: j?.data || null }) })
      .catch(() => { if (live) setState({ loading: false, data: null }) })
    return () => { live = false; robots.remove() }
  }, [token])

  useEffect(() => {
    if (state.data?.name) document.title = `${state.data.name} · Distl`
  }, [state.data])

  if (state.loading) return <div className="min-h-screen bg-white" />
  if (!state.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-6 text-center font-sans text-[#1B1B1B]">
        <div>
          <p className="text-[26px] font-semibold tracking-tight">distl<span className="text-[#FF7D7F]">.</span></p>
          <h1 className="mt-6 text-3xl font-extralight tracking-tight">This link has expired</h1>
          <p className="mt-2 text-[#464646]">Ask your Distl account manager for a fresh one.</p>
        </div>
      </div>
    )
  }
  return <SnapshotView data={state.data} />
}

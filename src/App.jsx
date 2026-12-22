import { useState } from 'react'
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Header, Sidebar, LoginPage, LoadingSpinner, AuthCallback, SetPassword, OAuthConsent } from './components'
import { useAuth } from './hooks/useAuth'
import { useSidebarCollapsed } from './hooks/useSidebarCollapsed'
import { supabase } from './lib/supabase'
import { cn } from './lib/utils'
import { TemplateProvider } from './contexts/TemplateContext'
import Clients from './features/hub/Clients'
import ClientOverview from './features/hub/ClientOverview'
import OkrPlanner from './features/okr/OkrPlanner'
import TemplateEditor from './features/okr/TemplateEditor'
import SitemapHome from './features/sitemap/SitemapHome'
import SitemapTool from './features/sitemap/SitemapTool'
import TeamAccess from './features/admin/TeamAccess'
import ClientPage from './features/hub/ClientPage'
import ServicePlanner from './features/planner/ServicePlanner'
import LibraryManager from './features/blueprint/LibraryManager'
import PlatformSettings from './features/settings/PlatformSettings'
import ProcessesPage from './features/processes/ProcessesPage'
import CustomerJourney from './features/journey/CustomerJourney'
import ClientSnapshot from './features/snapshot/ClientSnapshot'
import PublicSnapshot from './features/snapshot/PublicSnapshot'
import HubApp from './features/clienthub/HubApp'
import HubSetup from './features/clienthub/HubSetup'
import { PLANNER_ROUTE_APPS } from './lib/apps'
import { TAB_FEATURES } from './lib/clientTools'
import { AccessProvider, useAccess } from './hooks/useAccess'
import AssistantDock from './components/assistant/AssistantDock'

const pageTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.2 },
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { collapsed: sidebarCollapsed, toggle: toggleSidebarCollapsed } = useSidebarCollapsed()
  const { user, loading, signOut } = useAuth()
  const location = useLocation()

  // Dev mode: no Supabase configured, allow bypass with mock user
  const [devUser, setDevUser] = useState(null)

  const activeUser = user || devUser

  // A client snapshot link: the client's own page, no login, no app around it
  if (location.pathname.startsWith('/s/')) {
    return <Routes location={location}><Route path="/s/:token" element={<PublicSnapshot />} /></Routes>
  }

  // The client hub: a client's own login (its own Supabase project), no app around it
  if (location.pathname === '/hub' || location.pathname.startsWith('/hub/')) {
    return <HubApp />
  }

  // Auth callback route must be accessible before auth resolves
  if (location.pathname === '/auth/callback') {
    return <AuthCallback />
  }

  // Show loading spinner while auth state resolves
  if (supabase && loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  // Set-password page requires an active session but sits outside the main layout
  if (location.pathname === '/auth/set-password' && activeUser) {
    return <SetPassword />
  }

  // Connecting Claude (or another app) through Supabase's OAuth server: once
  // signed in, ask to allow it, outside the main layout
  if (location.pathname === '/oauth/consent' && user) {
    return <OAuthConsent user={user} />
  }

  // Show login page when not authenticated
  if (!activeUser) {
    return (
      <LoginPage
        onDevBypass={() => setDevUser({ email: 'dev@localhost', user_metadata: { name: 'Dev User' } })}
      />
    )
  }

  const displayName = activeUser.user_metadata?.name || activeUser.email || 'Team Member'

  async function handleSignOut() {
    if (supabase) {
      await signOut()
    }
    setDevUser(null)
  }

  return (
    <AccessProvider user={activeUser}>
    <TemplateProvider>
      <div className="min-h-screen bg-cream">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={toggleSidebarCollapsed}
        />
        <div className={cn('transition-[padding] duration-200', sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-60')}>
          <Header
            onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
            user={{ name: displayName, email: activeUser.email }}
            onSignOut={handleSignOut}
          />
          <main className="p-6 lg:p-8">
            <AnimatePresence mode="wait">
              <motion.div key={location.pathname} {...pageTransition}>
                <Routes location={location}>
                  <Route path="/" element={<Navigate to="/clients" replace />} />
                  <Route path="/clients" element={<Clients />} />
                  <Route path="/clients/:clientRef" element={<ClientOverview />} />
                  <Route path="/clients/:clientRef/blueprint" element={<Gate feature="blueprint"><ClientPage /></Gate>} />
                  <Route path="/clients/:clientRef/journey" element={<Gate feature="customer_journey"><CustomerJourney /></Gate>} />
                  <Route path="/clients/:clientRef/snapshot" element={<Gate feature="snapshot"><ClientSnapshot /></Gate>} />
                  <Route path="/clients/:clientRef/support" element={<Gate feature="client_hub"><HubSetup /></Gate>} />
                  <Route path="/clients/:clientRef/hub" element={<Gate feature="client_hub"><HubSetup /></Gate>} />
                  <Route path="/clients/:clientRef/results" element={<Gate feature="results"><ClientPage results /></Gate>} />
                  {/* The SEO plan is reached from a client: the Clients list, then its tab */}
                  <Route path="/okr" element={<Navigate to="/clients" replace />} />
                  <Route path="/okr/templates" element={<Gate feature="objective_templates"><TemplateEditor /></Gate>} />
                  <Route path="/okr/:clientRef" element={<Gate feature="seo_plan"><OkrPlanner /></Gate>} />
                  <Route path="/sitemap" element={<Gate feature="sitemap"><SitemapHome /></Gate>} />
                  <Route path="/sitemap/:clientRef" element={<Gate feature="sitemap"><SitemapTool /></Gate>} />
                  <Route path="/blueprint" element={<Navigate to="/clients" replace />} />
                  <Route path="/blueprint/library" element={<Gate feature="blueprint_library"><LibraryManager /></Gate>} />
                  <Route path="/blueprint/:clientRef" element={<ToBlueprint />} />
                  <Route path="/processes" element={<Gate feature="processes"><ProcessesPage /></Gate>} />
                  <Route path="/processes/:key" element={<Gate feature="processes"><ProcessesPage /></Gate>} />
                  <Route path="/settings" element={<Gate feature="settings"><PlatformSettings /></Gate>} />
                  {PLANNER_ROUTE_APPS.map(app => (
                    <Route key={app.id} path={app.href}>
                      <Route index element={<Navigate to="/clients" replace />} />
                      <Route path=":clientRef" element={<PlanGate app={app}><ServicePlanner appId={app.id} /></PlanGate>} />
                      {app.services.length > 1 && (
                        <Route path=":clientRef/:service" element={<PlanGate app={app}><ServicePlanner appId={app.id} /></PlanGate>} />
                      )}
                    </Route>
                  ))}
                  <Route path="/admin/access" element={<Gate admin><TeamAccess /></Gate>} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
        <AssistantDock />
      </div>
    </TemplateProvider>
    </AccessProvider>
  )
}

// A route switched off for this person (Team access) shows a short note
// instead of the tool. Admin-only routes check the role.
function Gate({ feature, admin = false, children }) {
  const { can, isAdmin, loading } = useAccess()
  if (loading) return <div className="py-16 flex justify-center"><LoadingSpinner size="lg" /></div>
  const allowed = admin ? isAdmin : can(feature)
  if (allowed) return children
  return (
    <div className="max-w-md mx-auto py-20 text-center">
      <h1 className="text-xl font-semibold text-charcoal mb-2">This isn’t switched on for you yet</h1>
      <p className="text-sm text-gray-500">Ask Jack to turn it on in Team access if you need it.</p>
    </div>
  )
}

/** A plan's route follows its service's switch (the first service when the URL names none). */
function PlanGate({ app, children }) {
  const { service } = useParams()
  const id = app.services.includes(service) ? service : app.services[0]
  return <Gate feature={TAB_FEATURES[id]}>{children}</Gate>
}

/** Old Blueprint links (/blueprint/:client) land on the client's Blueprint tab. */
function ToBlueprint() {
  const { clientRef } = useParams()
  return <Navigate to={`/clients/${clientRef}/blueprint`} replace />
}

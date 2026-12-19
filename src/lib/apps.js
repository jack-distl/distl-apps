// Every app in the platform, so routes, the client tabs and the testing gate
// draw from one list.
//
// The platform is organised by client: each client's page has a tab per
// tool (lib/clientTools.js). Who sees each one is Team access
// (lib/features.js, hooks/useAccess.jsx), not `status` here.

import { Map, Target, Compass, Megaphone, Share2, Mail } from 'lucide-react'
import { PLANNER_APPS } from './servicePlanner.js'
import { clientPath } from './clientRoutes.js'

const ICONS = { 'paid-media': Megaphone, social: Share2, email: Mail }

export const OKR_APP = { id: 'okr', name: 'SEO plan', href: '/okr', icon: Target, status: 'live', services: [], clientHref: c => clientPath('okr', c) }
export const SITEMAP_APP = { id: 'sitemap', name: 'Sitemap', href: '/sitemap', icon: Map, status: 'live', services: [], clientHref: c => clientPath('sitemap', c) }

// The client's Blueprint, /clients/:client/blueprint.
export const BLUEPRINT_APP = {
  id: 'blueprint',
  name: 'Blueprint',
  href: '/blueprint',
  icon: Compass,
  status: 'live',
  services: [],
  clientHref: client => clientPath('clients', client, 'blueprint'),
}

/** The Service Planner apps, each rendering ServicePlanner for its services. */
export const PLANNER_ROUTE_APPS = PLANNER_APPS.map(app => ({
  id: app.id,
  name: app.name,
  href: app.href,
  icon: ICONS[app.id] || Target,
  status: 'live',
  services: app.services,
}))

export const ALL_APPS = [OKR_APP, SITEMAP_APP, BLUEPRINT_APP, ...PLANNER_ROUTE_APPS]

/** Apps still being tested; empty while every app is live. */
export const BETA_APPS = ALL_APPS.filter(a => a.status === 'beta')

export const getApp = id => ALL_APPS.find(a => a.id === id) || null

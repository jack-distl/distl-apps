// Who is signed in and the Settings lists, for the modules shared with the
// WordPress build (lib/optionLists.js, lib/blueprint.js), which read them
// through getPlatform() as plain values rather than React state.
//
// The lists come from Supabase's platform_settings table and are loaded in
// main.jsx before the app is imported, because each module lays them over
// its defaults when it is first imported (resolveList). The signed-in user
// is set by AccessProvider once their team_members row has loaded.
//
// Nothing here touches Supabase or React, so the Node tests import it.

const state = { user: null, lists: {}, listsFromServer: false, backend: false }

/** { user, lists } once someone is signed in, else null (local dev on mock data, or before login). */
export function getPlatform() {
  return state.user ? state : null
}

export const isPlatform = () => !!state.user

/** { id, email, name, canManageClients } for the signed-in person; null signs out. */
export function setPlatformUser(user) {
  state.user = user || null
}

export function setPlatformLists(lists, fromServer = false) {
  state.lists = lists && typeof lists === 'object' ? lists : {}
  if (fromServer) state.listsFromServer = true
}

export const platformLists = () => state.lists
export const listsFromServer = () => state.listsFromServer

/** Set in main.jsx when Supabase is configured: Settings save there and need an admin. */
export function setPlatformBackend(on) { state.backend = !!on }
export const hasBackend = () => state.backend

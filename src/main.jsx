import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { setPlatformBackend } from './lib/platform'
import { loadPlatformSettings } from './lib/platformSettings'
import './styles/globals.css'

// The Settings lists are laid over each module's defaults when that module
// is first imported, so they load before the app does (lib/platformSettings.js).
setPlatformBackend(!!supabase)

loadPlatformSettings().finally(async () => {
  const { default: App } = await import('./App')
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>
  )
})

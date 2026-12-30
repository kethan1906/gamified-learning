import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './styles/index.css'
import App from './App'
import Crash from './components/Crash'
import './hooks/useInstall'
import { startContent } from './lib/content'
import { queryClient } from './lib/queryClient'
import { startTheme } from './lib/theme'

startTheme()

const toastStyle = {
  background: 'var(--raised)', color: 'var(--ink)', border: '1px solid var(--hair)', borderRadius: 12, boxShadow: 'var(--shadow-2)',
  fontFamily: '"Hanken Grotesk Variable", system-ui, sans-serif', fontSize: 15, fontWeight: 500,
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* the site works without it */ }) })

// After a new version is released, a page that is still open asks for files of the old one. Loading it again gets the new ones.
addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('jeeverse-reloaded') ?? 0)
  if (Date.now() - last < 30_000) return
  event.preventDefault(); sessionStorage.setItem('jeeverse-reloaded', String(Date.now())); location.reload()
})

const root = createRoot(document.getElementById('root')!)
let version = 0
/** A new key makes every page read the changed names again. */
const draw = () => root.render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter><Crash><App key={version} /></Crash></BrowserRouter>
      <Toaster position="top-center" offset={74} mobileOffset={70} toastOptions={{ style: toastStyle }} />
    </QueryClientProvider>
  </StrictMode>,
)
void startContent(() => { version += 1; draw() }).then(draw)

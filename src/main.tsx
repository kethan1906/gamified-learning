import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './styles/index.css'
import App from './App'
import './hooks/useInstall'
import { queryClient } from './lib/queryClient'

const toastStyle = {
  background: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--hair)', borderRadius: 8,
  fontFamily: '"Hanken Grotesk Variable", system-ui, sans-serif', fontSize: 15, fontWeight: 500,
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* the site works without it */ }) })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter><App /></BrowserRouter>
      </MotionConfig>
      <Toaster position="bottom-right" toastOptions={{ style: toastStyle }} />
    </QueryClientProvider>
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import '@fontsource/bowlby-one/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import './styles/index.css'
import App from './App'
import { queryClient } from './lib/queryClient'

const toastStyle = {
  background: 'var(--panel)', color: 'var(--ink)', border: '2px solid var(--ink)', borderRadius: 8, boxShadow: '3px 3px 0 var(--shadow-colour)',
  fontFamily: '"Atkinson Hyperlegible", system-ui, sans-serif', fontSize: 15, fontWeight: 700,
}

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

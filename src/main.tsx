import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import '@fontsource-variable/unbounded/index.css'
import '@fontsource-variable/lexend/index.css'
import './styles/index.css'
import App from './App'
import { queryClient } from './lib/queryClient'

const toastStyle = {
  background: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--hair)', borderRadius: 8,
  fontFamily: '"Lexend Variable", system-ui, sans-serif', fontSize: 15, fontWeight: 500,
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

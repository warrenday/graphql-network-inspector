import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { App } from '@/containers/App'
import '@/index.css'

// Lets the panel run in an ordinary tab. Removed from production builds.
if (import.meta.env.DEV && !globalThis.chrome?.devtools) {
  await import('../../../test/devTab')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)

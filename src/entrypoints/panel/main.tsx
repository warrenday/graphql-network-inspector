import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { followDevtoolsTheme } from '@/browser/theme'
import '@/index.css'

// Lets the panel run in an ordinary tab. Removed from production builds.
if (import.meta.env.DEV && !globalThis.chrome?.devtools) {
  await import('../../../test/devTab')
}

followDevtoolsTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)

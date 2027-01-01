import { ErrorBoundary } from '@/components/ErrorBoundary'
import { AppProviders } from './AppProviders'
import { Main } from './Main'

export const App = () => (
  <div className="h-screen">
    <ErrorBoundary>
      <AppProviders>
        <Main />
      </AppProviders>
    </ErrorBoundary>
  </div>
)

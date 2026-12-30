import { ErrorBoundary } from '@/components/ErrorBoundary'
import { isDarkTheme } from '@/browser/theme'
import { Main } from '../Main'
import { AppProviders } from './AppProviders'

export const App = () => {
  const isDark = isDarkTheme()

  return (
    <div
      className={isDark ? 'dark' : ''}
      data-color-scheme={isDark ? 'dark' : 'light'}
    >
      <div className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white">
        <ErrorBoundary>
          <AppProviders>
            <Main />
          </AppProviders>
        </ErrorBoundary>
      </div>
    </div>
  )
}

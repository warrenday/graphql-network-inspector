import { ErrorBoundary } from '@/components/ErrorBoundary'
import { useDarkTheme } from '@/hooks/useTheme'
import { Main } from '../Main'
import { AppProviders } from './AppProviders'

export const App = () => {
  const isDarkTheme = useDarkTheme()

  return (
    <div
      className={isDarkTheme ? 'dark' : ''}
      data-color-scheme={isDarkTheme ? 'dark' : 'light'}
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

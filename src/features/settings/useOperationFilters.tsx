import { createContext, useContext, type PropsWithChildren } from 'react'
import type { OperationType } from '@/graphql/parseRequest'
import { useStoredSetting, type SettingChanges } from './useStoredSetting'

export type IOperationFilters = Record<OperationType, boolean>

interface IOperationFiltersContext {
  operationFilters: IOperationFilters
  setOperationFilters: (changes: SettingChanges<IOperationFilters>) => void
}

const OperationFiltersContext = createContext<IOperationFiltersContext | null>(
  null
)

const DEFAULT_FILTERS: IOperationFilters = {
  query: true,
  mutation: true,
  // Off, because seeing them shows a debugging banner in the browser
  subscription: false,
  persisted: true,
}

export const OperationFiltersProvider = ({ children }: PropsWithChildren) => {
  const [operationFilters, setOperationFilters] = useStoredSetting(
    'operationFilters',
    DEFAULT_FILTERS
  )

  return (
    <OperationFiltersContext.Provider
      value={{ operationFilters, setOperationFilters }}
    >
      {children}
    </OperationFiltersContext.Provider>
  )
}

export const useOperationFilters = () => {
  const context = useContext(OperationFiltersContext)
  if (!context) {
    throw new Error(
      'useOperationFilters must be used within a OperationFiltersProvider'
    )
  }
  return context
}

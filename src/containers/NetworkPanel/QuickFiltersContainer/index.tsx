import { cn } from '@/helpers/cn'
import { Button } from '@/components/Button'
import type { OperationType } from '@/graphql/parseRequest'
import { Bar } from '../../../components/Bar'
import theme from '../../../theme'
import { useOperationFilters } from '../../../hooks/useOperationFilters'

interface IPillProps {
  className: string
}

const Pill = (props: IPillProps) => {
  const { className } = props
  return <div className={cn('h-3 w-3 rounded-full', className)} />
}

const FILTERS: { type: OperationType; label: string }[] = [
  { type: 'query', label: 'Queries' },
  { type: 'mutation', label: 'Mutations' },
  { type: 'persisted', label: 'Persisted' },
  { type: 'subscription', label: 'Subscriptions' },
]

export const QuickFiltersContainer = () => {
  const { operationFilters, setOperationFilters } = useOperationFilters()

  return (
    <Bar className="border-t pb-3">
      <div className="flex gap-2">
        {FILTERS.map(({ type, label }) => {
          const isActive = operationFilters[type]
          const color = isActive ? theme.operationColors[type].bg : 'bg-gray-400'

          return (
            <Button
              key={type}
              variant={isActive ? 'primary' : 'ghost'}
              onClick={() =>
                setOperationFilters((filters) => ({ [type]: !filters[type] }))
              }
              icon={<Pill className={color} />}
              className="whitespace-nowrap"
            >
              {label}
            </Button>
          )
        })}
      </div>
    </Bar>
  )
}

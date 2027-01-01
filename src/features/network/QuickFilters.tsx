import { Bar } from '@/components/Bar'
import { Button, LinkButton } from '@/components/Button'
import { StatusDot } from '@/components/StatusDot'
import { useOperationFilters } from '@/features/settings/useOperationFilters'
import type { OperationType } from '@/graphql/parseRequest'
import { operationColors } from './operationColors'

const FILTERS: { type: OperationType; label: string }[] = [
  { type: 'query', label: 'Queries' },
  { type: 'mutation', label: 'Mutations' },
  { type: 'persisted', label: 'Persisted' },
  { type: 'subscription', label: 'Subscriptions' },
]

interface IQuickFiltersProps {
  /** Whether this browser can show live subscriptions */
  hasConnections: boolean
}

export const QuickFilters = ({ hasConnections }: IQuickFiltersProps) => {
  const { operationFilters, setOperationFilters } = useOperationFilters()

  return (
    <div className="@container">
      <Bar className="flex-wrap gap-2 py-1.5 border-t">
        {FILTERS.filter(
          ({ type }) => hasConnections || type !== 'subscription'
        ).map(({ type, label }) => {
          const isActive = operationFilters[type]

          return (
            <Button
              key={type}
              variant="ghost"
              isPressed={isActive}
              icon={
                <StatusDot
                  className={isActive ? operationColors[type].bg : 'bg-pending'}
                />
              }
              onClick={() =>
                setOperationFilters((filters) => ({ [type]: !filters[type] }))
              }
            >
              {label}
            </Button>
          )
        })}
        <div className="ml-auto hidden @min-[460px]:flex items-center gap-2 text-fg-muted">
          <LinkButton
            variant="ghost"
            icon="star"
            href="https://github.com/warrenday/graphql-network-inspector"
            aria-label="Star us on GitHub"
            title="Star us on GitHub"
          >
            <span className="hidden @min-[620px]:inline">
              Star us on GitHub
            </span>
          </LinkButton>
          <span>v{__APP_VERSION__}</span>
        </div>
      </Bar>
    </div>
  )
}

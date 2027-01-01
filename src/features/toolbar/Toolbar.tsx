import { Bar } from '@/components/Bar'
import { Button, LinkButton } from '@/components/Button'
import { Checkbox } from '@/components/Checkbox'
import { IconButton } from '@/components/IconButton'
import { OverflowPopover } from '@/components/OverflowPopover'
import { Textfield } from '@/components/Textfield'
import { useSearch } from '@/features/search/useSearch'
import { useOperationFilters } from '@/features/settings/useOperationFilters'
import type { IUserSettings } from '@/features/settings/useUserSettings'

interface IToolbarProps {
  userSettings: IUserSettings
  onChange: (changes: Partial<IUserSettings>) => void
  /** Whether the filter is not a valid regular expression */
  isFilterInvalid: boolean
  onClear: () => void
  /** Whether this browser can show live subscriptions */
  hasConnections: boolean
}

export const Toolbar = (props: IToolbarProps) => {
  const { userSettings, onChange, isFilterInvalid, onClear } = props
  const { hasConnections } = props
  const { setIsSearchOpen } = useSearch()
  const { operationFilters } = useOperationFilters()

  return (
    <>
      <Bar testId="toolbar" className="gap-4 border-b">
        <IconButton
          icon="clear"
          label="Clear"
          onClick={onClear}
          testId="clear-network-table"
          className="-mr-2"
        />
        <Textfield
          className="w-60"
          value={userSettings.filter}
          onChange={(event) => onChange({ filter: event.target.value })}
          label="Filter by operation name"
          placeholder={userSettings.isRegexActive ? '/ab+c/' : 'Filter'}
          isInvalid={isFilterInvalid}
          testId="filter-input"
        />
        <OverflowPopover
          items={[
            <Checkbox
              key="invert"
              label="Invert"
              checked={userSettings.isInvertFilterActive}
              onChange={(isInvertFilterActive) =>
                onChange({ isInvertFilterActive })
              }
              testId="inverted-checkbox"
            />,
            <Checkbox
              key="regex"
              label="Regex"
              checked={userSettings.isRegexActive}
              onChange={(isRegexActive) => onChange({ isRegexActive })}
              testId="regex-checkbox"
            />,
            <Checkbox
              key="preserveLog"
              label="Preserve Log"
              checked={userSettings.isPreserveLogsActive}
              onChange={(isPreserveLogsActive) =>
                onChange({ isPreserveLogsActive })
              }
              testId="preserve-log-checkbox"
            />,
            <Button
              key="search"
              variant="ghost"
              icon="search"
              onClick={() => setIsSearchOpen(true)}
              testId="search-button"
              className="-ml-2.5"
            >
              Search
            </Button>,
          ]}
          menuItems={[
            <LinkButton
              key="docs"
              variant="ghost"
              icon="docs"
              href="https://www.overstacked.io/docs/graphql-network-inspector"
              className="-ml-2.5"
            >
              View Docs
            </LinkButton>,
            <LinkButton
              key="learn"
              variant="ghost"
              icon="learn"
              href="https://www.overstacked.io/courses/graphql"
              className="-ml-2.5"
            >
              Learn GraphQL
            </LinkButton>,
          ]}
        />
      </Bar>
      {hasConnections && operationFilters.subscription && (
        <Bar testId="toolbar-websocket" className="gap-4 border-b">
          <span className="font-bold">WebSocket</span>
          <Textfield
            className="w-40"
            value={userSettings.websocketUrlFilter}
            onChange={(event) =>
              onChange({ websocketUrlFilter: event.target.value })
            }
            label="Filter WebSockets by URL"
            placeholder="URL Filter"
            testId="websocket-url-filter-input"
          />
          <OverflowPopover
            items={[
              <Checkbox
                key="full"
                label="Show Full Message"
                checked={userSettings.shouldShowFullWebsocketMessage}
                onChange={(shouldShowFullWebsocketMessage) =>
                  onChange({ shouldShowFullWebsocketMessage })
                }
                testId="show-full-websocket-message-checkbox"
              />,
              <Checkbox
                key="newest"
                label="Newest First"
                checked={userSettings.isNewestFirstActive}
                onChange={(isNewestFirstActive) =>
                  onChange({ isNewestFirstActive })
                }
                testId="newest-first-checkbox"
              />,
            ]}
          />
        </Bar>
      )}
    </>
  )
}

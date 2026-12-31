import prettyBytes from 'pretty-bytes'
import prettyMs from 'pretty-ms'
import { useMemo, type ReactNode } from 'react'
import { Badge } from '@/components/Badge'
import { ErrorCount } from '@/components/ErrorCount'
import { Icon } from '@/components/Icon'
import { StatusDot } from '@/components/StatusDot'
import { Table, type ITableColumn } from '@/components/Table'
import { operationColors } from '@/features/network/operationColors'
import type { OperationType } from '@/graphql/parseRequest'
import { cn } from '@/lib/cn'

const OPERATIONS: Record<OperationType, { letter: string; name: string }> = {
  query: { letter: 'Q', name: 'Query' },
  mutation: { letter: 'M', name: 'Mutation' },
  subscription: { letter: 'S', name: 'Subscription' },
  persisted: { letter: 'P', name: 'Persisted query' },
}

/** For values that are not known, or not known yet */
const UNKNOWN = '–'

export interface INetworkTableDataRow {
  id: string
  type: OperationType
  name: string
  total: number
  /** -1 while pending, and 0 when the request failed */
  status: number
  size?: number
  time?: number
  url: string
  errors: string[]
  /** Whether each operation of a batch has a row. Undefined when not a batch */
  isExpanded?: boolean
  /** One operation of the batch above it */
  isPartOfBatch?: boolean
  /** In percent of the time that all the rows cover */
  timeline?: { start: number; length: number }
}

interface INetworkTableProps {
  data: INetworkTableDataRow[]
  emptyState: ReactNode
  onRowSelect: (rowId: string | null) => void
  onRowExpand?: (rowId: string, isExpanded: boolean) => void
  selectedRowId?: string | null
}

interface IOperationProps {
  row: INetworkTableDataRow
  onExpand: INetworkTableProps['onRowExpand']
}

const Operation = ({ row, onExpand }: IOperationProps) => {
  const { id, type, name, total, errors, isExpanded, isPartOfBatch } = row
  const { letter, name: typeName } = OPERATIONS[type]

  return (
    <div
      className={cn('flex items-center gap-2', isPartOfBatch && 'pl-10')}
      data-testid="column-operation"
    >
      <Badge
        title={typeName}
        className={
          errors.length > 0 ? 'text-danger-fg' : operationColors[type].text
        }
      >
        {letter}
      </Badge>
      <span className="font-bold truncate" title={name}>
        {name}
      </span>
      {total > 1 && (
        <button
          type="button"
          // The arrow keys do the same for the selected row
          tabIndex={-1}
          aria-expanded={isExpanded}
          title={`${isExpanded ? 'Hide' : 'Show'} all ${total} operations`}
          className="flex items-center shrink-0 -my-1 py-1 font-bold"
          onClick={(event) => {
            event.stopPropagation()
            onExpand?.(id, !isExpanded)
          }}
          data-testid="expand-batch"
        >
          +{total - 1}
          <Icon
            name="collapsed"
            className={cn('size-5', isExpanded && 'rotate-90')}
          />
        </button>
      )}
      <ErrorCount errors={errors} />
    </div>
  )
}

const getStatusColor = (status: number) => {
  if (status === -1) return 'bg-pending'
  if (status >= 100 && status < 300) return 'bg-ok'
  if (status >= 300 && status < 400) return 'bg-warn'
  return 'bg-danger-fg'
}

const getStatusText = (status: number) => {
  if (status === -1) return '(pending)'
  if (status === 0) return '(failed)'
  return status
}

const Status = ({ status }: { status: number }) => (
  <div className="flex items-center gap-2" data-testid="column-status">
    <StatusDot
      className={cn(
        getStatusColor(status),
        // Stands out from the blue of the selected row
        'group-aria-selected:ring-1 group-aria-selected:ring-on-accent'
      )}
    />
    {getStatusText(status)}
  </div>
)

const Timeline = ({ type, status, timeline }: INetworkTableDataRow) => {
  if (!timeline) return null
  const { start, length } = timeline
  return (
    <div className="relative h-4" data-testid="column-timeline">
      <div
        className={cn(
          'absolute h-full min-w-1 rounded-control',
          status === -1 ? 'bg-pending' : operationColors[type].bg,
          'group-aria-selected:bg-on-accent'
        )}
        // Leaves room for the narrowest bar at the very end
        style={{ left: `min(${start}%, 100% - 2.5px)`, width: `${length}%` }}
      />
    </div>
  )
}

// Columns appear one by one as the table gets wider. The name always shows
const createColumns = (
  onExpand: INetworkTableProps['onRowExpand']
): ITableColumn<INetworkTableDataRow>[] => [
  {
    id: 'operation',
    header: 'Operation',
    cell: (row) => <Operation row={row} onExpand={onExpand} />,
  },
  {
    id: 'status',
    header: 'Status',
    className: 'w-38 hidden @min-[290px]:table-cell',
    cell: (row) => !row.isPartOfBatch && <Status status={row.status} />,
  },
  {
    id: 'size',
    header: 'Size',
    className: 'w-32 hidden @min-[460px]:table-cell',
    cell: ({ size, isPartOfBatch }) =>
      !isPartOfBatch && (
        <span data-testid="column-size">
          {size === undefined ? UNKNOWN : prettyBytes(size)}
        </span>
      ),
  },
  {
    id: 'time',
    header: 'Time',
    className: 'w-32 hidden @min-[460px]:table-cell',
    cell: ({ time, isPartOfBatch }) =>
      !isPartOfBatch && (
        <span data-testid="column-time">
          {time === undefined ? UNKNOWN : prettyMs(time)}
        </span>
      ),
  },
  {
    id: 'url',
    header: 'URL',
    className: 'w-2/5 hidden @min-[640px]:table-cell @min-[860px]:w-1/3',
    cell: ({ url, isPartOfBatch }) =>
      !isPartOfBatch && (
        <span data-testid="column-url" title={url}>
          {url}
        </span>
      ),
  },
  {
    id: 'timeline',
    header: 'Timeline',
    className: 'w-1/5 hidden @min-[860px]:table-cell',
    cell: Timeline,
  },
]

export const NetworkTable = (props: INetworkTableProps) => {
  const { onRowExpand } = props
  const columns = useMemo(() => createColumns(onRowExpand), [onRowExpand])

  return (
    <div className="h-full bg-surface" data-testid="network-table">
      <Table
        {...props}
        label="Requests"
        columns={columns}
        isScrollBottomMaintained
      />
    </div>
  )
}

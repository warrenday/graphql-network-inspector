import prettyBytes from 'pretty-bytes'
import prettyMs from 'pretty-ms'
import type { ReactNode } from 'react'
import { Badge } from '@/components/Badge'
import { ErrorCount } from '@/components/ErrorCount'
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
}

interface INetworkTableProps {
  data: INetworkTableDataRow[]
  emptyState: ReactNode
  onRowSelect: (rowId: string | null) => void
  selectedRowId?: string | null
}

const Operation = (props: INetworkTableDataRow) => {
  const { type, name, total, errors } = props
  const { letter, name: typeName } = OPERATIONS[type]

  return (
    <div className="flex items-center gap-2" data-testid="column-operation">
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
        <span className="font-bold shrink-0" title={`${total} operations`}>
          +{total - 1}
        </span>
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
  if (status === 0) return '(cancelled)'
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

// Columns appear one by one as the table gets wider. The name always shows
const COLUMNS: ITableColumn<INetworkTableDataRow>[] = [
  { id: 'operation', header: 'Operation', cell: Operation },
  {
    id: 'status',
    header: 'Status',
    className: 'w-38 hidden @min-[290px]:table-cell',
    cell: Status,
  },
  {
    id: 'size',
    header: 'Size',
    className: 'w-32 hidden @min-[460px]:table-cell',
    cell: ({ size }) => (
      <span data-testid="column-size">
        {size === undefined ? UNKNOWN : prettyBytes(size)}
      </span>
    ),
  },
  {
    id: 'time',
    header: 'Time',
    className: 'w-32 hidden @min-[460px]:table-cell',
    cell: ({ time }) => (
      <span data-testid="column-time">
        {time === undefined ? UNKNOWN : prettyMs(time)}
      </span>
    ),
  },
  {
    id: 'url',
    header: 'URL',
    className: 'w-2/5 hidden @min-[640px]:table-cell',
    cell: ({ url }) => (
      <span data-testid="column-url" title={url}>
        {url}
      </span>
    ),
  },
]

export const NetworkTable = (props: INetworkTableProps) => (
  <div className="h-full bg-surface" data-testid="network-table">
    <Table
      {...props}
      label="Requests"
      columns={COLUMNS}
      isScrollBottomMaintained
    />
  </div>
)

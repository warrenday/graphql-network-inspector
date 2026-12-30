import { cn } from '@/helpers/cn'
import { ReactNode } from "react"
import { useMaintainScrollBottom } from "../../hooks/useMaintainScrollBottom"

type RowId = string | number

interface IBaseRowData {
  id: RowId
}

export interface ITableColumn<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
}

export interface ITableProps<T extends IBaseRowData> {
  columns: ITableColumn<T>[]
  data: T[]
  error?: string
  onRowClick?: (rowId: RowId, data: T) => void
  selectedRowId?: RowId | null
  isScollBottomMaintained?: boolean
}

const getRowColor = (isSelected: boolean) => {
  if (isSelected) {
    return "text-white bg-blue-500 dark:bg-blue-600"
  }
  return "even:bg-gray-200 dark:even:bg-gray-900 odd:bg-gray-100 dark:odd:bg-gray-800 hover:bg-blue-300 dark:hover:bg-blue-900"
}

const TableHead = <T,>({ columns }: { columns: ITableColumn<T>[] }) => (
  <thead>
    <tr className="text-left sticky top-0 z-10">
      {columns.map(({ id, header }) => (
        <th
          key={id}
          className="bg-gray-100 dark:bg-gray-800 p-2 border-r border-b border-gray-300 dark:border-gray-600 last:border-r-0"
        >
          {header}
        </th>
      ))}
    </tr>
  </thead>
)

interface INoResultsProps {
  message?: string
  data: readonly any[]
}

const NoResults = (props: INoResultsProps) => {
  const { message = "No requests have been detected", data } = props

  if (data.length === 0) {
    return (
      <div className="w-full flex flex-1 items-center justify-center">
        <div className="p-6 text-center">{message}</div>
      </div>
    )
  }

  return null
}

export const Table = <T extends IBaseRowData>(props: ITableProps<T>) => {
  const {
    columns,
    data,
    error,
    onRowClick,
    selectedRowId,
    isScollBottomMaintained,
  } = props
  const ref = useMaintainScrollBottom({
    totalEntries: data.length,
    isActive: isScollBottomMaintained,
  })

  return (
    <div
      className="relative h-full flex flex-col overflow-y-auto"
      ref={ref}
      data-testid="table-scroll"
    >
      <table
        className="w-full whitespace-nowrap border-separate"
        style={{ borderSpacing: 0 }}
      >
        <TableHead columns={columns} />
        <tbody>
          {data.map((row) => {
            const isSelected = row.id === selectedRowId

            return (
              <tr
                key={row.id}
                className={cn('cursor-pointer', getRowColor(isSelected))}
                aria-selected={isSelected}
                style={{ scrollMargin: "31px" }}
                onClick={() => onRowClick?.(row.id, row)}
              >
                {columns.map(({ id, cell }) => (
                  <td
                    key={id}
                    className="p-2 border-r border-gray-300 dark:border-gray-600 last:border-r-0"
                  >
                    {cell(row)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      <NoResults message={error} data={data} />
    </div>
  )
}

import { useVirtualizer } from '@tanstack/react-virtual'
import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react'
import { useMaintainScrollBottom } from '@/hooks/useMaintainScrollBottom'
import { cn } from '@/lib/cn'
import { useRowKeys } from './useRowKeys'

/** In pixels. Must match h-12, the height of the rows and the header */
const ROW_HEIGHT = 30

export interface ITableColumn<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** For the header and every cell, such as a width or when to show it */
  className?: string
}

interface ITableRow {
  id: string
  /** Undefined for a row with nothing inside it */
  isExpanded?: boolean
  /** Inside the expanded row above it */
  isNested?: boolean
}

interface ITableProps<T extends ITableRow> {
  /** What the table lists, for screen readers */
  label: string
  columns: ITableColumn<T>[]
  data: T[]
  /** Shown in place of the rows when there are none */
  emptyState: ReactNode
  selectedRowId?: string | null
  onRowSelect: (rowId: string | null) => void
  onRowExpand?: (rowId: string, isExpanded: boolean) => void
  isScrollBottomMaintained?: boolean
}

/** Stands in for the rows out of view */
const Spacer = ({ height }: { height: number }) =>
  height > 0 && (
    <tr aria-hidden style={{ height }}>
      <td className="p-0" />
    </tr>
  )

const getRowColor = (isSelected: boolean, index: number) => {
  if (isSelected) return 'bg-accent text-on-accent'
  return cn(
    index % 2 ? 'bg-surface' : 'bg-surface-raised',
    'hover:bg-surface-hover'
  )
}

/**
 * A list of rows to choose from. Only the rows in view are drawn, so thousands
 * are no problem.
 */
export const Table = <T extends ITableRow>(props: ITableProps<T>) => {
  const { label, columns, data, emptyState, selectedRowId } = props
  const { onRowSelect, onRowExpand } = props
  const tableId = useId()
  const tableRef = useRef<HTMLTableElement>(null)
  const scrollRef = useMaintainScrollBottom({
    // Opening a row is no reason to move the list
    totalEntries: data.filter(({ isNested }) => !isNested).length,
    isActive: props.isScrollBottomMaintained,
  })
  const selectedIndex = data.findIndex(({ id }) => id === selectedRowId)
  const getRowElementId = (id: string) => `${tableId}-${id}`

  const virtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => data[index].id,
    overscan: 10,
    // The header scrolls along at the top
    scrollMargin: ROW_HEIGHT,
    scrollPaddingStart: ROW_HEIGHT,
  })
  const rows = virtualizer.getVirtualItems()
  const heightBefore = (rows[0]?.start ?? ROW_HEIGHT) - ROW_HEIGHT
  const heightAfter =
    virtualizer.getTotalSize() -
    ((rows[rows.length - 1]?.end ?? ROW_HEIGHT) - ROW_HEIGHT)

  // However it was selected, such as from a search result
  useEffect(() => {
    if (selectedIndex !== -1) virtualizer.scrollToIndex(selectedIndex)
  }, [virtualizer, selectedIndex])

  useRowKeys({
    tableRef,
    rowCount: data.length,
    selectedIndex,
    onSelect: useCallback(
      (index: number) => onRowSelect(data[index].id),
      [onRowSelect, data]
    ),
    onUnselect: useCallback(() => onRowSelect(null), [onRowSelect]),
    onExpand: useCallback(
      (index: number, isExpanded: boolean) => {
        const row = data[index]
        if (row.isExpanded !== undefined) onRowExpand?.(row.id, isExpanded)
      },
      [onRowExpand, data]
    ),
  })

  return (
    <div
      className="@container h-full flex flex-col overflow-y-auto overflow-x-hidden"
      ref={scrollRef}
      data-testid="table-scroll"
    >
      <table
        ref={tableRef}
        role="grid"
        aria-label={label}
        aria-rowcount={data.length + 1}
        aria-activedescendant={
          selectedIndex === -1 ? undefined : getRowElementId(selectedRowId!)
        }
        tabIndex={0}
        className="w-full table-fixed border-separate border-spacing-0"
      >
        <thead>
          <tr className="h-12 sticky top-0 z-10 text-left">
            {columns.map(({ id, header, className }) => (
              <th
                key={id}
                className={cn(
                  'px-2 bg-surface-raised border-line border-b not-first:border-l truncate',
                  className
                )}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Spacer height={heightBefore} />
          {rows.map(({ index }) => {
            const row = data[index]
            const isSelected = index === selectedIndex

            return (
              <tr
                key={row.id}
                id={getRowElementId(row.id)}
                aria-rowindex={index + 2}
                aria-selected={isSelected}
                aria-expanded={row.isExpanded}
                className={cn(
                  'group h-12 cursor-pointer',
                  getRowColor(isSelected, index)
                )}
                onClick={() => onRowSelect(row.id)}
              >
                {columns.map(({ id, cell, className }) => (
                  <td
                    key={id}
                    className={cn(
                      'px-2 border-line not-first:border-l truncate',
                      className
                    )}
                  >
                    {cell(row)}
                  </td>
                ))}
              </tr>
            )
          })}
          <Spacer height={heightAfter} />
        </tbody>
      </table>
      {data.length === 0 && <div className="flex-1">{emptyState}</div>}
    </div>
  )
}

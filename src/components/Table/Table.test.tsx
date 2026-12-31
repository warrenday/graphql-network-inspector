import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { Table } from './index'

interface IFilm {
  id: string
  title: string
}

const films: IFilm[] = [
  { id: '1', title: 'Batman Begins' },
  { id: '2', title: 'Get Out' },
  { id: '3', title: 'George of the Jungle' },
]

const renderTable = (props?: Partial<ComponentProps<typeof Table<IFilm>>>) => {
  const onRowSelect = vi.fn()
  render(
    <>
      <Table
        label="Films"
        columns={[{ id: 'title', header: 'Title', cell: (film) => film.title }]}
        data={films}
        emptyState="No films"
        onRowSelect={onRowSelect}
        {...props}
      />
      <input />
    </>
  )
  return { onRowSelect, grid: screen.getByRole('grid') }
}

describe('Table', () => {
  it('selects a row when it is clicked', () => {
    const { onRowSelect } = renderTable()

    fireEvent.click(screen.getByText('Get Out'))

    expect(onRowSelect).toHaveBeenCalledExactlyOnceWith('2')
  })

  it('says when there is nothing to show', () => {
    renderTable({ data: [] })

    expect(screen.getByText('No films')).toBeInTheDocument()
  })

  it.each([
    ['ArrowDown', '2', '3'],
    ['ArrowUp', '2', '1'],
    ['Home', '2', '1'],
    ['End', '2', '3'],
    ['Escape', '2', null],
    ['ArrowDown', '3', undefined],
    ['ArrowUp', '1', undefined],
    ['ArrowDown', null, '1'],
    ['ArrowUp', null, undefined],
    ['Escape', null, undefined],
  ])('answers %s with row %s selected', (key, selectedRowId, expected) => {
    const { onRowSelect, grid } = renderTable({ selectedRowId })

    fireEvent.keyDown(grid, { key })

    expect(onRowSelect.mock.calls).toEqual(
      expected === undefined ? [] : [[expected]]
    )
  })

  it('answers keys when nothing has focus, but not when something else has', () => {
    const { onRowSelect } = renderTable()

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowDown' })
    fireEvent.keyDown(document.body, { key: 'ArrowDown', metaKey: true })
    expect(onRowSelect).not.toHaveBeenCalled()

    fireEvent.keyDown(document.body, { key: 'ArrowDown' })
    expect(onRowSelect).toHaveBeenCalledWith('1')
  })

  it('names the selected row for screen readers', () => {
    const { grid } = renderTable({ selectedRowId: '2' })

    const row = screen.getByRole('row', { selected: true })
    expect(row).toHaveTextContent('Get Out')
    expect(grid).toHaveAttribute('aria-activedescendant', row.id)
  })

  it('follows new rows at the bottom, but not rows inside another', () => {
    const renderRows = (data: (IFilm & { isNested?: boolean })[]) => (
      <Table
        label="Films"
        columns={[]}
        data={data}
        emptyState={null}
        onRowSelect={() => {}}
        isScrollBottomMaintained
      />
    )
    const { rerender } = render(renderRows(films))
    const list = screen.getByTestId('table-scroll')
    Object.defineProperty(list, 'scrollHeight', { value: 500 })

    const [first, ...rest] = films
    const nested = { id: '1/0', title: 'Part one', isNested: true }
    rerender(renderRows([first, nested, ...rest]))
    expect(list.scrollTop).toBe(0)

    rerender(renderRows([first, nested, ...rest, { id: '4', title: 'Jaws' }]))
    expect(list.scrollTop).toBe(500)
  })

  it('keeps following when rows arrive before its own scroll is reported', () => {
    const renderRows = (count: number) => (
      <Table
        label="Films"
        columns={[]}
        data={Array.from({ length: count }, (_, id) => ({
          id: String(id),
          title: '',
        }))}
        emptyState={null}
        onRowSelect={() => {}}
        isScrollBottomMaintained
      />
    )
    const { rerender } = render(renderRows(1))
    const list = screen.getByTestId('table-scroll')
    const setHeight = (value: number) =>
      Object.defineProperty(list, 'scrollHeight', { value, configurable: true })

    setHeight(5_000)
    rerender(renderRows(2))
    setHeight(10_000)
    fireEvent.scroll(list)
    rerender(renderRows(3))
    expect(list.scrollTop).toBe(10_000)

    // The user scrolls up
    list.scrollTop = 200
    fireEvent.scroll(list)
    setHeight(15_000)
    rerender(renderRows(4))
    expect(list.scrollTop).toBe(200)
  })

  it('goes to the newest row when devtools shows a hidden panel', () => {
    let reportSize = () => {}
    vi.stubGlobal(
      'ResizeObserver',
      class extends ResizeObserver {
        constructor(callback: ResizeObserverCallback) {
          super(callback)
          const report = reportSize
          reportSize = () => {
            report()
            callback([], this)
          }
        }
      }
    )
    const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get')
    height.mockReturnValue(0)
    renderTable({ isScrollBottomMaintained: true })
    const list = screen.getByTestId('table-scroll')
    Object.defineProperty(list, 'scrollHeight', { value: 5_000 })

    height.mockReturnValue(1000)
    act(() => reportSize())
    expect(list.scrollTop).toBe(5_000)

    // Not when it only changes size
    list.scrollTop = 200
    height.mockReturnValue(500)
    act(() => reportSize())
    expect(list.scrollTop).toBe(200)

    height.mockRestore()
    vi.unstubAllGlobals()
  })

  it('only draws the rows that fit', () => {
    const data = Array.from({ length: 1000 }, (_, index) => ({
      id: String(index),
      title: `Film ${index}`,
    }))
    const { grid } = renderTable({ data })

    expect(screen.getByText('Film 0')).toBeInTheDocument()
    expect(screen.getAllByRole('row').length).toBeLessThan(100)
    expect(grid).toHaveAttribute('aria-rowcount', '1001')
  })
})

import { render, screen } from '@testing-library/react'
import { NetworkTable, type INetworkTableDataRow } from './index'

const renderRow = (row: Partial<INetworkTableDataRow>) =>
  render(
    <NetworkTable
      data={[
        {
          id: '1',
          type: 'query',
          name: 'GetUser',
          total: 1,
          status: 200,
          url: 'https://api.example.com/graphql',
          errors: [],
          ...row,
        },
      ]}
      emptyState={null}
      onRowSelect={() => {}}
    />
  )

describe('NetworkTable', () => {
  it.each([
    [-1, 'bg-pending', '(pending)'],
    [0, 'bg-danger-fg', '(cancelled)'],
    [101, 'bg-ok', '101'],
    [204, 'bg-ok', '204'],
    [304, 'bg-warn', '304'],
    [404, 'bg-danger-fg', '404'],
    [502, 'bg-danger-fg', '502'],
  ])('shows status %i as %s', (status, color, text) => {
    renderRow({ status })

    const cell = screen.getByTestId('column-status')
    expect(cell).toHaveTextContent(text)
    expect(cell.firstElementChild).toHaveClass(color)
  })

  it('shows a dash for a size and time that are not known', () => {
    renderRow({})

    expect(screen.getByTestId('column-size')).toHaveTextContent('–')
    expect(screen.getByTestId('column-time')).toHaveTextContent('–')
  })

  it('counts the other operations of a batch', () => {
    renderRow({ total: 3 })

    expect(screen.getByTestId('column-operation')).toHaveTextContent(
      'QGetUser+2'
    )
  })
})

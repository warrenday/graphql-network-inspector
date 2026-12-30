import { fireEvent, screen } from '@testing-library/react'
import { render } from '@test/render'
import { NetworkTable, type INetworkTableDataRow } from './index'

const data = ['1', '2', '3'].map((id): INetworkTableDataRow => ({
  id,
  type: 'query',
  name: `Query${id}`,
  total: 1,
  status: 200,
  size: 100,
  time: 1000,
  url: 'https://api.example.com/graphql',
  responseBody: '{}',
}))

describe('NetworkTable', () => {
  it.each([
    ['next', 'ArrowDown', '2', '3'],
    ['previous', 'ArrowUp', '2', '1'],
    ['same, at the bottom', 'ArrowDown', '3', undefined],
    ['same, at the top', 'ArrowUp', '1', undefined],
  ])('selects the %s row with %s', (_, code, selectedRowId, expected) => {
    const onRowSelect = vi.fn()
    render(
      <NetworkTable
        data={data}
        onRowClick={() => {}}
        onRowSelect={onRowSelect}
        selectedRowId={selectedRowId}
      />
    )

    fireEvent.keyDown(screen.getByTestId('network-table'), { code })

    expect(onRowSelect.mock.calls).toEqual(expected ? [[expected]] : [])
  })
})

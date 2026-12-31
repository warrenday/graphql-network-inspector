import copy from 'copy-to-clipboard'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { render } from '@test/render'
import { HeaderView } from './index'

vi.mock('copy-to-clipboard', () => ({
  default: vi.fn().mockResolvedValue(true),
}))

const JWT = `a.${btoa('{"name":"Ann"}')}.c`

const renderHeaders = () => {
  render(
    <HeaderView
      requestHeaders={[
        { name: 'accept', value: '*/*' },
        { name: 'authorization', value: `Bearer ${JWT}` },
      ]}
      responseHeaders={[]}
    />
  )
}

describe('HeaderView', () => {
  it('copies the value of a header', async () => {
    renderHeaders()

    fireEvent.click(screen.getByLabelText('Copy the value of accept'))

    await waitFor(() => expect(copy).toHaveBeenCalledWith('*/*'))
    await screen.findByText('Copied!')
  })

  it('decodes a token, and only offers it for tokens', async () => {
    renderHeaders()

    fireEvent.click(screen.getByText('Decode'))

    const row = within(screen.getByText('authorization:').closest('li')!)
    expect(row.getByText(/"name": "Ann"/)).toBeInTheDocument()
    fireEvent.click(row.getByTestId('copy-button'))
    await waitFor(() =>
      expect(copy).toHaveBeenCalledWith('{\n  "name": "Ann"\n}')
    )
    await row.findByText('Copied!')
  })

  it('opens and closes a section', () => {
    renderHeaders()

    fireEvent.click(screen.getByText('Request Headers'))

    expect(screen.queryByText('accept:')).not.toBeInTheDocument()
  })
})

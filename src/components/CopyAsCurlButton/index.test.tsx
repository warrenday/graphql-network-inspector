import copy from 'copy-to-clipboard'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { toBrowserEvents } from '@test/browserEvents'
import { aCompleteRequest } from '@test/requests'
import { getScenario } from '@test/scenarios'
import { CopyAsCurlButton } from './'

vi.mock('copy-to-clipboard', () => ({ default: vi.fn(async () => true) }))

const click = () =>
  act(async () => {
    fireEvent.click(screen.getByTestId('copy-button'))
  })

describe('CopyAsCurlButton', () => {
  beforeEach(() => {
    vi.mocked(copy).mockClear()
  })

  it('copies the request as a cURL command', async () => {
    const [, networkRequest] = toBrowserEvents(getScenario('Anonymous')).at(-1)!
    render(
      <CopyAsCurlButton
        networkRequest={aCompleteRequest({
          native: {
            networkRequest: networkRequest as chrome.devtools.network.Request,
          },
        })}
      />
    )
    expect(screen.getByTestId('copy-button')).toHaveTextContent('Copy as cURL')

    await click()

    expect(vi.mocked(copy).mock.calls[0][0]).toMatch(
      /^curl 'https:\/\/api\.example\.com\/graphql'[^]*viewer/
    )
    expect(screen.getByTestId('copy-button')).toHaveTextContent('Copied!')
  })

  it('does nothing without a request', async () => {
    render(<CopyAsCurlButton />)

    await click()

    expect(copy).not.toHaveBeenCalled()
  })
})

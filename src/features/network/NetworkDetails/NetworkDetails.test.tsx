import { fireEvent, screen, waitFor } from '@testing-library/react'
import { getInstalledFake } from '@test/fakeChrome'
import { render } from '@test/render'
import { aCompleteRequest } from '@test/requests'
import {
  getScenario,
  type IScenarioResponse,
  type ScenarioName,
} from '@test/scenarios'
import { NetworkDetails } from './index'

const renderDetails = (overrides?: Parameters<typeof aCompleteRequest>[0]) => {
  const data = aCompleteRequest(overrides)
  render(<NetworkDetails data={data} onClose={() => {}} />)
  return data
}

const getTabs = () =>
  screen.getAllByTestId(/^tab-button-/).map((tab) => tab.textContent)

const getBody = (name: ScenarioName) =>
  (getScenario(name).response as IScenarioResponse).body

describe('NetworkDetails', () => {
  it('starts on the request, highlighted', async () => {
    renderDetails()

    expect(screen.getByTestId('tab-button-request')).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await waitFor(() =>
      expect(document.querySelector('.hljs-keyword')).toHaveTextContent('query')
    )
  })

  it('shows every operation of a batch', () => {
    renderDetails({
      request: { body: [{ query: '{ first }' }, { query: '{ second }' }] },
    })

    expect(screen.getByText('Request (1/2)')).toBeInTheDocument()
    expect(screen.getByText('Request (2/2)')).toBeInTheDocument()
    expect(screen.getByText(/second/)).toBeInTheDocument()
  })

  it('decodes variables that were sent in the extensions', () => {
    renderDetails({
      request: {
        body: [
          {
            query: 'query GetUser { user { id } }',
            extensions: { variables: btoa('{"userId":"ann"}') },
          },
        ],
      },
    })

    expect(screen.getByText('Variables')).toBeInTheDocument()
    expect(screen.getByText(/"userId": "ann"/)).toBeInTheDocument()
  })

  it('has a tracing tab only when there is tracing', () => {
    renderDetails()
    expect(getTabs()).toEqual([
      'Headers',
      'Request',
      'Response',
      'Response (Raw)',
    ])

    renderDetails({ response: { body: getBody('TracedQuery') } })
    expect(getTabs()).toContain('Tracing')
  })

  it('opens a request that is still waiting for its response', () => {
    renderDetails({ response: null })

    for (const tab of ['headers', 'response', 'response-raw']) {
      fireEvent.click(screen.getByTestId(`tab-button-${tab}`))
      expect(screen.getByTestId(`tab-button-${tab}`)).toHaveAttribute(
        'aria-selected',
        'true'
      )
    }
  })

  it('shares a request with the page it opens, and with no other', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const data = renderDetails({
      response: { body: '{"data":{"ok":true}}', bodySize: 20 },
    })

    fireEvent.click(screen.getByText(/export \/ share/i))

    const url = new URL(open.mock.calls[0][0] as string)
    expect(url.pathname).toBe('/draft')
    const sessionId = url.searchParams.get('sessionId')
    const ask = (id: string | null) =>
      getInstalledFake()?.sendMessage({ message: 'ready', sessionId: id })
    expect(ask('another')).toBeUndefined()
    expect(JSON.parse(ask(sessionId).payload)).toEqual({
      url: data.url,
      status: 200,
      method: 'POST',
      time: 100,
      responseSize: 20,
      request: { headers: [], body: data.request.body },
      response: { headers: [], body: { data: { ok: true } } },
    })
  })

  it('waits for the response before it can be shared', () => {
    renderDetails({ response: null })

    expect(screen.getByText(/export \/ share/i)).toBeDisabled()
  })

  it('does not offer to share a persisted query', () => {
    renderDetails({
      request: {
        primaryOperation: { operationName: 'Saved', operation: 'persisted' },
      },
    })

    expect(screen.queryByText(/export \/ share/i)).not.toBeInTheDocument()
  })
})

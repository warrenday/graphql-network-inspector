import { fireEvent, render, screen } from '@testing-library/react'
import { createResponse } from '@/capture/createResponse'
import { getResponseData } from '@/graphql/getResponseData'
import { toHeaders } from '@/lib/headers'
import {
  getScenario,
  type IScenarioResponse,
  type ScenarioName,
} from '@test/scenarios'
import { ResponseView } from './ResponseView'

const renderResponse = (body: string, headers: Record<string, string> = {}) => {
  const response = createResponse(
    { headers: toHeaders(headers), headersSize: 0, bodySize: 0 },
    body
  )
  const onShowRaw = vi.fn()
  render(
    <ResponseView
      response={response}
      data={getResponseData(response)}
      onShowRaw={onShowRaw}
    />
  )
  return { onShowRaw }
}

const renderScenario = (name: ScenarioName) => {
  const { headers, body } = getScenario(name).response as IScenarioResponse
  renderResponse(body, headers)
}

describe('ResponseView', () => {
  it('shows the response as a tree, without a choice of views', () => {
    renderResponse('{"data":{"greeting":"hello"}}')

    expect(screen.getByText('greeting')).toBeInTheDocument()
    expect(screen.getByText('"hello"')).toBeInTheDocument()
    expect(screen.queryByText('Merged')).not.toBeInTheDocument()
  })

  it('merges a @defer response, or shows it part by part', () => {
    renderScenario('Incremental')

    expect(screen.getByText('"Ann"')).toBeInTheDocument()
    expect(screen.queryByText('hasNext')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('Timeline (2 chunks)'))

    expect(screen.getByText('Chunk 1')).toBeInTheDocument()
    expect(screen.getByText('Chunk 2')).toBeInTheDocument()
    expect(screen.getAllByText('hasNext')).toHaveLength(2)
  })

  it.each(['<h1>502 Bad Gateway</h1>', '"Unauthorized"', 'null'])(
    'offers the raw response when it is not an object: %s',
    (body) => {
      const { onShowRaw } = renderResponse(body)

      fireEvent.click(screen.getByText('Show raw response'))

      expect(onShowRaw).toHaveBeenCalled()
    }
  )

  it('says so when there is no body, or no response yet', () => {
    renderResponse('')
    expect(screen.getByText('The response is empty')).toBeInTheDocument()

    render(<ResponseView data={null} onShowRaw={() => {}} />)
    expect(screen.getByText('Waiting for the response')).toBeInTheDocument()
  })

  it('merges a @defer response that refers to parts by id', () => {
    renderScenario('IncrementalById')

    expect(screen.getByText('"Ann"')).toBeInTheDocument()
    expect(screen.queryByText('pending')).not.toBeInTheDocument()
  })

  it('keeps the events of a stream apart', () => {
    renderScenario('EventStream')

    expect(screen.getAllByText('tick')).toHaveLength(2)
    expect(screen.getByText('Timeline (2 events)')).toBeInTheDocument()
  })
})

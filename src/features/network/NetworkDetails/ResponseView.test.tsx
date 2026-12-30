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

const renderScenario = (name: ScenarioName) => {
  const { headers, body } = getScenario(name).response as IScenarioResponse
  const response = createResponse(
    { headers: toHeaders(headers), headersSize: 0, bodySize: 0 },
    body
  )
  render(
    <ResponseView data={getResponseData(response)} stream={response.stream} />
  )
}

describe('ResponseView', () => {
  it('shows the response as a tree, without a choice of views', () => {
    render(<ResponseView data={{ data: { greeting: 'hello' } }} />)

    expect(screen.getByText('greeting')).toBeInTheDocument()
    expect(screen.getByText('"hello"')).toBeInTheDocument()
    expect(screen.queryByText('Merged')).not.toBeInTheDocument()
  })

  it('merges a @defer response, or shows it part by part', () => {
    renderScenario('Incremental')

    expect(screen.getByText(/@defer\/@stream.* - 2 chunk/)).toBeInTheDocument()
    expect(screen.getByText('"Ann"')).toBeInTheDocument()
    expect(screen.queryByText('hasNext')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('Timeline (2 chunks)'))

    expect(screen.getByText('Chunk 1')).toBeInTheDocument()
    expect(screen.getByText('Chunk 2')).toHaveTextContent('Incremental')
    expect(screen.getAllByText('hasNext')).toHaveLength(2)
  })

  // The format of graphql-js 17 is not merged. Fixed in phase 8
  it.fails('merges a @defer response that refers to parts by id', () => {
    renderScenario('IncrementalById')

    expect(screen.getByText('"Ann"')).toBeInTheDocument()
  })
})

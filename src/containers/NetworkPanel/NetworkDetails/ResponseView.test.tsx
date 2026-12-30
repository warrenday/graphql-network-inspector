import { fireEvent, render, screen } from '@testing-library/react'
import {
  getMultipartMixedBoundary,
  parseMultipartMixedResponse,
} from '@/helpers/networkHelpers'
import {
  getScenario,
  type IScenarioResponse,
  type ScenarioName,
} from '@test/scenarios'
import { ResponseView } from './ResponseView'

const getChunks = (name: ScenarioName) => {
  const { headers = {}, body } = getScenario(name).response as IScenarioResponse
  const boundary = getMultipartMixedBoundary(
    Object.entries(headers).map(([key, value]) => ({ name: key, value }))
  )
  return parseMultipartMixedResponse(body, boundary!)
}

describe('ResponseView', () => {
  it('shows the response as a tree, without a choice of views', () => {
    render(<ResponseView response='{"data":{"greeting":"hello"}}' />)

    expect(screen.getByText('greeting')).toBeInTheDocument()
    expect(screen.getByText('"hello"')).toBeInTheDocument()
    expect(screen.queryByText('Merged')).not.toBeInTheDocument()
  })

  it('merges a @defer response, or shows it part by part', () => {
    render(<ResponseView chunks={getChunks('Incremental')} isStreaming />)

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
    render(<ResponseView chunks={getChunks('IncrementalById')} />)

    expect(screen.getByText('"Ann"')).toBeInTheDocument()
  })
})

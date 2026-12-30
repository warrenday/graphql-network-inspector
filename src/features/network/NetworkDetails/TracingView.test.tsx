import { render } from '@testing-library/react'
import { TracingView } from './TracingView'
import type { IApolloServerTracing } from '@/graphql/tracing'

describe('TracingView', () => {
  beforeEach(() => {
    // jsdom has no layout, and rows are only drawn inside a visible area
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("show 'No tracing' message when the tracing object is null", async () => {
        const { queryByText } = render(<TracingView responseLength={0} />)

    expect(queryByText('No tracing found.')).toBeVisible()
  })

  it('show total request time', async () => {
    const tracing = {
          startTime: '2021-01-01T00:00:00.000Z',
          endTime: '2021-01-01T00:00:00.025Z',
          duration: 24085701,
          execution: {
            resolvers: [],
          },
        } as unknown as IApolloServerTracing

    const { getByText } = render(<TracingView tracing={tracing} responseLength={0} />)

    expect(getByText('Total')).toBeVisible()
    expect(getByText('24.09 ms')).toBeVisible()
  })

  it('visualize the execution trace', async () => {
    const tracing = {
          duration: 1000000,
          execution: {
            resolvers: [
              {
                path: ['signedInUser'],
                parentType: 'Query',
                fieldName: 'signedInUser',
                returnType: 'User',
                startOffset: 50000,
                duration: 150000,
              },
              {
                path: ['signedInUser', 'id'],
                parentType: 'Query',
                fieldName: 'id',
                returnType: 'ID!',
                startOffset: 200000,
                duration: 100000,
              },
              {
                path: ['signedInUser', 'firstName'],
                parentType: 'User',
                fieldName: 'firstName',
                returnType: 'String',
                startOffset: 200000,
                duration: 700000,
              },
              {
                path: ['signedInUser', 'lastName'],
                parentType: 'User',
                fieldName: 'lastName',
                returnType: 'String',
                startOffset: 200000,
                duration: 750000,
              },
            ],
          },
        } as unknown as IApolloServerTracing

    const { getByText } = render(<TracingView tracing={tracing} responseLength={0} />)

    expect(getByText('signedInUser')).toBeVisible()
    expect(getByText('0.15 ms')).toBeVisible()

    expect(getByText('signedInUser.id')).toBeVisible()
    expect(getByText('0.1 ms')).toBeVisible()

    expect(getByText('signedInUser.firstName')).toBeVisible()
    expect(getByText('0.7 ms')).toBeVisible()

    expect(getByText('signedInUser.lastName')).toBeVisible()
    expect(getByText('0.75 ms')).toBeVisible()
  })
})

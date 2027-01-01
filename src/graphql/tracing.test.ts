import { getTracing } from './tracing'

const resolver = {
  path: ['user'],
  parentType: 'Query',
  fieldName: 'user',
  returnType: 'User',
  startOffset: 1,
  duration: 2,
}
const tracing = {
  version: 1,
  duration: 5,
  execution: { resolvers: [resolver] },
}

const read = (value: unknown) =>
  getTracing({ data: {}, extensions: { tracing: value } })

describe('getTracing', () => {
  it('reads the timings of Apollo Server', () => {
    expect(read(tracing)).toEqual(tracing)
  })

  it.each([
    ['a trace ID', 'trace-id-1'],
    ['another object', { traceId: 'x' }],
    ['no resolvers', { duration: 5, execution: {} }],
    ['no duration', { execution: { resolvers: [] } }],
    ['other resolvers', { duration: 5, execution: { resolvers: ['user'] } }],
    ['nothing', undefined],
  ])('ignores tracing in another format: %s', (_, value) => {
    expect(read(value)).toBeUndefined()
  })
})

import { NextRequest } from 'next/server'
import { parse, subscribe, GraphQLError } from 'graphql'
import { parseCookies } from '@/lib/cookies'
import { schema, type Context } from '@/lib/schema'

async function executeSubscription(
  query: string,
  variables: Record<string, unknown> | undefined,
  userId: string
): Promise<Response> {
  let document
  try {
    document = parse(query)
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: 'Invalid GraphQL query',
        details: String(error),
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }

  const context: Context = { userId }

  const result = await subscribe({
    schema,
    document,
    variableValues: variables,
    contextValue: context,
  })

  if ('errors' in result && result.errors) {
    return new Response(
      JSON.stringify({
        errors: result.errors.map((e: GraphQLError) => e.message),
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }

  if (!('next' in result) || typeof result.next !== 'function') {
    return new Response(
      JSON.stringify({ error: 'Query is not a subscription' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      try {
        for await (const value of result as AsyncIterable<{
          data?: unknown
          errors?: GraphQLError[]
        }>) {
          // Distinct connections mode: data contains ExecutionResult directly
          // https://github.com/enisdenjo/graphql-sse/blob/master/PROTOCOL.md#distinct-connections-mode
          const message = `event: next\ndata: ${JSON.stringify(value)}\n\n`
          controller.enqueue(encoder.encode(message))
        }
        // Per protocol: include empty data for EventSource compatibility
        controller.enqueue(encoder.encode('event: complete\ndata: \n\n'))
      } catch (error) {
        const errorPayload = { errors: [{ message: String(error) }] }
        controller.enqueue(
          encoder.encode(
            `event: next\ndata: ${JSON.stringify(errorPayload)}\n\n`
          )
        )
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  })
}

// GET handler for native EventSource (query/variables passed as URL params)
export async function GET(request: NextRequest) {
  const cookies = parseCookies(request.headers.get('cookie'))
  const userId = cookies['userId'] || 'default'

  const searchParams = request.nextUrl.searchParams
  const query = searchParams.get('query')
  const variablesParam = searchParams.get('variables')

  if (!query) {
    return new Response(JSON.stringify({ error: 'Missing query parameter' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let variables: Record<string, unknown> | undefined
  if (variablesParam) {
    try {
      variables = JSON.parse(variablesParam)
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid variables JSON' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }

  return executeSubscription(query, variables, userId)
}

// POST handler for fetch-based SSE
export async function POST(request: NextRequest) {
  const cookies = parseCookies(request.headers.get('cookie'))
  const userId = cookies['userId'] || 'default'

  let body: { query: string; variables?: Record<string, unknown> }
  try {
    body = await request.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  return executeSubscription(body.query, body.variables, userId)
}

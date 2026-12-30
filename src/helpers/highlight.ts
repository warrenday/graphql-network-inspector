import hljs from 'highlight.js/lib/core'
import graphql from 'highlight.js/lib/languages/graphql'
import json from 'highlight.js/lib/languages/json'

export type HighlightLanguage = 'json' | 'graphql'

export interface IHighlightRequest {
  language: HighlightLanguage
  code: string
  /** Tidy the layout first. Only GraphQL can be formatted. */
  isFormatted?: boolean
}

hljs.registerLanguage('graphql', graphql)
hljs.registerLanguage('json', json)

const formatGraphql = async (code: string) => {
  const [{ format }, graphqlPlugin] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/graphql'),
  ])
  try {
    return await format(code, { parser: 'graphql', plugins: [graphqlPlugin] })
  } catch (error) {
    // Not valid GraphQL, so show it as it was sent
    console.error(error)
    return code
  }
}

/** Turn code into markup, with a span around each token */
export const highlight = async (request: IHighlightRequest) => {
  const { language, code, isFormatted } = request
  const shouldFormat = isFormatted && language === 'graphql'
  const text = shouldFormat ? await formatGraphql(code) : code

  return hljs.highlight(text, { language }).value
}

import hljs from 'highlight.js/lib/core'
import graphql from 'highlight.js/lib/languages/graphql'
import json from 'highlight.js/lib/languages/json'

export type HighlightLanguage = 'json' | 'graphql'

export interface IHighlightRequest {
  language: HighlightLanguage
  code: string
}

hljs.registerLanguage('graphql', graphql)
hljs.registerLanguage('json', json)

/** Turn code into markup, with a span around each token */
export const highlight = ({ language, code }: IHighlightRequest) =>
  hljs.highlight(code, { language }).value

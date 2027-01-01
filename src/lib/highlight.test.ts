import { highlight } from './highlight'

const minifiedQuery = `query {foo(bar:{baz:"hello world"}){id nested{thing}}} # note`

const formattedQuery = `query {
  foo(bar: { baz: "hello world" }) {
    id
    nested {
      thing
    }
  }
} # note
`

const getText = (markup: string) => {
  const element = document.createElement('div')
  element.innerHTML = markup
  return element.textContent
}

describe('highlight', () => {
  it('formats GraphQL and keeps comments', async () => {
    const markup = await highlight({
      language: 'graphql',
      code: minifiedQuery,
      isFormatted: true,
    })

    expect(getText(markup)).toBe(formattedQuery)
    expect(markup).toContain('<span class="hljs-keyword">query</span>')
  })

  it('leaves the layout alone when not asked to format', async () => {
    const markup = await highlight({ language: 'graphql', code: minifiedQuery })

    expect(getText(markup)).toBe(minifiedQuery)
  })

  it('shows GraphQL it cannot parse as it was sent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const code = 'query { unclosed'

    const markup = await highlight({
      language: 'graphql',
      code,
      isFormatted: true,
    })

    expect(getText(markup)).toBe(code)
  })

  it('does not reformat JSON', async () => {
    const code = '{"foo":{"bar":"<b>"}}'

    const markup = await highlight({
      language: 'json',
      code,
      isFormatted: true,
    })

    expect(getText(markup)).toBe(code)
    expect(markup).not.toContain('<b>')
  })
})

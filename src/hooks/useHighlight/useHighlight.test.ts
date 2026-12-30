import { renderHook } from '@testing-library/react-hooks'
import { useHighlight } from '.'

describe('useHighlight', () => {
  it('shows escaped plain text until the markup is ready', async () => {
    const { result, waitFor } = renderHook(() =>
      useHighlight('json', '{"a":"<b>"}')
    )

    expect(result.current).toEqual({
      markup: '{&quot;a&quot;:&quot;&lt;b&gt;&quot;}',
      loading: true,
    })
    await waitFor(() => !result.current.loading)
    expect(result.current.markup).toContain('hljs-string')
  })

  it('never shows the markup of the previous code', async () => {
    const { result, waitFor, rerender } = renderHook(
      ({ code }) => useHighlight('json', code),
      { initialProps: { code: '"first"' } }
    )
    await waitFor(() => !result.current.loading)

    rerender({ code: '"second"' })

    expect(result.current.markup).toBe('&quot;second&quot;')
    await waitFor(() => !result.current.loading)
    expect(result.current.markup).toContain('second')
  })
})

import { renderHook, waitFor } from '@testing-library/react'
import { useHighlight } from '.'

describe('useHighlight', () => {
  it('shows escaped plain text until the markup is ready', async () => {
    const { result } = renderHook(() =>
      useHighlight('json', '{"a":"<b>"}')
    )

    expect(result.current).toEqual({
      markup: '{&quot;a&quot;:&quot;&lt;b&gt;&quot;}',
      loading: true,
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.markup).toContain('hljs-string')
  })

  it('never shows the markup of the previous code', async () => {
    const { result, rerender } = renderHook(
      ({ code }) => useHighlight('json', code),
      { initialProps: { code: '"first"' } }
    )
    await waitFor(() => expect(result.current.loading).toBe(false))

    rerender({ code: '"second"' })

    expect(result.current.markup).toBe('&quot;second&quot;')
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.markup).toContain('second')
  })
})

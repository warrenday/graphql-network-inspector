import { act, renderHook, waitFor } from '@testing-library/react'
import { useHighlight } from './index'

describe('useHighlight', () => {
  it('shows escaped plain text until the markup is ready', async () => {
    const { result } = renderHook(() => useHighlight('json', '{"a":"<b>"}'))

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

  describe('inside the extension, with a lot of code', () => {
    const code = JSON.stringify({ value: '<b>'.repeat(200) })
    let worker: {
      postMessage: ReturnType<typeof vi.fn>
      terminate: ReturnType<typeof vi.fn>
      onmessage?: (event: { data: string }) => void
      onerror?: (error: unknown) => void
    }

    beforeEach(() => {
      vi.stubGlobal('location', { protocol: 'chrome-extension:' })
      worker = { postMessage: vi.fn(), terminate: vi.fn() }
      vi.stubGlobal(
        'Worker',
        vi.fn(function () {
          return worker
        })
      )
    })

    afterEach(() => {
      vi.useRealTimers()
      vi.unstubAllGlobals()
    })

    it('highlights in a worker, and then stops it', async () => {
      const { result } = renderHook(() => useHighlight('json', code))

      act(() => worker.onmessage?.({ data: '<i>done</i>' }))

      await waitFor(() => expect(result.current.markup).toBe('<i>done</i>'))
      expect(worker.postMessage).toHaveBeenCalledWith({
        language: 'json',
        code,
        isFormatted: false,
      })
      expect(worker.terminate).toHaveBeenCalled()
    })

    it.each([
      ['fails', () => worker.onerror?.(new Error('No worker'))],
      ['never answers', () => vi.advanceTimersByTime(5000)],
    ])('settles for safe plain text when the worker %s', async (_, happen) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.useFakeTimers()
      const { result } = renderHook(() => useHighlight('json', code))

      await act(async () => happen())

      expect(result.current.loading).toBe(false)
      expect(result.current.markup).toContain('&lt;b&gt;')
      expect(result.current.markup).not.toContain('<b>')
      expect(error).toHaveBeenCalled()
      expect(worker.terminate).toHaveBeenCalled()
    })
  })
})

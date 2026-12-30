import { act, renderHook } from '@testing-library/react-hooks'
import useLatestState from './useLatestState'

describe('useLatestState', () => {
  it('returns the latest state straight after each update in a batch', () => {
    const { result } = renderHook(() => useLatestState<number[]>([]))
    const [, setState, getState] = result.current
    const seen: number[][] = []

    // React batches everything inside act, so it has not re-rendered yet
    // when getState is called.
    act(() => {
      setState((prev) => [...prev, 1])
      seen.push(getState())
      setState((prev) => [...prev, 2])
      seen.push(getState())
      setState((prev) => [...prev, 3])
      seen.push(getState())
    })

    expect(seen).toEqual([[1], [1, 2], [1, 2, 3]])
    expect(result.current[0]).toEqual([1, 2, 3])
  })

  it('accepts a plain value as well as an updater', () => {
    const { result } = renderHook(() => useLatestState('a'))
    const [, setState, getState] = result.current

    act(() => {
      setState('b')
      setState((prev) => prev + 'c')
    })

    expect(getState()).toBe('bc')
    expect(result.current[0]).toBe('bc')
  })

  it('keeps the same setter and getter between renders', () => {
    const { result } = renderHook(() => useLatestState(0))
    const [, setState, getState] = result.current

    act(() => setState(1))

    expect(result.current[1]).toBe(setState)
    expect(result.current[2]).toBe(getState)
  })
})

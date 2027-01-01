import { act, renderHook, waitFor } from '@testing-library/react'
import { installFakeChrome } from '@test/fakeChrome'
import { useStoredSetting } from './useStoredSetting'

const defaults = { isOpen: false, name: '', count: 0 }

const renderSetting = (stored?: unknown) => {
  const { storage } = installFakeChrome({
    storage: stored === undefined ? {} : { example: stored },
  })
  const { result } = renderHook(() => useStoredSetting('example', defaults))
  return {
    storage,
    getValue: () => result.current[0],
    update: (...args: Parameters<(typeof result.current)[1]>) =>
      result.current[1](...args),
  }
}

describe('useStoredSetting', () => {
  it('starts with the defaults, then adds what was stored', async () => {
    const { getValue } = renderSetting({ name: 'stored' })
    expect(getValue()).toEqual(defaults)

    await waitFor(() =>
      expect(getValue()).toEqual({ ...defaults, name: 'stored' })
    )
  })

  it('ignores a stored value of the wrong kind', async () => {
    const { getValue, update } = renderSetting('text')

    await act(async () => update({ count: 1 }))

    expect(getValue()).toEqual({ ...defaults, count: 1 })
  })

  it('keeps two changes made at the same time', async () => {
    const { storage, getValue, update } = renderSetting({ name: 'stored' })
    await waitFor(() => expect(getValue().name).toBe('stored'))

    act(() => {
      update({ isOpen: true })
      update({ count: 1 })
      update(({ count }) => ({ count: count + 1 }))
    })

    const expected = { isOpen: true, name: 'stored', count: 2 }
    expect(getValue()).toEqual(expected)
    expect(storage.example).toEqual(expected)
  })

  it('keeps a change made before loading, without losing what was stored', async () => {
    const { storage, getValue, update } = renderSetting({
      name: 'stored',
      count: 5,
    })

    await act(async () => update({ count: 1 }))

    const expected = { isOpen: false, name: 'stored', count: 1 }
    expect(getValue()).toEqual(expected)
    expect(storage.example).toEqual(expected)
  })
})

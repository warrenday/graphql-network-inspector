import { act, renderHook, waitFor } from '@testing-library/react'
import { installFakeChrome } from '@test/fakeChrome'
import { useUserSettings } from './useUserSettings'

const defaults = {
  isPreserveLogsActive: false,
  isInvertFilterActive: false,
  isRegexActive: false,
  isNewestFirstActive: false,
  filter: '',
  websocketUrlFilter: '',
  shouldShowFullWebsocketMessage: true,
}

describe('useUserSettings', () => {
  it('starts with the defaults, then applies what was stored', async () => {
    installFakeChrome({
      storage: { userSettings: { isPreserveLogsActive: true } },
    })

    const { result } = renderHook(useUserSettings)

    expect(result.current[0]).toEqual(defaults)
    await waitFor(() =>
      expect(result.current[0]).toEqual({
        ...defaults,
        isPreserveLogsActive: true,
      })
    )
  })

  it('stores every setting when one changes', async () => {
    const fake = installFakeChrome()
    const { result } = renderHook(useUserSettings)

    await act(async () => result.current[1]({ isInvertFilterActive: true }))

    const expected = { ...defaults, isInvertFilterActive: true }
    expect(result.current[0]).toEqual(expected)
    expect(fake.storage.userSettings).toEqual(expected)
  })
})

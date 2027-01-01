import { installFakeChrome } from '@test/fakeChrome'
import { followDevtoolsTheme } from './theme'

const isDark = () => document.documentElement.classList.contains('dark')

describe('followDevtoolsTheme', () => {
  it('uses the theme of the devtools, also when it changes', () => {
    const fake = installFakeChrome({ theme: 'dark' })

    followDevtoolsTheme()
    expect(isDark()).toBe(true)

    fake.changeTheme('default')
    expect(isDark()).toBe(false)
  })
})

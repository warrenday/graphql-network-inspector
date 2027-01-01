import type { IChromeApi } from '@/browser/chromeProvider'
import { createNavigation } from './navigation'

/** An answer from the page is never instant */
const ANSWER_DELAY_MS = 10

const settle = () => vi.advanceTimersByTimeAsync(500)

/** A page whose answers to "when did you begin, and how long ago?" are given */
const createPage = async (...answers: ([number, number] | undefined)[]) => {
  let listener = () => {}
  const chrome = {
    devtools: {
      network: {
        onNavigated: {
          addListener: (value: () => void) => (listener = value),
          removeListener: () => {},
        },
      },
      inspectedWindow: {
        eval: (_: string, callback: (value: unknown) => void) =>
          setTimeout(
            callback,
            ANSWER_DELAY_MS,
            answers.length > 1 ? answers.shift() : answers[0]
          ),
      },
    },
  } as unknown as IChromeApi
  const onNavigated = vi.fn()
  createNavigation(chrome)(onNavigated)
  await settle()
  return {
    onNavigated,
    navigate: async () => {
      listener()
      await settle()
    },
  }
}

describe('onNavigated', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 10_000 })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('ignores a new address for the same document', async () => {
    const { onNavigated, navigate } = await createPage([100, 5], [100, 900])

    await navigate()

    expect(onNavigated).not.toHaveBeenCalled()
  })

  it('says when a new document began, once it can be asked', async () => {
    const { onNavigated, navigate } = await createPage(
      [100, 5],
      undefined,
      undefined,
      [9_000, 70]
    )

    await navigate()

    // Asked at 10,500, and twice more, 20 ms after each answer
    expect(onNavigated).toHaveBeenCalledExactlyOnceWith(10_560 - 70)
  })

  it('notices a new page that answers the very first question', async () => {
    const { onNavigated, navigate } = await createPage([10_005, 0])

    await navigate()

    expect(onNavigated).toHaveBeenCalledOnce()
  })

  it('does not use the age of an old document that came back', async () => {
    const { onNavigated, navigate } = await createPage([9_000, 5], [100, 8_900])

    await navigate()

    expect(onNavigated).toHaveBeenCalledExactlyOnceWith(10_500)
  })

  it('still reports a page that never answers', async () => {
    const { onNavigated, navigate } = await createPage([100, 5], undefined)

    await navigate()

    expect(onNavigated).toHaveBeenCalledExactlyOnceWith(10_500)
  })
})

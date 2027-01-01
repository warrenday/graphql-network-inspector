import type { IChromeApi } from '@/browser/chromeProvider'
import type { ICapturePlatform } from './types'

/** A document that has just been created cannot run code yet */
const RETRY_DELAY_MS = 20
const MAX_ATTEMPTS = 10

interface IDocumentTimes {
  /** Tells one document from another */
  origin: number
  /** When it began, by the clock of the panel */
  startedAt: number
}

const wait = (delay: number) =>
  new Promise((resolve) => setTimeout(resolve, delay))

export const createNavigation = ({
  devtools: { network, inspectedWindow },
}: IChromeApi): ICapturePlatform['onNavigated'] => {
  const readTimes = () => {
    const askedAt = Date.now()
    return new Promise<IDocumentTimes | undefined>((resolve) =>
      inspectedWindow.eval<[number, number] | undefined>(
        '[performance.timeOrigin, performance.now()]',
        (...[times]) => {
          if (!times) return resolve(undefined)
          const [origin, age] = times
          // The page's clock can be off, after the computer slept for one. Its
          // age is right, but the answer can take a while to arrive
          const earliest = askedAt - age
          const latest = Date.now() - age
          const startedAt = Math.min(Math.max(origin, earliest), latest)
          resolve({ origin, startedAt })
        }
      )
    )
  }

  return (callback) => {
    const subscribedAt = Date.now()
    let latestNavigation = 0
    let documentOrigin: number | undefined
    const isReady = readTimes().then((times) => {
      // A page that replaced the first one may be what answered
      if (times && times.startedAt <= subscribedAt) {
        documentOrigin = times.origin
      }
    })

    // The browser also reports a new address for the same document, as routers
    // in single-page apps set. Only a new document has another time of origin
    const handleNavigated = async () => {
      const navigation = ++latestNavigation
      const isOutdated = () => navigation !== latestNavigation
      const reportedAt = Date.now()
      await isReady
      let times = await readTimes()
      for (let i = 1; !times && i < MAX_ATTEMPTS && !isOutdated(); i++) {
        await wait(RETRY_DELAY_MS)
        times = await readTimes()
      }
      if (isOutdated()) return
      if (!times) return callback(reportedAt)

      const previousOrigin = documentOrigin
      documentOrigin = times.origin
      if (times.origin === previousOrigin) return
      // Going back can bring an old document back to life
      const isRestored =
        previousOrigin !== undefined && times.origin < previousOrigin
      callback(isRestored ? reportedAt : times.startedAt)
    }

    network.onNavigated.addListener(handleNavigated)
    return () => {
      latestNavigation++
      network.onNavigated.removeListener(handleNavigated)
    }
  }
}

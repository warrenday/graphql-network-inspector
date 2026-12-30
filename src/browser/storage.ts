import { chromeProvider } from './chromeProvider'

/** A value kept between visits, or undefined the first time */
export const readStorage = (key: string): Promise<unknown> =>
  new Promise((resolve) => {
    chromeProvider().storage.local.get(key, (items) => resolve(items[key]))
  })

export const writeStorage = (key: string, value: unknown) => {
  void chromeProvider().storage.local.set({ [key]: value })
}

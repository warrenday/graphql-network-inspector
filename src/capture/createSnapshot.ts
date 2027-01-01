/**
 * A list for React's useSyncExternalStore. It has to be the same array until
 * something changes, so it is only read again on update.
 */
export const createSnapshot = <T>(read: () => T[]) => {
  let snapshot: T[] = []
  const listeners = new Set<() => void>()

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    update: () => {
      snapshot = read()
      listeners.forEach((listener) => listener())
    },
  }
}

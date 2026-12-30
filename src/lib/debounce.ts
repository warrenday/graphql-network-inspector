/** Delay a function until it has not been called for the given time */
export const debounce = <Args extends unknown[]>(
  callback: (...args: Args) => void,
  delayMs: number
) => {
  let timer: number | undefined

  const debounced = (...args: Args) => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => callback(...args), delayMs)
  }
  debounced.cancel = () => window.clearTimeout(timer)

  return debounced
}

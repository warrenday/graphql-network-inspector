import { useCallback, useRef, useState } from 'react'

/**
 * Has a matching API to useState, but also provides a getter to always
 * access the latest state.
 *
 * This is handled through a ref, so it's safe to use in callbacks or
 * other places where the state might be stale.
 *
 */
const useLatestState = <T>(initialState: T) => {
  const [state, setState] = useState(initialState)
  const latestStateRef = useRef(state)

  // This getter can be used to always access the latest state
  const getState = useCallback(() => latestStateRef.current, [])

  const setStateWrapper = useCallback((newState: T | ((state: T) => T)) => {
    // Work the next state out from the ref rather than inside setState. React
    // may run an updater later, when batching, which would leave the getter
    // returning old state until then.
    const updatedState =
      typeof newState === 'function'
        ? (newState as (state: T) => T)(latestStateRef.current)
        : newState
    latestStateRef.current = updatedState
    setState(() => updatedState)
  }, [])

  return [state, setStateWrapper, getState] as const
}

export default useLatestState

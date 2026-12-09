/**
 * `react-dom` for the Solid neutral run. The upstream tests only need `flushSync` from it; the real
 * module reads React internals the neutral `react` does not have, so in the browser it throws. The
 * callback runs, then Solid applies its pending updates.
 */
import { flush } from 'solid-js'

export function flushSync<T>(callback?: () => T): T | undefined {
  const result = callback?.()
  flush()
  return result
}

export function createPortal(): never {
  throw new Error('Not reachable in Solid: `ReactDOM.createPortal` renders React nodes.')
}

/**
 * `react-dom` for the Svelte neutral run. The upstream tests only need `flushSync` from it; the
 * real module reads React internals the neutral `react` does not have, so in the browser it fails
 * to load. The callback runs, then Svelte flushes its pending updates.
 */
import { flushSync as flushSvelte } from 'svelte'

export function flushSync<T>(callback?: () => T): T | undefined {
  const result = callback?.()
  flushSvelte()
  return result
}

export function createPortal(): never {
  throw new Error('Not reachable in Svelte: `ReactDOM.createPortal` renders React nodes.')
}

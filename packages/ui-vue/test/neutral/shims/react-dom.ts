/**
 * `react-dom` for the Vue neutral run. The upstream tests only need `flushSync` from it; the real
 * module reads React internals the neutral `react` does not have, so in the browser it fails to
 * load. Vue cannot flush synchronously: the callback runs, and the `act` around it flushes.
 */
export function flushSync<T>(callback?: () => T): T | undefined {
  return callback?.()
}

export function createPortal(): never {
  throw new Error('Not reachable in Vue: `ReactDOM.createPortal` renders React nodes.')
}

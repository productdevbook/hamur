import { flushSync as flushAdapter } from '../adapter'

/** The upstream tests only need `flushSync` from here; the real one reads React's internals. */
export function flushSync(callback?: () => void) {
  callback?.()
  flushAdapter()
}

export function createPortal(): never {
  throw new Error('Not reachable in Angular: `ReactDOM.createPortal` renders React nodes.')
}

import type { ViewTransitionHandle } from "./view-transition-option.ts"

export const DIRECTION_DATASET = "hamurDirection"

interface StartableDocument {
  startViewTransition?: (
    callbackOrOptions?: (() => unknown) | { update: () => unknown; types: string[] },
  ) => ViewTransitionHandle
  documentElement: { dataset: DOMStringMap }
}

export const viewTransitionSupported = (doc: unknown): boolean =>
  typeof (doc as StartableDocument | undefined)?.startViewTransition === "function"

const supportsTypes = (): boolean => {
  const constructor = (globalThis as { ViewTransition?: { prototype: object } }).ViewTransition
  return constructor !== undefined && "types" in constructor.prototype
}

/**
 * Starts the view transition of one navigation: `update` is the callback the browser runs once the old state is captured.
 * `ready`, `finished` and `updateCallbackDone` are caught here, so a skipped or failed transition is never an unhandled rejection.
 * Returns `undefined` when the browser throws instead of starting one.
 */
export function startViewTransition(
  doc: unknown,
  update: () => Promise<unknown>,
  types: string[],
  direction: string,
): ViewTransitionHandle | undefined {
  const target = doc as StartableDocument
  target.documentElement.dataset[DIRECTION_DATASET] = direction
  try {
    const handle = supportsTypes()
      ? target.startViewTransition!({ update, types: [...types, direction] })
      : target.startViewTransition!(update)
    for (const promise of [handle.ready, handle.finished, handle.updateCallbackDone]) promise?.catch(() => {})
    return handle
  } catch {
    return undefined
  }
}

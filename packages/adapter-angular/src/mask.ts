import type { HamurError } from "hamur/app"

/**
 * Angular binds the object it hands to `onViewError` to `$error` (`boundary.error`, set before the call), so a render overwrites it with what `publicError` made of it: its own properties go, its message, status, statusText and data are the masked ones.
 */
export function maskInPlace(error: object, shown: HamurError): void {
  for (const key of Reflect.ownKeys(error)) Reflect.deleteProperty(error, key)
  Object.defineProperties(error, {
    name: { value: shown.name, configurable: true, writable: true },
    message: { value: shown.message, configurable: true, writable: true },
    stack: { value: `${shown.name}: ${shown.message}`, configurable: true, writable: true },
    status: { value: shown.status, configurable: true, writable: true, enumerable: true },
    statusText: { value: shown.statusText, configurable: true, writable: true, enumerable: true },
    ...(shown.data === undefined
      ? {}
      : { data: { value: shown.data, configurable: true, writable: true, enumerable: true } }),
  })
}

/**
 * The `@error` blocks the server rendered, in the order they caught, under `$boundary:<n>` in the app state (as vue's
 * `$boundary:<useId()>`): the browser creates each block again while it hydrates (A6) and shows the same text.
 */
export const boundaryKey = (index: number): string => `$boundary:${index}`

/** What the server's `@error` block showed, as plain data for the payload. */
export function shownError(error: Error): HamurError {
  const { status, statusText, data } = error as Partial<HamurError>
  return {
    name: error.name,
    message: error.message,
    ...(status === undefined ? {} : { status }),
    ...(statusText === undefined ? {} : { statusText }),
    ...(data === undefined ? {} : { data }),
  } as HamurError
}

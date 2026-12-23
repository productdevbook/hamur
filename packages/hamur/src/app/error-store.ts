import type { ErrorPageProps, ErrorStore } from "./error.ts"

const DOCUMENT_ERROR = Symbol.for("hamur.documentError")

/** The store of an island error page: the payload's error, which nothing shows or takes away in place. */
export function documentErrorStore(error: ErrorPageProps, clear: ErrorStore["clear"]): ErrorStore {
  return { [DOCUMENT_ERROR]: true, get: () => error, subscribe: () => () => {}, show: () => {}, clear } as ErrorStore
}

/** The error of a `documentErrorStore`, `undefined` for any other store. */
export const documentErrorOf = (store: object | undefined): ErrorPageProps | undefined =>
  store && DOCUMENT_ERROR in store ? (store as unknown as ErrorStore).get() : undefined

/** What `showError` and `clearError` act on; without `show`, where an error page cannot be shown in place, `showError` throws. */
export let activeStore: (Pick<ErrorStore, "clear"> & Partial<ErrorStore>) | undefined

export function setErrorStore(store: typeof activeStore): void {
  activeStore = store
}

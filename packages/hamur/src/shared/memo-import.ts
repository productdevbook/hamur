/** On in a production server bundle only: the dev server, the client and unbundled tests import on every call. */
let keeping = (import.meta as { server?: boolean }).server === true && (import.meta as { dev?: boolean }).dev === false

export function keepsImports(): boolean {
  return keeping
}

/** For tests: on or off for the thunks wrapped after it and for the loader chain. */
export function keepImports(on: boolean): void {
  keeping = on
}

/** `thunk` called once and its promise handed back to every caller; a rejection is dropped so the next call retries. Without keeping, `thunk` itself. */
export function memoImport<T>(thunk: () => Promise<T>): () => Promise<T> {
  if (!keeping) return thunk
  let kept: Promise<T> | undefined
  return () =>
    (kept ??= thunk().catch((error: unknown) => {
      kept = undefined
      throw error
    }))
}

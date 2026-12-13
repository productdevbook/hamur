import { chunkOwned, isChunkError } from "./chunk.ts"

let report: ((error: Error) => void) | undefined

/** Set by the client entry (`reportLazyChunk`): an island page has no app of its own to report a lazy chunk error through. */
export function setLazyChunkReport(value: ((error: Error) => void) | undefined): void {
  report = value
}

/** `promise`, an `import()` of the app's own code, with its chunk error reported as stage `"lazy"` and thrown to the caller unchanged; a load that `loadChunk` runs reports itself. */
export function observeLazyImport<T>(promise: Promise<T>): Promise<T> {
  if (chunkOwned()) return promise
  return promise.catch((error: unknown) => {
    if (isChunkError(error)) report?.(error)
    throw error
  })
}

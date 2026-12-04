import { createAppUpdate } from "./app-update.ts"
import { getClientApp } from "./client-app.ts"
import { callChunkError, chunkErrorsMode, chunkOwned, isChunkError, reserveChunkReload } from "./chunk.ts"
import { loadReserved } from "./reload.ts"

async function reportLazy(error: Error): Promise<void> {
  const app = getClientApp()
  if (!app || typeof location === "undefined") return
  const mode = chunkErrorsMode()
  const reload = mode === "reload-immediate" && reserveChunkReload(location.href)
  await callChunkError(app.hooks, { error, url: location.href, stage: "lazy", reload })
  if (reload) loadReserved()
  else if (mode === "reload") void createAppUpdate(app).check()
}

/** `promise`, an `import()` of the app's own code, with its chunk error reported as stage `"lazy"` and thrown to the caller unchanged; a load that `loadChunk` runs reports itself. */
export function observeLazyImport<T>(promise: Promise<T>): Promise<T> {
  if (chunkOwned()) return promise
  return promise.catch((error: unknown) => {
    if (isChunkError(error)) void reportLazy(error)
    throw error
  })
}

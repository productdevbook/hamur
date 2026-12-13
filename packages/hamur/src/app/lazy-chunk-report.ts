import { createAppUpdate } from "./app-update.ts"
import { getClientApp } from "./client-app.ts"
import { callChunkError, chunkErrorsMode, reserveChunkReload } from "./chunk.ts"
import { loadReserved } from "./reload.ts"

/** A lazy chunk error of the client app: `app:chunkError` with stage `"lazy"`, then the reload or update check `app.chunkErrors` asks for. */
export function reportLazyChunk(error: Error): void {
  void (async () => {
    const app = getClientApp()
    if (!app || typeof location === "undefined") return
    const mode = chunkErrorsMode()
    const reload = mode === "reload-immediate" && reserveChunkReload(location.href)
    await callChunkError(app.hooks, { error, url: location.href, stage: "lazy", reload })
    if (reload) loadReserved()
    else if (mode === "reload") void createAppUpdate(app).check()
  })()
}

import "#hamur/chunk-graph"
import type { AppContext } from "../app/app.ts"
import { getClientApp } from "../app/client-app.ts"
import { connectIslands } from "../app/island.ts"
import { appGlobal, payloadId } from "../shared/app-id.ts"
import { setChunkTable, type WaitingChunks } from "./chunk-table.ts"
import type { StartFunction } from "./start-trigger.ts"

/**
 * The script of a document whose client entry waits for an event (`startTrigger`) and that holds an island of another library: it
 * defines the island element, so each island's directive runs from the load on. The first island to hydrate starts the client
 * entry with `__<appId>_start()`, as islands share the page's app.
 */
const { chunks, waiting } = JSON.parse(document.getElementById(payloadId())?.textContent ?? "{}") as {
  chunks?: Record<string, string>
  waiting?: WaitingChunks
}
setChunkTable(chunks, waiting)
const start = (globalThis as unknown as Record<string, StartFunction>)[appGlobal("_start")]!
connectIslands((): Promise<AppContext> => start().then(() => getClientApp()!))

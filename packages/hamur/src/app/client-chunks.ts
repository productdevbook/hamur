import type { Hooks } from "../hooks/index.ts"
import { REPORT_CHUNKS_MAX, type ClientReport } from "../shared/client-reports.ts"
import type { AppHooks } from "./hooks.ts"

const CHUNK_FILE = /^[\w.-]+\.m?js$/

/** Queues one `chunks` report per finished page; only `#hamur/client-reports` with `server.clientReports.chunks` on imports it. */
export function installChunkReports(
  app: { hooks: Hooks<AppHooks> },
  push: (report: ClientReport) => void,
  maxPerPage: number,
  buildId?: string,
): void {
  let seen = 0
  let sent = 0
  app.hooks.hook("page:finish", (to) => {
    const entries = performance.getEntriesByType("resource")
    const files = new Set<string>()
    for (const entry of entries.slice(seen)) {
      const file = new URL(entry.name).pathname.split("/").pop()!
      if (CHUNK_FILE.test(file)) files.add(file)
    }
    seen = entries.length
    if (files.size && sent++ < maxPerPage)
      push({
        type: "chunks",
        route: to.name,
        path: location.pathname,
        chunks: [...files].slice(0, REPORT_CHUNKS_MAX),
        buildId,
      })
  })
}

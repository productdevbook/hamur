import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"

const q = JSON.stringify

const CLIENT_REPORTS_APP = join(import.meta.dir, "../../app/client-reports.ts")

const CLIENT_CHUNKS_APP = join(import.meta.dir, "../../app/client-chunks.ts")

const CLIENT_TRACES_APP = join(import.meta.dir, "../../app/client-traces.ts")

function clientReportsModule(hamur: HamurContext): string {
  const config = hamur.options.server.clientReports
  if (!config) return "export default undefined;\n"
  const { path, errors, vitals, maxPerPage, navigations, chunks, traces } = config
  const endpoint = path.startsWith("/") ? path : `/${path}`
  const share = vitals === true ? 1 : vitals === false ? 0 : vitals
  return [
    `import { installClientReports } from ${q(CLIENT_REPORTS_APP)};`,
    ...(chunks ? [`import { installChunkReports } from ${q(CLIENT_CHUNKS_APP)};`] : []),
    ...(traces ? [`import { installTraceReports } from ${q(CLIENT_TRACES_APP)};`] : []),
    `const options = ${q({ errors, vitals: share, maxPerPage, navigations })};`,
    `export default (app, buildId, baseURL) => installClientReports(app, { ...options, ${chunks ? "chunks: installChunkReports, " : ""}${traces ? "traces: (app, push, max) => installTraceReports(app, push, max, baseURL), " : ""}path: baseURL.replace(/\\/+$/, "") + ${q(endpoint)} }, buildId);`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/client-reports",
  source: (hamur) => () => clientReportsModule(hamur),
} satisfies VirtualModuleSpec

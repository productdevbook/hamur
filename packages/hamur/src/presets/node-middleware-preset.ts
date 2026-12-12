import { join } from "node:path"
import { EMBEDDED, SERVER_MAPS_OFF, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const nodeMiddlewareRow: BuiltInRow = {
  name: "node-middleware",
  detect: [],
  storage: [],
  schedule: false,
  checks: {
    previewRun: "namespace",
    runOnStart:
      'tasks.runOnStart is not supported on the "node-middleware" preset: the host starts the process; call the task from the host',
  },
  runtime: "node-middleware",
  lifetime: "process",
  startup: "request",
  ownsProcess: false,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "node-middleware.ts"),
  publicDir: "public",
  serveStatic: false,
  features: EMBEDDED,
  serverSourcemap: SERVER_MAPS_OFF,
  preview: "hamur preview",
}

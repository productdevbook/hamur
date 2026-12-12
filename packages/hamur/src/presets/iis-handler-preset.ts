import { join } from "node:path"
import { finalizeIisHandler } from "./iis-output.ts"
import { NODE_HOST, SERVER_MAPS_OFF, NO_CHECKS, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const iisHandlerRow: BuiltInRow = {
  name: "iis-handler",
  detect: [],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  runtime: "node",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "node.ts"),
  publicDir: "public",
  serveStatic: true,
  features: NODE_HOST,
  serverSourcemap: SERVER_MAPS_OFF,
  finalize: finalizeIisHandler,
  preview: "hamur preview",
}

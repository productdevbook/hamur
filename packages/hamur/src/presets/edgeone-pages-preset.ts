import { join } from "node:path"
import { finalizeEdgeOnePages } from "./edgeone-output.ts"
import { UNVERIFIED, SERVER_MAPS_NONE, NO_CHECKS, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const edgeonePagesRow: BuiltInRow = {
  name: "edgeone-pages",
  detect: [{ env: "EO_PAGES_CI" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  runtime: "edgeone-pages",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "edgeone.ts"),
  publicDir: "public",
  serveStatic: false,
  features: UNVERIFIED,
  serverSourcemap: SERVER_MAPS_NONE,
  finalize: finalizeEdgeOnePages,
}

import { join } from "node:path"
import { EMBEDDED, SERVER_MAPS_OFF, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const standardRow: BuiltInRow = {
  name: "standard",
  detect: [],
  storage: [],
  schedule: false,
  checks: { previewRun: "default" },
  runtime: "standard",
  lifetime: "process",
  startup: "request",
  ownsProcess: false,
  serverTarget: "browser",
  entry: /* @__PURE__ */ join(DIR, "standard.ts"),
  publicDir: "public",
  serveStatic: false,
  features: EMBEDDED,
  serverSourcemap: SERVER_MAPS_OFF,
  preview: "hamur preview",
}

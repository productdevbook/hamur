import { join } from "node:path"
import { finalizeAzureFunctions } from "./azure-output.ts"
import { SERVER_MAPS_OFF, NO_CHECKS, row, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const azureFunctionsRow: BuiltInRow = {
  name: "azure-functions",
  detect: [],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  runtime: "azure",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "azure.ts"),
  publicDir: "public",
  serveStatic: false,
  features: /* @__PURE__ */ row("- - E - - S -"),
  serverSourcemap: SERVER_MAPS_OFF,
  finalize: finalizeAzureFunctions,
  preview: "cd .output/server && func start",
}

import { join } from "node:path"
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
  features: /* @__PURE__ */ row("- - - - - S -"),
  serverSourcemap: SERVER_MAPS_OFF,
  finalize: async (ctx) => (await import("./azure-output.ts")).finalizeAzureFunctions(ctx),
  preview: "cd .output/server && func start",
}

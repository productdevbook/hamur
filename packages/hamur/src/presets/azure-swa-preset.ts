import { join } from "node:path"
import { SERVER_MAPS_OFF, NO_CHECKS, row, DIR, SWA_DEPLOY } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const azureSwaRow: BuiltInRow = {
  name: "azure-swa",
  detect: [{ env: "INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  refused: {
    platform: "Azure Static Web Apps",
    newest: 22,
    source: "https://learn.microsoft.com/en-us/azure/static-web-apps/languages-runtimes",
    instead: "Build for azure-functions on Linux, which runs Node 26, or run hamur generate for a site with no server",
  },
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
  finalize: async (ctx) => (await import("./azure-output.ts")).finalizeAzureSwa(ctx),
  deploy: SWA_DEPLOY,
  preview: "npx @azure/static-web-apps-cli start .output/public --api-location .output/server",
}

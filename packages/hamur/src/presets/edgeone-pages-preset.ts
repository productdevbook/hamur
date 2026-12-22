import { join } from "node:path"
import { UNVERIFIED, SERVER_MAPS_NONE, NO_CHECKS, DIR, USE_OTHER_PRESET } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const edgeonePagesRow: BuiltInRow = {
  name: "edgeone-pages",
  detect: [{ env: "EO_PAGES_CI" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  refused: {
    platform: "EdgeOne Pages",
    newest: 20,
    source: "https://pages.edgeone.ai/document/cloud-functions",
    instead: USE_OTHER_PRESET,
  },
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
  finalize: async (ctx) => (await import("./edgeone-output.ts")).finalizeEdgeOnePages(ctx),
}

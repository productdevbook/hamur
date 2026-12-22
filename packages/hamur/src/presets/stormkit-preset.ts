import { join } from "node:path"
import { UNVERIFIED, SERVER_MAPS_NONE, NO_CHECKS, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const stormkitRow: BuiltInRow = {
  name: "stormkit",
  detect: [{ env: "STORMKIT" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  runtime: "stormkit",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "stormkit.ts"),
  publicDir: "public",
  serveStatic: false,
  features: UNVERIFIED,
  serverSourcemap: SERVER_MAPS_NONE,
  finalize: async (ctx) => (await import("./stormkit-output.ts")).finalizeStormkit(ctx),
}

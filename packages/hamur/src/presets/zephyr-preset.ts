import { join } from "node:path"
import { UNVERIFIED, SERVER_MAPS_OFF, NO_CHECKS, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const zephyrRow: BuiltInRow = {
  name: "zephyr",
  detect: [{ env: "ZEPHYR_*" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  runtime: "zephyr",
  lifetime: "process",
  startup: "request",
  ownsProcess: false,
  serverTarget: "browser",
  entry: /* @__PURE__ */ join(DIR, "standard.ts"),
  publicDir: "public",
  serveStatic: false,
  features: UNVERIFIED,
  serverSourcemap: SERVER_MAPS_OFF,
}

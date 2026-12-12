import { join } from "node:path"
import { NODE, SERVER_MAPS_OFF, drivers, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const nodeRow: BuiltInRow = {
  name: "node",
  detect: [],
  storage: /* @__PURE__ */ drivers("fs", "redis"),
  schedule: true,
  checks: { reads: { tls: true, cluster: true } },
  runtime: "node",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "node.ts"),
  publicDir: "public",
  serveStatic: true,
  features: NODE,
  serverSourcemap: SERVER_MAPS_OFF,
  preview: "node .output/server/index.mjs",
}

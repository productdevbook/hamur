import { join } from "node:path"
import { BUN, SERVER_MAPS_ON, drivers, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const bunRow: BuiltInRow = {
  name: "bun",
  detect: [],
  storage: /* @__PURE__ */ drivers("fs", "redis", "sqlite"),
  schedule: true,
  checks: { password: "bun", reads: { tls: true, protocols: true } },
  runtime: "bun",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  serverTarget: "bun",
  entry: /* @__PURE__ */ join(DIR, "bun.ts"),
  publicDir: "public",
  serveStatic: true,
  features: BUN,
  serverSourcemap: SERVER_MAPS_ON,
  preview: "bun .output/server/index.mjs",
}

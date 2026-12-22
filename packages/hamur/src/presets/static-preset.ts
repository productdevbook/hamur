import { STATIC, SERVER_MAPS_NONE, drivers, FETCH_ENTRY } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const staticRow: BuiltInRow = {
  name: "static",
  detect: [],
  storage: /* @__PURE__ */ drivers("fs", "redis", "sqlite"),
  schedule: false,
  checks: { password: "none" },
  runtime: "static",
  lifetime: "process",
  startup: "load",
  ownsProcess: false,
  serverTarget: "bun",
  entry: FETCH_ENTRY,
  publicDir: "public",
  serveStatic: false,
  prerender: { crawl: true },
  features: STATIC,
  serverSourcemap: SERVER_MAPS_NONE,
  finalize: async (ctx) => (await import("./static.ts")).finalizeStatic(ctx),
}

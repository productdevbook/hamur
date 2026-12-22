import { join } from "node:path"
import { UNVERIFIED, SERVER_MAPS_NONE, NO_CHECKS, DIR, USE_NODE_IMAGE } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const zeaburRow: BuiltInRow = {
  name: "zeabur",
  detect: [{ env: "ZEABUR" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  refused: {
    platform: "Zeabur",
    source: "https://zeabur.com/docs/en-US/deploy/create-service",
    instead: USE_NODE_IMAGE,
  },
  runtime: "zeabur",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "zeabur.ts"),
  publicDir: "public",
  serveStatic: false,
  features: UNVERIFIED,
  serverSourcemap: SERVER_MAPS_NONE,
  finalize: async (ctx) => (await import("./zeabur-output.ts")).finalizeZeabur(ctx),
}

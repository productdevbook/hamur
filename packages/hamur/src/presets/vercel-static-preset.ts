import { finalizeVercelStatic } from "./static-output.ts"
import { STATIC, SERVER_MAPS_NONE, NO_CHECKS, FETCH_ENTRY, VERCEL_DEPLOY } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const vercelStaticRow: BuiltInRow = {
  name: "vercel-static",
  detect: [],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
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
  finalize: finalizeVercelStatic,
  deploy: VERCEL_DEPLOY,
  preview: "vercel deploy --prebuilt",
}

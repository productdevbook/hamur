import { finalizeCloudflareStatic } from "./static-output.ts"
import { STATIC, SERVER_MAPS_NONE, NO_CHECKS, FETCH_ENTRY, WRANGLER_WORKER } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const cloudflareStaticRow: BuiltInRow = {
  name: "cloudflare-static",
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
  finalize: finalizeCloudflareStatic,
  deploy: WRANGLER_WORKER,
  preview: "bunx wrangler dev --config .output/wrangler.json",
}

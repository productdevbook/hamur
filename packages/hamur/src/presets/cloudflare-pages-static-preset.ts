import { finalizeCloudflarePagesStatic } from "./static-output.ts"
import { STATIC, SERVER_MAPS_NONE, NO_CHECKS, FETCH_ENTRY, WRANGLER_PAGES } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const cloudflarePagesStaticRow: BuiltInRow = {
  name: "cloudflare-pages-static",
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
  finalize: finalizeCloudflarePagesStatic,
  deploy: WRANGLER_PAGES,
  preview: "bunx wrangler pages dev .output/public",
}

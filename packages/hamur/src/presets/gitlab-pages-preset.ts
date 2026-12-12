import { finalizeGitlabPages } from "./pages-output.ts"
import { STATIC, SERVER_MAPS_NONE, NO_CHECKS, FETCH_ENTRY } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const gitlabPagesRow: BuiltInRow = {
  name: "gitlab-pages",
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
  finalize: finalizeGitlabPages,
}

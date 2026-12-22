import { join } from "node:path"
import { SERVER_MAPS_OFF, drivers, row, DIR, WRANGLER_PAGES } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const cloudflarePagesRow: BuiltInRow = {
  name: "cloudflare-pages",
  detect: [{ env: "CF_PAGES" }],
  storage: /* @__PURE__ */ drivers("redis", "cloudflare-kv", "cloudflare-r2", "cloudflare-cache"),
  schedule: false,
  checks: {
    scheduledTasks:
      'scheduledTasks is not supported on the "cloudflare-pages" preset: Pages has no cron triggers; use the cloudflare preset',
    build: async () => ({ lateProblems: (await import("./cloudflare-output.ts")).cloudflarePagesProblems }),
  },
  runtime: "cloudflare",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "browser",
  entry: /* @__PURE__ */ join(DIR, "cloudflare-pages.ts"),
  runtimeEnv: /* @__PURE__ */ join(DIR, "cloudflare-env.ts"),
  publicDir: "public",
  serveStatic: false,
  features: /* @__PURE__ */ row("- - S - - S -"),
  serverSourcemap: SERVER_MAPS_OFF,
  finalize: async (ctx) => (await import("./cloudflare-output.ts")).finalizeCloudflarePages(ctx),
  deploy: WRANGLER_PAGES,
  preview: "bunx wrangler pages dev .output/public",
}

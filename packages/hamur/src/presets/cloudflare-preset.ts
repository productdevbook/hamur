import { join } from "node:path"
import { SERVER_MAPS_ON, drivers, row, DIR, MIB, WRANGLER_WORKER } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const cloudflareRow: BuiltInRow = {
  name: "cloudflare",
  detect: [{ env: "WORKERS_CI" }],
  storage: /* @__PURE__ */ drivers("redis", "cloudflare-kv", "cloudflare-r2", "cloudflare-cache"),
  schedule: true,
  checks: {
    build: async () => ({ problems: (await import("./cloudflare-output.ts")).cloudflareProblems }),
    reads: { queue: true, queueBinding: true, ignoredSockets: true },
  },
  runtime: "cloudflare",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "browser",
  entry: /* @__PURE__ */ join(DIR, "cloudflare.ts"),
  runtimeEnv: /* @__PURE__ */ join(DIR, "cloudflare-env.ts"),
  publicDir: "public",
  serveStatic: false,
  features: /* @__PURE__ */ row("S - S - - S S"),
  serverSourcemap: SERVER_MAPS_ON,
  limits: {
    serverBytes: 64 * MIB,
    measure: "raw",
    mapsCounted: false,
    source: "https://developers.cloudflare.com/workers/platform/limits/",
  },
  finalize: async (ctx) => (await import("./cloudflare-output.ts")).finalizeCloudflare(ctx),
  deploy: WRANGLER_WORKER,
  preview: "bunx wrangler dev --config .output/wrangler.json",
}

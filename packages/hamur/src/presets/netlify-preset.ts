import { join } from "node:path"
import { SERVER_MAPS_OFF, NO_CHECKS, drivers, row, DIR, NETLIFY_DEPLOY } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const netlifyRow: BuiltInRow = {
  name: "netlify",
  detect: [{ env: "NETLIFY" }],
  storage: /* @__PURE__ */ drivers("netlify-blobs"),
  schedule: true,
  checks: NO_CHECKS,
  runtime: "netlify",
  lifetime: "request",
  startup: "request",
  ownsProcess: true,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "netlify.ts"),
  runtimeEnv: /* @__PURE__ */ join(DIR, "netlify-env.ts"),
  publicDir: "public",
  serveStatic: false,
  features: /* @__PURE__ */ row("- - S - - S -", "netlify"),
  serverSourcemap: SERVER_MAPS_OFF,
  cdnCacheHeader: "netlify-cdn-cache-control",
  cdnTagHeader: "netlify-cache-tag",
  finalize: async (ctx) => (await import("./netlify-output.ts")).finalizeNetlify(ctx),
  deploy: NETLIFY_DEPLOY,
  preview: "netlify dev --dir dist",
}

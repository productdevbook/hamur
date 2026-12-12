import { join } from "node:path"
import { finalizeNetlifyEdge } from "./netlify-edge-output.ts"
import { edgeFunctionProblems } from "./edge-checks.ts"
import { SERVER_MAPS_NONE, row, DIR, MIB, NETLIFY_DEPLOY } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const netlifyEdgeRow: BuiltInRow = {
  name: "netlify-edge",
  detect: [],
  storage: [],
  schedule: false,
  checks: { problems: edgeFunctionProblems },
  runtime: "netlify-edge",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "browser",
  entry: /* @__PURE__ */ join(DIR, "netlify-edge.ts"),
  runtimeEnv: /* @__PURE__ */ join(DIR, "netlify-env.ts"),
  publicDir: "public",
  serveStatic: false,
  features: /* @__PURE__ */ row("- - S - - E -", "netlify"),
  serverSourcemap: SERVER_MAPS_NONE,
  limits: {
    serverBytes: 20 * MIB,
    measure: "gzip",
    mapsCounted: true,
    source: "https://docs.netlify.com/build/edge-functions/limits/",
  },
  finalize: finalizeNetlifyEdge,
  deploy: NETLIFY_DEPLOY,
  preview: "netlify dev --dir dist",
}

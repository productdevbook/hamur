import { join } from "node:path"
import { SERVER_MAPS_OFF, row, DIR, MIB } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const lambdaEdgeRow: BuiltInRow = {
  name: "lambda-edge",
  detect: [],
  storage: [],
  schedule: false,
  checks: { build: async () => ({ problems: (await import("./edge-checks.ts")).edgeFunctionProblems }) },
  runtime: "lambda-edge",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "browser",
  entry: /* @__PURE__ */ join(DIR, "lambda-edge.ts"),
  publicDir: "public",
  serveStatic: false,
  features: /* @__PURE__ */ row("- - - - - - -"),
  serverSourcemap: SERVER_MAPS_OFF,
  limits: {
    serverBytes: 50 * MIB,
    measure: "gzip",
    mapsCounted: true,
    source: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cloudfront-limits.html",
  },
  finalize: async (ctx) => (await import("./lambda-edge-output.ts")).finalizeLambdaEdge(ctx),
}

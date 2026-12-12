import { join } from "node:path"
import { finalizeLambdaEdge } from "./lambda-edge-output.ts"
import { edgeFunctionProblems } from "./edge-checks.ts"
import { SERVER_MAPS_OFF, row, DIR, MIB } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const lambdaEdgeRow: BuiltInRow = {
  name: "lambda-edge",
  detect: [],
  storage: [],
  schedule: false,
  checks: { problems: edgeFunctionProblems },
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
  finalize: finalizeLambdaEdge,
}

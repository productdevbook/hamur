import { join } from "node:path"
import { AWS_LAMBDA, SERVER_MAPS_OFF, NO_CHECKS, DIR, MIB } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const awsLambdaRow: BuiltInRow = {
  name: "aws-lambda",
  detect: [],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  runtime: "aws-lambda",
  lifetime: "request",
  startup: "request",
  ownsProcess: false,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "aws-lambda.ts"),
  publicDir: "public",
  serveStatic: false,
  features: AWS_LAMBDA,
  serverSourcemap: SERVER_MAPS_OFF,
  limits: {
    serverBytes: 250 * MIB,
    measure: "raw",
    mapsCounted: true,
    source: "https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html",
  },
  finalize: async (ctx) => (await import("./aws-lambda-output.ts")).finalizeAwsLambda(ctx),
}

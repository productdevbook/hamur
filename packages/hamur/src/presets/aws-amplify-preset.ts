import { join } from "node:path"
import { AUTOSCALED, SERVER_MAPS_OFF, NO_CHECKS, DIR, MIB } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const awsAmplifyRow: BuiltInRow = {
  name: "aws-amplify",
  detect: [{ env: "AWS_APP_ID" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  refused: {
    platform: "AWS Amplify Hosting",
    newest: 24,
    source: "https://docs.aws.amazon.com/amplify/latest/userguide/ssr-supported-features.html",
    instead: "Build for aws-lambda, which runs on nodejs26.x, or run hamur generate for a site with no server",
  },
  runtime: "aws-amplify",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "node.ts"),
  publicDir: "public",
  serveStatic: true,
  features: AUTOSCALED,
  serverSourcemap: SERVER_MAPS_OFF,
  limits: {
    serverBytes: 220 * MIB,
    measure: "raw",
    mapsCounted: true,
    source: "https://docs.aws.amazon.com/amplify/hosting/userguide/ssr-deployment-specification.html",
  },
  finalize: async (ctx) => (await import("./aws-amplify-output.ts")).finalizeAwsAmplify(ctx),
}

import { join } from "node:path"
import { finalizeFirebaseAppHosting } from "./firebase-output.ts"
import { AUTOSCALED, SERVER_MAPS_OFF, NO_CHECKS, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const firebaseAppHostingRow: BuiltInRow = {
  name: "firebase-app-hosting",
  detect: [{ env: "FIREBASE_APP_HOSTING", before: "edgeone-pages" }],
  storage: [],
  schedule: false,
  checks: NO_CHECKS,
  runtime: "node",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "node.ts"),
  publicDir: "public",
  serveStatic: true,
  features: AUTOSCALED,
  serverSourcemap: SERVER_MAPS_OFF,
  finalize: finalizeFirebaseAppHosting,
  preview: "hamur preview",
}

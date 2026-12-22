import { join } from "node:path"
import { VERCEL, VERCEL_MAPS, VERCEL_EDGE, drivers, DIR, MIB, VERCEL_DEPLOY } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const vercelRow: BuiltInRow = {
  name: "vercel",
  detect: [{ env: "VERCEL" }],
  storage: [...drivers("vercel-runtime-cache"), { driver: "vercel-blob", also: [VERCEL_EDGE] }],
  schedule: true,
  checks: {
    async build() {
      const { vercelProblems, vercelServerTarget, vercelStorageTargets } = await import("./vercel-output.ts")
      return { storageTargets: vercelStorageTargets, serverTarget: vercelServerTarget, problems: vercelProblems }
    },
    reads: { queue: true },
  },
  runtime: "vercel",
  lifetime: "request",
  startup: "request",
  ownsProcess: true,
  serverTarget: "node",
  entry: /* @__PURE__ */ join(DIR, "vercel.ts"),
  publicDir: "public",
  serveStatic: false,
  features: VERCEL,
  serverSourcemap: VERCEL_MAPS,
  cdnTagHeader: "vercel-cache-tag",
  limits: {
    serverBytes: 250 * MIB,
    measure: "raw",
    mapsCounted: true,
    source: "https://vercel.com/docs/functions/limitations",
  },
  finalize: async (ctx) => (await import("./vercel-output.ts")).finalizeVercel(ctx),
  deploy: VERCEL_DEPLOY,
  preview: "vercel deploy --prebuilt",
}

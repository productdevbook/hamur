import { join } from "node:path"
import { bunCompileProblems, finalizeBunCompile } from "./bun-compile-output.ts"
import { BUN, SERVER_MAPS_NONE, DIR } from "./facts.ts"
import type { BuiltInRow } from "./index.ts"

export const bunCompileRow: BuiltInRow = {
  name: "bun-compile",
  detect: [],
  storage: [],
  schedule: false,
  checks: {
    password: "bun",
    reads: { tls: true, protocols: true },
    bytecode: true,
    buildProblems: bunCompileProblems,
    previewRun: "executable",
  },
  runtime: "bun",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  serverTarget: "bun",
  entry: /* @__PURE__ */ join(DIR, "bun-compile.ts"),
  publicDir: "public",
  serveStatic: true,
  features: BUN,
  serverSourcemap: SERVER_MAPS_NONE,
  finalize: finalizeBunCompile,
  preview: ".output/app",
}

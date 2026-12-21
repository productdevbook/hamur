import { copyFile, mkdir, readdir, rm } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import { GUARDED_MODULE, rateLimitInMemory } from "./access-rules.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { copyPublicBelowBase } from "./output.ts"
import { writeRuleFiles } from "./rule-files.ts"
import { writeNetlifyConfig, edgeExcludedPaths } from "./netlify-output.ts"

/** `dist/` as the netlify preset writes it and the Edge Function `.netlify/v1/edge-functions/server/server.mjs`: the server bundle with the `config` export (`path: "/*"`, `excludedPath` the public files), which Netlify reads from the function's own source, and beside it the table of the files under an access rule that the bundle imports. Netlify takes every module at the top of `edge-functions/` as a function, and of a folder only the one with the folder's name. */
export async function finalizeNetlifyEdge(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "netlify-edge")
  const { rootDir, outputDir } = hamur.options
  const dist = join(rootDir, "dist")
  await rm(dist, { recursive: true, force: true })
  await copyPublicBelowBase(hamur, dist)
  await writeRuleFiles(hamur, dist)
  await writeNetlifyConfig(hamur)
  const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => `/${relative(dist, join(entry.parentPath, entry.name)).split(sep).join("/")}`)
    .filter((path) => path !== "/_headers" && path !== "/_redirects")
  const { paths, warnings } = edgeExcludedPaths(hamur, files)
  for (const warning of warnings) buildLogger("hamur").warn(diagnostic("HAMUR_W2073", warning))
  const functions = join(rootDir, ".netlify/v1/edge-functions")
  for (const name of ["server.mjs", GUARDED_MODULE]) await rm(join(functions, name), { force: true })
  const dir = join(functions, "server")
  await mkdir(dir, { recursive: true })
  const bundle = (await Bun.file(join(outputDir, "server/index.mjs")).text()).replace(
    /\n?\/\/# sourceMappingURL=\S+\s*$/,
    "\n",
  )
  const config = { path: "/*", excludedPath: paths }
  // the bundle may declare its own top-level `config`; Netlify's bundler imports the module and reads the export, so an alias is enough
  await Bun.write(
    join(dir, "server.mjs"),
    `${bundle}${bundle.endsWith("\n") ? "" : "\n"}const __hamurNetlifyEdgeConfig = ${JSON.stringify(config)};\nexport { __hamurNetlifyEdgeConfig as config };\n`,
  )
  await copyFile(join(outputDir, "server", GUARDED_MODULE), join(dir, GUARDED_MODULE))
}

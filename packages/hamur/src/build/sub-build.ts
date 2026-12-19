import { extname, resolve } from "node:path"
import { importsPlugin } from "./imports.ts"
import { preprocessorGuard } from "./assets.ts"
import { loadStylePlugins } from "./context.ts"
import { cssDirStep, restoreCssDir } from "./css-dir.ts"
import { cssRulesStep } from "./css-rules.ts"
import { CSS_TARGET } from "./css-targets.ts"
import { pageScriptGuard, type PageScriptJob } from "./page-script.ts"
import { metafilePath, realPath } from "./paths.ts"
import { withChain } from "./transform-chain.ts"

const { file, rootDir, script, minify, pageScript } = JSON.parse(process.argv[2]!) as {
  file: string
  rootDir: string
  script: boolean
  minify: boolean
  /** Set for `?script`: the build starts from a module that wraps `file`, with the client's settings. */
  pageScript?: PageScriptJob
}
const preprocessed = !script && extname(file).toLowerCase() !== ".css"
const guard = pageScript && pageScriptGuard(pageScript)
const result = script
  ? await Bun.build({
      ...pageScript?.build,
      entrypoints: [pageScript?.entry ?? file],
      plugins: [...(guard ? [guard.plugin] : []), importsPlugin(rootDir)],
      target: "browser",
      format: "esm",
      splitting: false,
      minify,
      metafile: true,
      throw: false,
    })
  : await Bun.build({
      entrypoints: [file],
      plugins: withChain(
        [cssDirStep, cssRulesStep],
        [...(preprocessed ? await loadStylePlugins(rootDir) : []), importsPlugin(rootDir), preprocessorGuard()],
        { target: "client", dev: false, rootDir },
      ),
      minify: true,
      cssTarget: CSS_TARGET,
      metafile: true,
      throw: false,
    })
const entry = result.outputs.find((output) => output.path.endsWith(script ? ".js" : ".css"))
const errors = result.logs.filter((log) => log.level === "error").map((log) => log.message)
const wrapper = pageScript && realPath(pageScript.entry)
const inputs = Object.keys(result.metafile?.inputs ?? {})
  .map((input) => (pageScript ? metafilePath(input) : resolve(input)))
  .filter((input) => wrapper === undefined || realPath(input) !== wrapper)
if (guard && result.metafile) guard.inspect(result.metafile)
const refused = guard?.refused() ?? []
const map = pageScript && result.outputs.find((output) => output.path.endsWith(".js.map"))
console.log(
  JSON.stringify(
    refused.length
      ? { refused, inputs }
      : result.success && entry
        ? {
            text: script ? await entry.text() : restoreCssDir(await entry.text()),
            ...(map ? { map: await map.text() } : {}),
            inputs,
          }
        : { error: errors.join("\n") || "the build wrote no output" },
  ),
)

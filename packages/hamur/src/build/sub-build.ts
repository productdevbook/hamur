import { extname, resolve } from "node:path"
import { importsPlugin } from "./imports.ts"
import { preprocessorGuard } from "./assets.ts"
import { loadStylePlugins } from "./context.ts"
import { cssDirStep, restoreCssDir } from "./css-dir.ts"
import { cssRulesStep } from "./css-rules.ts"
import { withChain } from "./transform-chain.ts"

const { file, rootDir, script, minify } = JSON.parse(process.argv[2]!) as {
  file: string
  rootDir: string
  script: boolean
  minify: boolean
}
const preprocessed = !script && extname(file).toLowerCase() !== ".css"
const result = script
  ? await Bun.build({
      entrypoints: [file],
      plugins: [importsPlugin(rootDir)],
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
      metafile: true,
      throw: false,
    })
const entry = result.outputs.find((output) => output.path.endsWith(script ? ".js" : ".css"))
const errors = result.logs.filter((log) => log.level === "error").map((log) => log.message)
const inputs = Object.keys(result.metafile?.inputs ?? {}).map((input) => resolve(input))
console.log(
  JSON.stringify(
    result.success && entry
      ? { text: script ? await entry.text() : restoreCssDir(await entry.text()), inputs }
      : { error: errors.join("\n") || "the build wrote no output" },
  ),
)

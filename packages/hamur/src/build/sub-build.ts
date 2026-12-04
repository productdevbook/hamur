import { extname, resolve } from "node:path"
import { importsPlugin } from "./imports.ts"
import { preprocessorGuard } from "./assets.ts"
import { loadStylePlugins } from "./context.ts"
import { cssRulesStep } from "./css-rules.ts"
import { withChain } from "./transform-chain.ts"

const { file, rootDir } = JSON.parse(process.argv[2]!) as { file: string; rootDir: string }
const preprocessed = extname(file).toLowerCase() !== ".css"
const plugins = withChain(
  [cssRulesStep],
  [...(preprocessed ? await loadStylePlugins(rootDir) : []), importsPlugin(rootDir), preprocessorGuard()],
  { target: "client", dev: false, rootDir },
)
const result = await Bun.build({ entrypoints: [file], plugins, minify: true, metafile: true, throw: false })
const entry = result.outputs.find((output) => output.path.endsWith(".css"))
const errors = result.logs.filter((log) => log.level === "error").map((log) => log.message)
const inputs = Object.keys(result.metafile?.inputs ?? {}).map((input) => resolve(input))
console.log(
  JSON.stringify(
    result.success && entry
      ? { css: await entry.text(), inputs }
      : { error: errors.join("\n") || "the build wrote no output" },
  ),
)

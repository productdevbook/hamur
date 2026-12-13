import { readdirSync, readFileSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { DiagnosticError, diagnostic } from "hamur/kit"
import { diagnosticLine, optimizerOf } from "./optimize.ts"

const COMPONENT_FILE = /\.[jt]sx$/
const SKIPPED = /\.(?:test|spec)\.[jt]sx$|(?:^|[\\/])test[\\/]/
const QWIK_CALL = /\$[(<]/

/**
 * The `component$` files of `packageDir/src`, each compiled by the optimizer in `lib` mode with the `inline` strategy: the
 * form a Qwik library publishes as `*.qwik.mjs`, which an app's optimizer step splits again. `from` is where
 * `@qwik.dev/core` resolves. Keyed by the absolute path of the source.
 */
export async function compileLibrary(packageDir: string, from = packageDir): Promise<Map<string, string>> {
  const src = join(packageDir, "src")
  const sources = (readdirSync(src, { recursive: true }) as string[])
    .filter((name) => COMPONENT_FILE.test(name) && !SKIPPED.test(name))
    .sort()
    .map((name) => ({ file: join(src, name), code: readFileSync(join(src, name), "utf8") }))
    .filter(({ code }) => QWIK_CALL.test(code))
  const compiled = new Map<string, string>()
  if (!sources.length) return compiled
  const optimizer = await optimizerOf(from)
  for (const { file, code } of sources) {
    const path = relative(packageDir, file).split(sep).join("/")
    const output = await optimizer.transformModules({
      input: [{ path, code }],
      srcDir: packageDir,
      rootDir: packageDir,
      entryStrategy: { type: "inline" },
      mode: "lib",
      transpileTs: true,
      transpileJsx: true,
      explicitExtensions: true,
      preserveFilenames: true,
      minify: "simplify",
      sourceMaps: false,
    })
    const errors = output.diagnostics.filter((diagnostic) => diagnostic.category !== "warning")
    if (errors.length)
      throw new DiagnosticError(
        "HAMUR_E4703",
        diagnostic("HAMUR_E4703", { errors: errors.map(diagnosticLine).join("\n") }),
      )
    const modules = output.modules.filter((module) => module.segment === null)
    if (modules.length !== 1 || output.modules.length !== 1)
      throw new Error(
        `@hamur/adapter-qwik: the lib compile of ${path} emitted ${output.modules.length} modules, not one`,
      )
    compiled.set(file, modules[0]!.code)
  }
  return compiled
}

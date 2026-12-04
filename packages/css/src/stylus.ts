import { resolve } from "node:path"
import {
  fromImports,
  createMemo,
  dataOf,
  importFromRoot,
  located,
  missingCompiler,
  withData,
  type Compiled,
  type CompilerSetup,
} from "./shared.ts"
import { DiagnosticError } from "hamur/kit"

export type StylusSetup = CompilerSetup

interface StylusNode {
  string?: string
  val?: unknown
  first?: StylusNode
}

interface Evaluator {
  visitImport(imported: { path: StylusNode }): unknown
}

interface Renderer {
  set(name: string, value: unknown): Renderer
  options: { imports: string[]; _imports: Array<{ path: string }> }
  render(callback: (error: Error | null, css: string) => void): void
}

/** The part of the API of `stylus` that the module calls. */
interface StylusApi {
  (source: string): Renderer
  Evaluator: new (...args: never[]) => Evaluator
}

export const MISSING_STYLUS = missingCompiler("stylus")

const apiOf = (loaded: unknown): StylusApi => {
  const module = loaded as { default?: StylusApi }
  return typeof module.default === "function" ? module.default : (loaded as StylusApi)
}

const POSITION = /^(.+):(\d+):(\d+)\n[\s\S]*?\n\n([^\n]*)/

/** Stylus has no structured position: `Renderer.render` rewrites the message to `file:line:column`, the context, a blank line and the text. */
function positionOf(error: unknown) {
  const match =
    typeof (error as Error | undefined)?.message === "string" ? POSITION.exec((error as Error).message) : null
  return match ? { message: match[4]!, line: Number(match[2]), column: Number(match[3]), at: match[1]! } : undefined
}

/** Stylus through the app's own `stylus`, loaded on the first compile; kept and located as Sass's are. */
export function createStylus({ rootDir, options, load = (name) => importFromRoot(name, rootDir) }: StylusSetup) {
  let api: Promise<StylusApi> | undefined
  const compiler = () =>
    (api ??= (async () => {
      const loaded = await load("stylus")
      if (!loaded) throw new DiagnosticError("HAMUR_E5409", MISSING_STYLUS)
      return apiOf(loaded)
    })())
  const paths = (options.loadPaths ?? []).map((path) => resolve(rootDir, path))
  const memo = createMemo()

  return {
    /** Compiles `source`, the text of `file` (a `.styl` file, or the component a style block is in). */
    async compile(file: string, source: string): Promise<Compiled> {
      const data = await dataOf(options.additionalData, source, file)
      const kept = await memo.get(file, source, data)
      if (kept) return kept
      const stylus = await compiler()
      class ImportsEvaluator extends stylus.Evaluator {
        override visitImport(imported: { path: StylusNode }) {
          const spec = imported.path.first
          const found = typeof spec?.string === "string" ? fromImports(rootDir, spec.string) : undefined
          if (spec && found) {
            spec.string = found
            spec.val = found
          }
          return super.visitImport(imported)
        }
      }
      const renderer = stylus(withData(data, source))
        .set("filename", file)
        .set("paths", [...paths])
        .set("Evaluator", ImportsEvaluator)
        .set("_imports", [])
      const builtin = renderer.options.imports[0]
      let css: string
      try {
        css = await new Promise<string>((done, fail) =>
          renderer.render((error, output) => (error ? fail(error) : done(output))),
        )
      } catch (error) {
        const position = positionOf(error)
        throw position ? await located(rootDir, "stylus", file, source, data, position, error) : error
      }
      return memo.set(
        file,
        source,
        data,
        css,
        renderer.options._imports.map((node) => node.path).filter((path) => path !== builtin),
      )
    },
  }
}

export type StylusCompiler = ReturnType<typeof createStylus>

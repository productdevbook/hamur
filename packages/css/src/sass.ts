import { resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import {
  fromImports,
  createMemo,
  dataOf,
  importFromRoot,
  located,
  withData,
  type Compiled,
  type CompilerSetup,
} from "./shared.ts"
import { DiagnosticError, diagnostic } from "hamur/kit"

export type SassSyntax = "scss" | "indented"
export type SassSetup = CompilerSetup
export type { Compiled }
export { importFromRoot }

/** The part of the modern API of `sass` and `sass-embedded` that the module calls. */
interface SassApi {
  compileStringAsync(
    source: string,
    options: { url: URL; syntax: SassSyntax; style: "expanded"; loadPaths: string[]; importers: object[] },
  ): Promise<{ css: string; loadedUrls: URL[] }>
  NodePackageImporter?: new (entryPointDirectory?: string) => object
}

interface SassException {
  sassMessage: string
  span: { start: { line: number; column: number }; url?: URL }
}

export const MISSING_SASS = diagnostic("HAMUR_E5409", { packages: '"sass" or "sass-embedded"' })

const COMPILERS = ["sass-embedded", "sass"]

const apiOf = (loaded: unknown): SassApi => {
  const module = loaded as SassApi & { default?: SassApi }
  return typeof module.compileStringAsync === "function" ? module : module.default!
}

/** Sass names a module after its URL's last path segment, and `#app/styles/vars` has none (it is all fragment), so the compiled text carries `%23` for a leading `#`. */
const SPECIFIER_HASH = /(@(?:use|forward|import)\s+["'])#/g

const isSassException = (error: unknown): error is SassException =>
  typeof (error as SassException | undefined)?.sassMessage === "string" &&
  typeof (error as SassException).span?.start?.line === "number"

/**
 * Sass through the app's own compiler, loaded on the first compile. A result is kept per file and text with the
 * hash of `additionalData` and of each loaded file, so a compile whose inputs did not change returns it without the compiler.
 */
export function createSass({ rootDir, options, load = (name) => importFromRoot(name, rootDir) }: SassSetup) {
  let api: Promise<SassApi> | undefined
  const compiler = () =>
    (api ??= (async () => {
      for (const name of COMPILERS) {
        const loaded = await load(name)
        if (loaded) return apiOf(loaded)
      }
      throw new DiagnosticError("HAMUR_E5409", MISSING_SASS)
    })())
  const loadPaths = (options.loadPaths ?? []).map((path) => resolve(rootDir, path))
  const importsImporter = {
    findFileUrl(url: string): URL | null {
      const found = fromImports(rootDir, url.startsWith("%23") ? `#${url.slice(3)}` : url)
      return found ? pathToFileURL(found) : null
    },
  }
  const memo = createMemo()

  return {
    /** Compiles `source`, the text of `file` (a `.scss`/`.sass` file, or the component a style block is in). */
    async compile(file: string, source: string, syntax: SassSyntax): Promise<Compiled> {
      const data = await dataOf(options.additionalData, source, file)
      const kept = await memo.get(file, source, data)
      if (kept) return kept
      const sass = await compiler()
      let output: { css: string; loadedUrls: URL[] }
      try {
        output = await sass.compileStringAsync(withData(data, source).replace(SPECIFIER_HASH, "$1%23"), {
          url: pathToFileURL(file),
          syntax,
          style: "expanded",
          loadPaths,
          importers: [importsImporter, ...(sass.NodePackageImporter ? [new sass.NodePackageImporter(rootDir)] : [])],
        })
      } catch (error) {
        if (!isSassException(error)) throw error
        const { span, sassMessage } = error
        const at = span.url?.protocol === "file:" ? fileURLToPath(span.url) : file
        throw await located(
          rootDir,
          "sass",
          file,
          source,
          data,
          { message: sassMessage, line: span.start.line + 1, column: span.start.column + 1, at },
          error,
        )
      }
      return memo.set(
        file,
        source,
        data,
        output.css,
        output.loadedUrls.filter((url) => url.protocol === "file:").map((url) => fileURLToPath(url)),
      )
    },
  }
}

export type SassCompiler = ReturnType<typeof createSass>

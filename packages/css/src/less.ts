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

export type LessSetup = CompilerSetup

interface FileManager {
  supports(filename: string, currentDirectory: string): boolean
  loadFile(filename: string, currentDirectory: string, options: unknown, environment: unknown): Promise<unknown>
}

/** The part of the API of `less` that the module calls. */
interface LessApi {
  FileManager: new () => FileManager
  render(
    source: string,
    options: { filename: string; paths: string[]; plugins: object[] },
  ): Promise<{ css: string; imports: string[] }>
}

interface LessError {
  message: string
  line: number
  column: number
  filename?: string
}

export const MISSING_LESS = missingCompiler("less")

const apiOf = (loaded: unknown): LessApi => {
  const module = loaded as LessApi & { default?: LessApi }
  return typeof module.render === "function" ? module : module.default!
}

const isLessError = (error: unknown): error is LessError =>
  typeof (error as LessError | undefined)?.message === "string" &&
  typeof (error as LessError).line === "number" &&
  typeof (error as LessError).column === "number"

/** Less through the app's own `less`, loaded on the first compile; kept and located as Sass's are. */
export function createLess({ rootDir, options, load = (name) => importFromRoot(name, rootDir) }: LessSetup) {
  let api: Promise<LessApi> | undefined
  const compiler = () =>
    (api ??= (async () => {
      const loaded = await load("less")
      if (!loaded) throw new DiagnosticError("HAMUR_E5409", MISSING_LESS)
      return apiOf(loaded)
    })())
  const paths = (options.loadPaths ?? []).map((path) => resolve(rootDir, path))
  const importsPlugin = {
    install(less: LessApi, plugins: { addFileManager(manager: FileManager): void }) {
      class ImportsFileManager extends less.FileManager {
        override supports(filename: string): boolean {
          return fromImports(rootDir, filename) !== undefined
        }
        override loadFile(filename: string, currentDirectory: string, loadOptions: unknown, environment: unknown) {
          return super.loadFile(fromImports(rootDir, filename) ?? filename, currentDirectory, loadOptions, environment)
        }
      }
      plugins.addFileManager(new ImportsFileManager())
    },
  }
  const memo = createMemo()

  return {
    /** Compiles `source`, the text of `file` (a `.less` file, or the component a style block is in). */
    async compile(file: string, source: string): Promise<Compiled> {
      const data = await dataOf(options.additionalData, source, file)
      const kept = await memo.get(file, source, data)
      if (kept) return kept
      const less = await compiler()
      let output: { css: string; imports: string[] }
      try {
        output = await less.render(withData(data, source), { filename: file, paths, plugins: [importsPlugin] })
      } catch (error) {
        if (!isLessError(error)) throw error
        const position = { message: error.message, line: error.line, column: error.column + 1, at: error.filename }
        throw await located(rootDir, "less", file, source, data, position, error)
      }
      return memo.set(file, source, data, output.css, output.imports)
    },
  }
}

export type LessCompiler = ReturnType<typeof createLess>

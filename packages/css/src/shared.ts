import { readFileSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { isAbsolute, join, relative, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { DiagnosticError } from "hamur/kit"
import type { StyleData } from "./types.ts"
import { HAMUR_E5409 } from "./diagnostics/HAMUR_E5409.ts"

export interface Compiled {
  code: string
  /** The files the compiler read besides the one compiled. */
  dependencies: string[]
}

export interface CompilerSetup {
  rootDir: string
  options: { additionalData?: StyleData; loadPaths?: string[] }
  /** Imports a package from the app root, `undefined` when it is not installed. */
  load?: (name: string) => Promise<unknown>
}

export async function importFromRoot(name: string, rootDir: string): Promise<unknown> {
  let file: string
  try {
    file = Bun.resolveSync(name, rootDir)
  } catch {
    return undefined
  }
  return import(pathToFileURL(file).href)
}

export const missingCompilerError = (packages: string, options?: ErrorOptions & { at?: string }): DiagnosticError =>
  new DiagnosticError(HAMUR_E5409, { packages }, options)

export const missingCompiler = (name: string): string => missingCompilerError(JSON.stringify(name)).text

export function shownPath(rootDir: string, file: string): string {
  const path = relative(rootDir, file)
  return path === "" || path.startsWith("..") || isAbsolute(path) ? file : path.split("\\").join("/")
}

export const lines = (text: string) => text.split(/\r?\n/)

/** `file:line:column: message`, then the source line and a caret under the column. */
export function frame(place: string, line: number, column: number, message: string, text: string | undefined): string {
  const head = `${place}:${line}:${column}: ${message}`
  if (text === undefined) return head
  const gutter = String(line)
  const pad = [...text.slice(0, Math.max(0, column - 1))].map((char) => (char === "\t" ? "\t" : " ")).join("")
  return [head, `  ${gutter} | ${text}`, `  ${" ".repeat(gutter.length)} | ${pad}^`].join("\n")
}

/** Where a compiler said its error is: 1-based line and column, in the text it was given, in `at` when it is another file. */
export interface Position {
  message: string
  line: number
  column: number
  at?: string
}

/** The error of `position`: in an imported file at its own line, in `additionalData` named as such, else at the file's line with the data's lines subtracted. */
export async function located(
  rootDir: string,
  language: string,
  file: string,
  source: string,
  data: string,
  position: Position,
  cause: unknown,
): Promise<Error> {
  const { message, column } = position
  let { line } = position
  const at = position.at ?? file
  if (at !== file) {
    const text = await readFile(at, "utf8").catch(() => undefined)
    return new Error(
      frame(shownPath(rootDir, at), line, column, message, text === undefined ? undefined : lines(text)[line - 1]),
      { cause },
    )
  }
  const dataLines = data ? lines(data).length : 0
  if (line <= dataLines)
    return new Error(frame(`cssCompilers.${language}.additionalData`, line, column, message, lines(data)[line - 1]), {
      cause,
    })
  line -= dataLines
  return new Error(frame(shownPath(rootDir, file), line, column, message, lines(source)[line - 1]), { cause })
}

export const dataOf = async (additionalData: StyleData | undefined, source: string, file: string): Promise<string> =>
  typeof additionalData === "function" ? additionalData(source, file) : (additionalData ?? "")

export const withData = (data: string, source: string): string => (data ? `${data}\n${source}` : source)

/** A `#…` specifier through the `imports` of the app's `package.json`: the exact key, else the `*` key with the longest prefix, to a `./` target. */
export function fromImports(rootDir: string, spec: string): string | undefined {
  if (!spec.startsWith("#")) return undefined
  let imports: Record<string, unknown>
  try {
    imports =
      (JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8")) as { imports?: Record<string, unknown> })
        .imports ?? {}
  } catch {
    return undefined
  }
  const key = Object.hasOwn(imports, spec)
    ? spec
    : Object.keys(imports)
        .filter((name) => {
          const [prefix, suffix, ...more] = name.split("*")
          return (
            suffix !== undefined &&
            !more.length &&
            spec.length >= name.length &&
            spec.startsWith(prefix!) &&
            spec.endsWith(suffix)
          )
        })
        .sort((a, b) => b.indexOf("*") - a.indexOf("*"))[0]
  const target = key === undefined ? undefined : imports[key]
  if (key === undefined || typeof target !== "string" || !target.startsWith("./")) return undefined
  const star = key.indexOf("*")
  return resolve(
    rootDir,
    star === -1 ? target : target.replaceAll("*", spec.slice(star, spec.length - (key.length - star - 1))),
  )
}

/** A result kept per file and text with the hash of `additionalData` and of each file the compile read, so a compile whose inputs did not change returns it without the compiler. */
export function createMemo() {
  const memo = new Map<string, { data: number | bigint; loaded: Array<[string, number | bigint]>; result: Compiled }>()
  const key = (file: string, source: string) => `${file}\0${Bun.hash(source)}`
  const unchanged = async (loaded: Array<[string, number | bigint]>) => {
    for (const [file, hash] of loaded) {
      const text = await readFile(file, "utf8").catch(() => undefined)
      if (text === undefined || Bun.hash(text) !== hash) return false
    }
    return true
  }
  return {
    async get(file: string, source: string, data: string): Promise<Compiled | undefined> {
      const kept = memo.get(key(file, source))
      return kept && kept.data === Bun.hash(data) && (await unchanged(kept.loaded)) ? kept.result : undefined
    },
    async set(file: string, source: string, data: string, code: string, read: string[]): Promise<Compiled> {
      const dependencies = [...new Set(read)].filter((path) => path !== file)
      const loaded: Array<[string, number | bigint]> = []
      for (const path of dependencies) loaded.push([path, Bun.hash(await readFile(path, "utf8"))])
      const result = { code, dependencies }
      memo.set(key(file, source), { data: Bun.hash(data), loaded, result })
      return result
    },
  }
}

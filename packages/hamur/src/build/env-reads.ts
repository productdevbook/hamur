import { join } from "node:path"
import { shownPath } from "../config/errors.ts"
import { fromRealPath, metafilePath, realPath } from "./paths.ts"
import type { ChainStep } from "./transform-chain.ts"

export interface EnvRead {
  file: string
  line: number
  column: number
  name: string
}

const READ = /\bprocess\.env(?:\.([A-Za-z_$][\w$]*)|\[\s*(["'])( +)\2\s*\])/g
const KEY = /^[^"'\\\n]+$/
const TYPEOF_PROCESS = /typeof\s+process\b/
const SERVER_BRANCH = /(?<!!\s*)import\.meta\.server\b/

/** `source` with comments and the text of strings and templates blanked, same length; a `${…}` expression of a template stays. */
function mask(source: string): string {
  const out = source.split("")
  const length = source.length
  const blankRange = (from: number, to: number) => {
    for (let at = from; at < Math.min(to, length); at++) if (out[at] !== "\n") out[at] = " "
  }
  const expressions: number[] = []
  let i = 0
  const template = () => {
    const start = i
    while (i < length) {
      const char = source[i]
      if (char === "\\") i += 2
      else if (char === "`") {
        blankRange(start, i)
        i++
        return
      } else if (char === "$" && source[i + 1] === "{") {
        blankRange(start, i)
        expressions.push(0)
        i += 2
        return
      } else i++
    }
    blankRange(start, length)
  }
  while (i < length) {
    const char = source[i]!
    const next = source[i + 1]
    if (char === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2)
      const stop = end === -1 ? length : end + 2
      blankRange(i, stop)
      i = stop
    } else if (char === "/" && next === "/" && source[i - 1] !== "\\") {
      const end = source.indexOf("\n", i)
      const stop = end === -1 ? length : end
      blankRange(i, stop)
      i = stop
    } else if (char === '"' || char === "'") {
      let end = i + 1
      while (end < length && source[end] !== char && source[end] !== "\n") end += source[end] === "\\" ? 2 : 1
      blankRange(i + 1, end)
      i = source[end] === char ? end + 1 : end
    } else if (char === "`") {
      i++
      template()
    } else if (char === "{" && expressions.length > 0) {
      expressions[expressions.length - 1]!++
      i++
    } else if (char === "}" && expressions.length > 0) {
      if (expressions[expressions.length - 1] === 0) {
        expressions.pop()
        i++
        template()
      } else {
        expressions[expressions.length - 1]!--
        i++
      }
    } else i++
  }
  return out.join("")
}

function boundaryBefore(source: string, index: number): number {
  return (
    Math.max(
      source.lastIndexOf(";", index - 1),
      source.lastIndexOf("{", index - 1),
      source.lastIndexOf("}", index - 1),
    ) + 1
  )
}

/** Whether `process` at `at` is the global, not a property of another object. */
function globalProcess(text: string, at: number): boolean {
  const before = text.slice(0, at).trimEnd()
  return !before.endsWith(".") || before.endsWith("...") || /\bglobalThis\s*\??\.$/.test(before)
}

/** True when the statement holding `index`, or the head of a block around it, tests `typeof process` (and, with `server`, `import.meta.server`). */
function guarded(source: string, index: number, server: boolean): boolean {
  const test = (text: string) => TYPEOF_PROCESS.test(text) || (server && SERVER_BRANCH.test(text))
  if (test(source.slice(boundaryBefore(source, index), index))) return true
  let depth = 0
  for (let at = index - 1; at >= 0; at--) {
    const char = source[at]
    if (char === "}") depth++
    else if (char === "{") {
      if (depth > 0) depth--
      else if (test(source.slice(boundaryBefore(source, at), at))) return true
    }
  }
  return false
}

/** Every `process.env.<NAME>` and `process.env["<NAME>"]` read in `source` other than `NODE_ENV`, with its 1-based line and column; `server` also treats an `import.meta.server` branch as guarded. */
export function scanEnvReads(source: string, options: { server?: boolean } = {}): Omit<EnvRead, "file">[] {
  const text = mask(source)
  const reads: Omit<EnvRead, "file">[] = []
  for (const found of text.matchAll(READ)) {
    const open = found[2] === undefined ? -1 : found.index + found[0].indexOf(found[2], "process.env".length)
    const name = open === -1 ? found[1]! : source.slice(open + 1, open + 1 + found[3]!.length)
    if (open !== -1 && !KEY.test(name)) continue
    if (name === "NODE_ENV" || !globalProcess(text, found.index)) continue
    if (guarded(text, found.index, options.server ?? false)) continue
    const before = text.slice(0, found.index)
    const lineStart = before.lastIndexOf("\n") + 1
    reads.push({ name, line: before.split("\n").length, column: found.index - lineStart + 1 })
  }
  return reads
}

export function envReadMessage(rootDir: string, read: EnvRead): string {
  const access = /^[A-Za-z_$][\w$]*$/.test(read.name)
    ? `process.env.${read.name}`
    : `process.env[${JSON.stringify(read.name)}]`
  return `${shownPath(rootDir, fromRealPath([rootDir])(read.file))}:${read.line}:${read.column}: ${access} reaches the client bundle; use useRuntimeConfig().public, import.meta.env or #hamur/env/public`
}

/** An input the scan reads: an app or layer file, not a package under `node_modules` and not a `namespace:` module such as Hamur's virtual ones. */
export function sourceFile(input: string): string | undefined {
  if (/^[\w-]+:/.test(input) && !/^(?:\/|[A-Za-z]:[\\/])/.test(input)) return undefined
  const file = realPath(metafilePath(input))
  return file.split(/[\\/]/).includes("node_modules") ? undefined : file
}

/**
 * The reads of `process.env.<NAME>` that the client build left in its output. A read counts when the chunk holding
 * its input still contains the same read after minify and `define`.
 */
export async function findEnvReads(
  metafile: Bun.BuildMetafile,
  options: { rootDir: string; outdir: string },
): Promise<EnvRead[]> {
  const chunks = new Map<string, string[]>()
  for (const [path, output] of Object.entries(metafile.outputs)) {
    if (!path.endsWith(".js")) continue
    const text = await Bun.file(join(options.outdir, path)).text()
    if (!text.includes("process.env")) continue
    for (const input of Object.keys(output.inputs)) {
      const texts = chunks.get(input)
      if (texts) texts.push(text)
      else chunks.set(input, [text])
    }
  }
  return readsLeftIn(chunks)
}

/** The reads of `process.env.<NAME>` in the source files of `inputs` that `text`, the one file built from them, still holds. */
export const leftEnvReads = async (inputs: Iterable<string>, text: string): Promise<EnvRead[]> =>
  text.includes("process.env") ? readsLeftIn([...inputs].map((input) => [input, [text]])) : []

function holdsRead(text: string, form: string): boolean {
  for (let at = text.indexOf(form); at !== -1; at = text.indexOf(form, at + 1)) if (globalProcess(text, at)) return true
  return false
}

/** `built` holds each input with the texts it was built into. */
async function readsLeftIn(built: Iterable<readonly [input: string, texts: readonly string[]]>): Promise<EnvRead[]> {
  const reads: EnvRead[] = []
  for (const [input, texts] of built) {
    const file = sourceFile(input)
    if (!file) continue
    const source = await Bun.file(file)
      .text()
      .catch(() => undefined)
    if (source === undefined) continue
    for (const read of scanEnvReads(source)) {
      const forms = [`process.env.${read.name}`, `process.env["${read.name}"]`, `process.env['${read.name}']`]
      if (texts.some((text) => forms.some((form) => holdsRead(text, form)))) reads.push({ file, ...read })
    }
  }
  return reads.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column)
}

const SOURCE = /\.(?:[cm]?[jt]sx?|vue|svelte)$/

/** Dev: the same scan on the source of each app file the client bundler loads, as a chain check; one warning per location per process. */
export function envReadsStep(rootDir: string, warn: (message: string) => void): ChainStep {
  const warned = new Set<string>()
  return {
    name: "hamur:env-reads",
    check: true,
    files: SOURCE,
    sees: (path, namespace) =>
      namespace === "file" && SOURCE.test(path) && !path.split(/[\\/]/).includes("node_modules"),
    code: /\bprocess\.env\b/,
    transform(_code, { path, source }) {
      for (const read of scanEnvReads(source!, { server: true })) {
        const message = envReadMessage(rootDir, { file: path, ...read })
        if (warned.has(message)) continue
        warned.add(message)
        warn(message)
      }
      return undefined
    },
  }
}

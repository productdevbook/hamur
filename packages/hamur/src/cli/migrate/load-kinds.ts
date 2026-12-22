import { mask, parseImports } from "../../build/source-scan.ts"
import { SCRIPT_FILE } from "../../scan/pages.ts"
import {
  awaitsOf,
  functionOf,
  nestedFunctions,
  operandEnd,
  parseLoadFile,
  returnsOf,
  type LoadFile,
  type Span,
  type Statement,
} from "./load-file.ts"

/** The app's files as the plan has them so far, and where a specifier leads. */
export interface AppFiles {
  text(path: string): string | undefined
  /** The path of the app's own file a specifier names; `undefined` for a package and for one that is not found. */
  resolve(from: string, specifier: string): string | undefined
  /** The door, `server/index.ts`. */
  door: string
}

/** Whether a call gives a promise; `unknown` when the text does not say. */
export type CallKind = "sync" | "promise" | "unknown"

const APP_SYNC = new Set([
  "createError",
  "forbidden",
  "notFound",
  "permanentRedirect",
  "redirect",
  "rewrite",
  "unauthorized",
])
const KEYWORDS = new Set(
  "if for while switch catch function return await typeof void new throw async delete in of do else yield super".split(
    " ",
  ),
)
/** Methods of an array, a string, a map and a set, which give no promise of their own. */
const PLAIN_METHODS = new Set(
  "at concat endsWith entries every filter find findIndex findLast flat flatMap forEach get has includes indexOf join keys map padStart reduce replace replaceAll slice some sort split startsWith toFixed toLowerCase toReversed toSorted toString toUpperCase trim values".split(
    " ",
  ),
)
const MAYBE_ASYNC = /(?<![\w$.])(?:async|await|Promise)(?![\w$])|(?<![\w$.])import\s*\(|\.\s*then\s*\(/
const DEPTH = 6

const named = (name: string): string => name.replaceAll("$", "\\$")

export const isDoor = (files: AppFiles, from: string, specifier: string): boolean =>
  specifier === "#server" || files.resolve(from, specifier) === files.door

/** Whether calling what `path` exports as `name` gives a promise. */
function exportKind(files: AppFiles, path: string, name: string, depth: number): CallKind {
  const source = SCRIPT_FILE.test(path) && depth < DEPTH ? files.text(path) : undefined
  if (source === undefined) return "unknown"
  let file: LoadFile
  try {
    file = parseLoadFile(path, source)
  } catch {
    return "unknown"
  }
  const own = file.statements.find((statement) => statement.exported && statement.name === name)
  if (own) return statementKind(files, file, own, depth)
  for (const found of file.masked.matchAll(/(?<![\w$.])export\s*\{([^}]*)\}\s*(from\s*["'])?/g))
    for (const part of found[1]!.split(",")) {
      const [local, exported = local] = part.trim().split(/\s+as\s+/)
      if (exported !== name) continue
      if (found[2] === undefined) return callKind(files, file, local!, { start: 0, end: 0 }, depth + 1)
      const from = found.index + found[0].length
      const target = files.resolve(path, source.slice(from, file.masked.indexOf(found[0].at(-1)!, from)))
      return target === undefined ? "unknown" : exportKind(files, target, local!, depth + 1)
    }
  return "unknown"
}

function statementKind(files: AppFiles, file: LoadFile, statement: Statement, depth: number): CallKind {
  const { masked } = file
  let found
  try {
    found = functionOf(masked, statement)
  } catch {
    return "unknown"
  }
  if (!found) return "unknown"
  if (found.async) return "promise"
  if (found.returns)
    return /Promise|Async/.test(masked.slice(found.returns.start, found.returns.end)) ? "promise" : "sync"
  const body = masked.slice(found.body.start, found.body.end)
  if (MAYBE_ASYNC.test(body)) return "unknown"
  for (const { 1: name } of body.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*(?:<[^()]*>)?\s*\(/g))
    if (!KEYWORDS.has(name!) && callKind(files, file, name!, found.body, depth + 1) !== "sync") return "unknown"
  return "sync"
}

/** Whether a call of `name` in `file` gives a promise; `body` is the function the call is in. */
export function callKind(files: AppFiles, file: LoadFile, name: string, body: Span, depth = 0): CallKind {
  if (depth > DEPTH) return "unknown"
  const text = file.masked.slice(body.start, body.end)
  const local = new RegExp(`(?<![\\w$.])(?:const|let|var)\\s+${named(name)}\\s*(?::[^=]+)?=\\s*`).exec(text)
  if (local) {
    const from = local.index + local[0].length
    const [own] = nestedFunctions(text, { start: from, end: text.length })
    const code = own ? text.slice(from, own.end) : ""
    return !own ? "unknown" : MAYBE_ASYNC.test(code) ? "promise" : "sync"
  }
  if (new RegExp(`(?<![\\w$.])(?:const|let|var)\\s*[{[][^=]*(?<![\\w$])${named(name)}(?![\\w$])[^=]*=`).test(text))
    return "unknown"
  const statement = file.statements.find((entry) => entry.kind !== "import" && entry.name === name)
  if (statement) return statementKind(files, file, statement, depth)
  for (const { specifier, bindings } of file.imports) {
    const binding = bindings.find((entry) => entry.local === name)
    if (!binding) continue
    if (isDoor(files, file.path, specifier)) return "promise"
    if (specifier === "hamur/app") return APP_SYNC.has(binding.imported) ? "sync" : "unknown"
    const target = files.resolve(file.path, specifier)
    return target === undefined || binding.kind !== "named"
      ? "unknown"
      : exportKind(files, target, binding.imported, depth + 1)
  }
  return name === "fetch" ? "promise" : "sync"
}

export interface Pending extends Span {
  /** The text does not say that it is a promise. */
  unsure: boolean
}

/** The calls of the span whose promise nothing awaits, outermost first. */
export function pendingOf(files: AppFiles, file: LoadFile, span: Span, body: Span): Pending[] {
  const { masked } = file
  const awaited = awaitsOf(masked, span)
  const found: Pending[] = []
  const add = (start: number, unsure: boolean) => found.push({ start, end: operandEnd(masked, start), unsure })
  const text = masked.slice(span.start, span.end)
  for (const { index } of text.matchAll(/(?<![\w$.])(?:new\s+Promise|Promise\s*\.\s*\w+\s*(?=[(<])|import\s*(?=\())/g))
    add(span.start + index, false)
  for (const { start, async } of nestedFunctions(masked, span))
    if (async) found.push({ start, end: start + 1, unsure: false })
  for (const { index, 1: name, 2: method } of text.matchAll(
    /(?<![\w$.#])([A-Za-z_$][\w$]*)(?:\s*\??\.\s*([\w$]+))?\s*(?:<[^()]*>)?\s*(?:\?\.)?\(/g,
  )) {
    if (KEYWORDS.has(name!) || name === "Promise" || /(?<![\w$.])(?:new|function)\s+$/.test(text.slice(0, index)))
      continue
    if (method === undefined) {
      const kind = callKind(files, file, name!, body)
      if (kind !== "sync") add(span.start + index, kind === "unknown")
    } else if (
      !PLAIN_METHODS.has(method) &&
      file.imports.some(({ bindings }) => bindings.some(({ local }) => local === name))
    )
      add(span.start + index, true)
  }
  for (const { index } of text.matchAll(/\.\s*(?:then|catch|finally)\s*\(/g)) {
    const at = span.start + index
    if (!found.some(({ start, end }) => at >= start && at < end)) found.push({ start: at, end: at + 1, unsure: true })
  }
  const free = found
    .filter(({ start }) => !awaited.some((range) => start >= range.start && start < range.end))
    .sort((a, b) => a.start - b.start || b.end - a.end)
  const outer: Pending[] = []
  for (const entry of free)
    if (!outer.some(({ start, end }) => entry.start >= start && entry.start < end)) outer.push(entry)
  return outer
}

/** The values the load gives back: that of its expression, or of each `return` of its own. */
export const resultsOf = ({ masked, load }: LoadFile): Span[] =>
  load!.block ? returnsOf(masked, load!.body).map(({ value }) => value) : [load!.body]

const SFC_FILE = /\.(?:vue|svelte)$/

/** What a file imports, with the specifiers of its `export … from` lines. */
export function specifiersOf(path: string, source: string): string[] {
  const jsx = !/\.[cm]?ts$/.test(path)
  const code = SFC_FILE.test(path)
    ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script/g)].map((found) => found[1]!)
    : SCRIPT_FILE.test(path)
      ? [source]
      : []
  return code.flatMap((text) => {
    const masked = mask(text, { jsx })
    return [
      ...parseImports(text, masked).flatMap(({ typeOnly, specifier }) => (typeOnly ? [] : [specifier])),
      ...[
        ...masked.matchAll(
          /(?<![\w$.])(?:export\s*(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*|import\s*\(\s*)(["'])/g,
        ),
      ].map((found) => {
        const from = found.index + found[0].length
        return text.slice(from, masked.indexOf(found[1]!, from))
      }),
    ]
  })
}

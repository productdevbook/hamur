import { closing, jsxOf, mask, members, parseImports, scriptBlocks } from "../build/source-scan.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { ReadWait } from "../shared/page-reads.ts"
import { isMarkdownPage, isMdxPage, mdxExportNames } from "./markdown-pages.ts"
import { exportScanner, literalOf, literalStart, metaEntries, skipLiteral, transpiledScripts } from "./page-meta.ts"
import { SCRIPT_FILE, ScanError } from "./pages.ts"

/** One entry of a file's `reads` literal. */
export interface ScannedRead {
  /** What the file calls the function. */
  fn: string
  /** The import that gives it; absent for a function of the file itself. */
  from?: { specifier: string; imported: string }
  /** The input, each `param()` and `searchParam()` as what the call returns; absent when there is none. */
  input?: unknown
  lazy?: true
  /** The names the input gives `param()`, as written. */
  params: string[]
  /** The input takes a `searchParam()`. */
  search: boolean
  /** `<file>:<line>`, or the file alone when the line was not found. */
  at: string
}

export type ScannedReads = Record<string, ScannedRead>

const q = JSON.stringify
const HELPERS = ["read", "param", "searchParam"] as const
type Helper = (typeof HELPERS)[number]
const SFC = /\.(?:vue|svelte)$/
const RE_EXPORT = /(?<![\w$.])export\s*(\*|\{[^}]*\})\s*from\s*(["'])/g
const EXPORT_ALL = /^export\s*\*\s*from\b/m
/** A specifier of the app's own files: relative, absolute, an alias, or a name of `imports`. */
const OWN_SPECIFIER = /^[.~#/]|^@\//
const NAME = /[\p{ID_Start}_$][\p{ID_Continue}$]*/uy
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y
const VOID = /void 0(?![\w$])/y
const IN_PLACE = /^(?:async\b|function\b|class\b|\(|[\w$]+\s*=>)/
const KEYWORD = /^(?:await|new|typeof|void)\b/
const MEMBER = /^([\w$]+)(?:\.[\w$]+)*\.([\w$]+)$/
const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", "0": "\0", "\n": "" }
const ESCAPED = /\\(?:x([0-9a-fA-F]{2})|u([0-9a-fA-F]{4})|u\{([0-9a-fA-F]{1,6})\})/y
/** Keys an input may not write: two are how a record writes a source, the third sets a prototype. */
const RESERVED_KEYS = ["~p", "~s", "__proto__"]

interface Token {
  value: string
  end: number
}

function match(pattern: RegExp, code: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at
  return pattern.exec(code)
}

/** The index after the whitespace and comments at `at`: an enum member is printed as its value and a comment with its name. */
function skip(code: string, at: number): number {
  for (;;) {
    while (at < code.length && /\s/.test(code[at]!)) at++
    if (!code.startsWith("/*", at) && !code.startsWith("//", at)) return at
    at = skipLiteral(code, at)
  }
}

function nameAt(code: string, at: number): Token | undefined {
  const value = match(NAME, code, at)?.[0]
  return value === undefined ? undefined : { value, end: at + value.length }
}

/** The string or template without `${…}` at `at`; the transpiler prints a string that holds a newline as a template. */
function textAt(code: string, at: number): Token | undefined {
  const quote = code[at]
  if (quote !== '"' && quote !== "'" && quote !== "`") return undefined
  const end = skipLiteral(code, at)
  if (end - at < 2 || code[end - 1] !== quote) return undefined
  let value = ""
  for (let i = at + 1; i < end - 1;) {
    const char = code[i]!
    if (quote === "`" && char === "$" && code[i + 1] === "{") return undefined
    if (char !== "\\") {
      value += char
      i++
      continue
    }
    const coded = match(ESCAPED, code, i)
    if (coded) {
      value += String.fromCodePoint(Number.parseInt(coded[1] ?? coded[2] ?? coded[3]!, 16))
      i += coded[0].length
      continue
    }
    const next = code[i + 1]!
    if (/[1-9xu]/.test(next) || (next === "0" && /\d/.test(code[i + 2]!))) return undefined
    value += ESCAPES[next] ?? next
    i += 2
  }
  return { value, end }
}

/** The end of the expression at `at`: the `,`, `;` or closing bracket after it. */
function expressionEnd(code: string, at: number): number {
  let depth = 0
  while (at < code.length) {
    const end = skipLiteral(code, at)
    if (end !== at) {
      at = end
      continue
    }
    const char = code[at]!
    if ("{[(".includes(char)) depth++
    else if ("}])".includes(char)) {
      if (depth === 0) return at
      depth--
    } else if (depth === 0 && (char === "," || char === ";")) return at
    at++
  }
  return at
}

function expression(code: string, at: number): string {
  const text = code.slice(at, expressionEnd(code, at)).replace(/\s+/g, " ").trim()
  return text.length > 60 ? `${text.slice(0, 59)}…` : text || "nothing"
}

interface Sources {
  params: string[]
  search: boolean
}

type Value = { value: unknown; end: number; held?: undefined } | { held: number; path: string[] }

/** The input at `at`: literals, `undefined` and the two source calls; else where the value that is none of them stands. */
function valueAt(code: string, start: number, path: string[], helpers: Map<string, Helper>, sources: Sources): Value {
  const at = skip(code, start)
  const held = { held: at, path }
  const ending = (value: unknown, end: number): Value => {
    const next = skip(code, end)
    return ",)]}".includes(code[next] ?? ";") ? { value, end: next } : held
  }
  const text = textAt(code, at)
  if (text) return ending(text.value, text.end)
  const number = match(NUMBER, code, at)?.[0]
  if (number) return ending(Number(number), at + number.length)
  const nothing = match(VOID, code, at)?.[0]
  if (nothing) return ending(undefined, at + nothing.length)
  const name = nameAt(code, at)
  if (name) {
    if (name.value === "true" || name.value === "false") return ending(name.value === "true", name.end)
    if (name.value === "null") return ending(null, name.end)
    if (name.value === "undefined") return ending(undefined, name.end)
    const helper = helpers.get(name.value)
    const open = skip(code, name.end)
    if (helper === undefined || helper === "read" || code[open] !== "(") return held
    const argument = textAt(code, skip(code, open + 1))
    const close = argument && skip(code, argument.end)
    if (!argument || code[close!] !== ")") return held
    if (helper === "param") sources.params.push(argument.value)
    else sources.search = true
    return ending({ [helper === "param" ? "~p" : "~s"]: argument.value }, close! + 1)
  }
  if (code[at] === "[") {
    const list: unknown[] = []
    let next = skip(code, at + 1)
    while (code[next] !== "]") {
      const here = [...path, String(list.length)]
      const item = valueAt(code, next, here, helpers, sources)
      if (item.held !== undefined) return item
      // JSON has no undefined in a list: the record would hold null there.
      if (item.value === undefined) return { held: next, path: here }
      list.push(item.value)
      next = code[item.end] === "," ? skip(code, item.end + 1) : item.end
    }
    return ending(list, next + 1)
  }
  if (code[at] !== "{") return held
  const object: Record<string, unknown> = {}
  let next = skip(code, at + 1)
  while (code[next] !== "}") {
    const digits = match(NUMBER, code, next)?.[0]
    const key =
      textAt(code, next) ??
      nameAt(code, next) ??
      (digits === undefined ? undefined : { value: String(Number(digits)), end: next + digits.length })
    if (!key || RESERVED_KEYS.includes(key.value)) return { held: next, path }
    const here = [...path, key.value]
    const colon = skip(code, key.end)
    if (code[colon] !== ":") return { held: next, path: here }
    const item = valueAt(code, colon + 1, here, helpers, sources)
    if (item.held !== undefined) return item
    if (item.value !== undefined) object[key.value] = item.value
    next = code[item.end] === "," ? skip(code, item.end + 1) : item.end
  }
  return ending(object, next + 1)
}

interface Block {
  /** Where the block starts in the file. */
  start: number
  text: string
  masked: string
}

function blocksOf(file: string, source: string): Block[] {
  if (!SFC.test(file)) return [{ start: 0, text: source, masked: mask(source, { jsx: jsxOf(file) }) }]
  return scriptBlocks(source).map(({ start, end, lang }) => {
    const text = source.slice(start, end)
    return { start, text, masked: mask(text, { jsx: lang === "tsx" || lang === "jsx" }) }
  })
}

const lineOf = (source: string, offset: number): number => source.slice(0, offset).split("\n").length

/** The line of the `reads` export and of each of its keys, looked up in the source as written: the transpiled text has no lines. */
function linesOf(source: string, blocks: Block[]): { statement?: number; keys: Map<string, number> } {
  const keys = new Map<string, number>()
  for (const { start, text, masked } of blocks) {
    const found = /\bexport\s+(?:[a-z]+\s+)+reads\b|\bexport\s*\{[^}]*?\breads\b/.exec(masked)
    if (!found) continue
    const equals = masked.indexOf("=", found.index)
    const open = equals === -1 ? -1 : masked.indexOf("{", equals)
    const close = open === -1 ? -1 : closing(masked, open)
    if (close !== -1)
      for (const part of members(masked, open, close)) {
        const at = part.start + masked.slice(part.start, part.end).search(/\S/)
        const key = textAt(text, at) ?? nameAt(text, at)
        if (key) keys.set(key.value, lineOf(source, start + at))
      }
    return { statement: lineOf(source, start + found.index), keys }
  }
  return { keys }
}

const refused = (file: string, found: string, fix: string): ScanError =>
  new ScanError("HAMUR_E1498", diagnostic("HAMUR_E1498", { file, found, fix }))

const unreadable = (file: string, found: string, fix: string): ScanError => refused(`${file}:`, found, fix)

const place = (shown: string, line: number | undefined): string => (line === undefined ? shown : `${shown}:${line}`)

function checkReExports(source: string, blocks: Block[], shown: string): void {
  for (const { start, text, masked } of blocks)
    for (const found of masked.matchAll(RE_EXPORT)) {
      const list = found[1]!
      const names = list
        .slice(1, -1)
        .split(",")
        .map((name) => name.trim())
        .filter((name) => !name.startsWith("type "))
        .map((name) => name.split(/\s+as\s+/).at(-1))
      if (list !== "*" && !names.includes("reads")) continue
      const quote = found.index + found[0].length - 1
      const specifier = text.slice(quote + 1, masked.indexOf(found[2]!, quote + 1))
      throw refused(
        place(shown, lineOf(source, start + found.index)),
        `re-exports from ${q(specifier)}`,
        "import the component and write reads in this file",
      )
    }
}

interface Imported {
  specifier: string
  imported: string
  namespace: boolean
}

function importsOf(blocks: Block[]): Map<string, Imported> {
  const imports = new Map<string, Imported>()
  for (const { text, masked } of blocks)
    for (const { specifier, bindings } of parseImports(text, masked))
      for (const { imported, local, kind, typeOnly } of bindings)
        if (!typeOnly) imports.set(local, { specifier, imported, namespace: kind === "namespace" })
  return imports
}

function helpersOf(imports: Map<string, Imported>): Map<string, Helper> {
  const helpers = new Map<string, Helper>()
  for (const [local, { specifier, imported, namespace }] of imports) {
    const helper = HELPERS.find((name) => name === imported)
    if (helper && !namespace && !OWN_SPECIFIER.test(specifier)) helpers.set(local, helper)
  }
  return helpers
}

/** The entries of the literal that opens before `start` in transpiled code. */
function readEntries(
  code: string,
  start: number,
  shown: string,
  lines: ReturnType<typeof linesOf>,
  imports: Map<string, Imported>,
): ScannedReads {
  const helpers = helpersOf(imports)
  const entries: Array<[string, ScannedRead]> = []
  const notLiteral = () => literalError(place(shown, lines.statement))
  let at = skip(code, start)
  while (code[at] !== "}") {
    const key = textAt(code, at) ?? nameAt(code, at)
    if (!key || key.value === "__proto__") throw notLiteral()
    const name = key.value
    const where = place(shown, lines.keys.get(name) ?? lines.statement)
    const colon = skip(code, key.end)
    const shorthand = code[colon] === "," || code[colon] === "}"
    if (!shorthand && code[colon] !== ":") throw notLiteral()
    at = shorthand ? at : skip(code, colon + 1)
    const notRead = () => {
      const text = expression(code, at)
      const fn =
        text === "nothing" || IN_PLACE.test(text) || KEYWORD.test(text)
          ? undefined
          : /^[\p{ID_Start}_$][\w$]*/u.exec(text)?.[0]
      return unreadable(where, `reads.${name} is ${text}`, `write read(${fn ?? "getPost"})`)
    }
    const callee = shorthand ? undefined : nameAt(code, at)
    const open = callee ? skip(code, callee.end) : at
    if (!callee || code[open] !== "(") throw notRead()
    if (helpers.get(callee.value) !== "read")
      throw callee.value === "read"
        ? unreadable(where, `reads.${name} calls a read that is not Hamur's`, 'write: import { read } from "hamur/app"')
        : notRead()

    const fnAt = skip(code, open + 1)
    const fnEnd = expressionEnd(code, fnAt)
    const fn = nameAt(code, fnAt)
    const text = expression(code, fnAt)
    const member = MEMBER.exec(text)
    const own = fn && skip(code, fn.end) === fnEnd ? imports.get(fn.value) : undefined
    if (member || own?.namespace) {
      const from = member ? imports.get(member[1]!)?.specifier : own!.specifier
      throw unreadable(
        where,
        `reads.${name} calls ${text}`,
        `import it by name: import { ${member?.[2] ?? "getPost"} } from ${q(from ?? "#server")}`,
      )
    }
    if (IN_PLACE.test(text))
      throw unreadable(
        where,
        `reads.${name} reads a function written in place`,
        "give it a name and write read(loadPost, …), or make it a handler in server/",
      )
    if (!fn || skip(code, fn.end) !== fnEnd)
      throw unreadable(where, `reads.${name} reads ${text}`, "write read(getPost), with the name of a function")

    const sources: Sources = { params: [], search: false }
    let input: unknown
    let lazy = false
    at = fnEnd
    if (code[at] === ",") at = skip(code, at + 1)
    if (code[at] !== ")") {
      const found = valueAt(code, at, [], helpers, sources)
      if (found.held !== undefined)
        throw new ScanError(
          "HAMUR_E1499",
          diagnostic("HAMUR_E1499", {
            file: where,
            name,
            value: expression(code, found.held),
            at: found.path.length ? ` at ${q(found.path.join("."))}` : "",
            fn: fn.value,
          }),
        )
      input = found.value
      at = code[found.end] === "," ? skip(code, found.end + 1) : found.end
    }
    if (code[at] !== ")") {
      const options = valueAt(code, at, [], new Map(), { params: [], search: false })
      const value = options.held === undefined ? (options.value ?? {}) : undefined
      const set = typeof value === "object" ? (value as { lazy?: unknown }).lazy : null
      if (options.held !== undefined || (set !== undefined && typeof set !== "boolean"))
        throw unreadable(where, `the option lazy of reads.${name} is not a literal`, "write true or false")
      lazy = set === true
      at = code[options.end] === "," ? skip(code, options.end + 1) : options.end
    }
    const end = skip(code, at + 1)
    if (code[at] !== ")" || (code[end] !== "," && code[end] !== "}")) throw notLiteral()
    entries.push([
      name,
      {
        fn: fn.value,
        ...(own ? { from: { specifier: own.specifier, imported: own.imported } } : {}),
        ...(input === undefined ? {} : { input }),
        ...(lazy ? { lazy: true } : {}),
        params: [...new Set(sources.params)],
        search: sources.search,
        at: where,
      },
    ])
    at = code[end] === "," ? skip(code, end + 1) : end
  }
  const after = code[skip(code, at + 1)]
  if (after !== undefined && after !== ";" && after !== ",") throw notLiteral()
  return Object.fromEntries(entries)
}

const literalError = (file: string): ScanError =>
  unreadable(
    file,
    "reads is not a literal the build can read",
    'write: export const reads = { post: read(getPost, { id: param("id") }) }',
  )

/** The `export const reads = { … }` of a page or layout file, without running it; `undefined` when it exports none. What the build cannot read is a `ScanError`. */
export function pageReadsOf(file: string, source: string, shown: string): ScannedReads | undefined {
  if (isMarkdownPage(file)) return undefined
  const named = /\breads\b/.test(source)
  if (isMdxPage(file)) {
    if (named && mdxExportNames(source).includes("reads"))
      throw refused(shown, "exports reads, which a Markdown page has not", "call useAsyncData in a component it shows")
    return undefined
  }
  if (!SCRIPT_FILE.test(file) && !SFC.test(file)) return undefined
  if (!named && !/\bexport\s*\*/.test(source)) return undefined
  const blocks = blocksOf(file, source)
  checkReExports(source, blocks, shown)
  if (!named) return undefined
  const lines = linesOf(source, blocks)
  for (const code of transpiledScripts(file, source, shown)) {
    const start = literalStart(code, "reads")
    if (start !== undefined) return readEntries(code, start, shown, lines, importsOf(blocks))
    if (exportScanner.scan(code).exports.includes("reads")) throw literalError(place(shown, lines.statement))
  }
  return undefined
}

const KNOWN = ["layout", "staleTime", "gcTime"] as const

/** What a page file or a folder config says that decides when a read may start, and under which layout and cache times. */
export interface ReadFacts {
  waits: ReadWait[]
  /** The keys its `meta` sets; `null` for one that is not a literal of its type. */
  meta: { layout?: string | false | null; staleTime?: number | null; gcTime?: number | null }
}

function layoutLiteral(value: unknown): string | false | null {
  const name = typeof value === "object" && value !== null ? (value as { name?: unknown }).name : value
  return typeof name === "string" || name === false ? name : null
}

export function readFactsOf(file: string, source: string, shown: string): ReadFacts {
  const waits = new Set<ReadWait>()
  const meta: ReadFacts["meta"] = {}
  const unknown = () => {
    waits.add("params").add("middleware")
    for (const key of KNOWN) meta[key] = null
  }
  if (isMdxPage(file) && mdxExportNames(source).includes("search")) waits.add("search")
  for (const code of transpiledScripts(file, source, shown)) {
    const { exports } = exportScanner.scan(code)
    if (exports.includes("search")) waits.add("search")
    if (EXPORT_ALL.test(code) || (exports.includes("meta") && literalStart(code, "meta") === undefined)) unknown()
    for (const { key, rest } of metaEntries(code)) {
      const value = literalOf(rest)
      if (key === "...") unknown()
      else if (key === "params" || key === "middleware") waits.add(key)
      else if (key === "layout") meta.layout = layoutLiteral(value)
      else if (key === "staleTime" || key === "gcTime") meta[key] = typeof value === "number" ? value : null
    }
  }
  return { waits: (["search", "params", "middleware"] as const).filter((wait) => waits.has(wait)), meta }
}

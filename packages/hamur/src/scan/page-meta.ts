import { relative } from "node:path"
import type { RouteRecord } from "./types.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import { expandOptional, parsePattern } from "../router/pattern.ts"
import { closing, mask, scriptBlocks } from "../build/source-scan.ts"
import { SCRIPT_FILE, SCRIPT_LOADERS, ScanError } from "./pages.ts"
import { isMarkdownPage, isMdxPage, markdownMetaSource, mdxMetaSource } from "./markdown-pages.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const transpilers = new Map<string, Bun.Transpiler>()

function transpilerOf(loader: "js" | "jsx" | "ts" | "tsx"): Bun.Transpiler {
  let transpiler = transpilers.get(loader)
  if (!transpiler) transpilers.set(loader, (transpiler = new Bun.Transpiler({ loader })))
  return transpiler
}

/** The code of a script file, or of each `<script>` block of a `.vue` or `.svelte` file, transpiled; a Markdown or MDX page's `meta` export; none for another file or one that does not parse (the build reports that). */
export function transpiledScripts(file: string, source: string, shown = file): string[] {
  if (isMarkdownPage(file)) return [markdownMetaSource(source, shown)]
  if (isMdxPage(file)) return [mdxMetaSource(source, shown)]
  const ext = SCRIPT_FILE.exec(file)?.[1]
  if (!ext && !/\.(?:vue|svelte)$/.test(file)) return []
  const loaders = ext ? [SCRIPT_LOADERS[ext]!] : (["ts", "tsx"] as const)
  const blocks = ext ? [source] : scriptBlocks(source).map(({ start, end }) => source.slice(start, end))
  return blocks.flatMap((block) => {
    for (const loader of loaders) {
      try {
        return [transpilerOf(loader).transformSync(block)]
      } catch {
        continue
      }
    }
    return []
  })
}

const META_STATEMENT = /^export\s+const\s+meta\s*=\s*\{/
const READS_STATEMENT = /^export\s+const\s+reads\s*=\s*\{/
const ENTRIES_STATEMENT = /^export\s+const\s+entries\s*=\s*/
const STATEMENTS = { meta: META_STATEMENT, reads: READS_STATEMENT, entries: ENTRIES_STATEMENT }
const BEFORE_REGEX = "(,=:[!&|?{};+-*%<>~^"

/** The end of the string, template, comment or regex literal that starts at `at`; `at` itself when none does. */
export function skipLiteral(code: string, at: number): number {
  const char = code[at]!
  if (char === '"' || char === "'") {
    let end = at + 1
    while (end < code.length && code[end] !== char) end += code[end] === "\\" ? 2 : 1
    return end + 1
  }
  if (char === "`") {
    let end = at + 1
    while (end < code.length && code[end] !== "`") {
      if (code[end] === "\\") end += 2
      else if (code[end] === "$" && code[end + 1] === "{") {
        let depth = 1
        end += 2
        while (end < code.length && depth > 0) {
          const next = skipLiteral(code, end)
          if (next !== end) end = next
          else {
            if (code[end] === "{") depth++
            else if (code[end] === "}") depth--
            end++
          }
        }
      } else end++
    }
    return end + 1
  }
  if (char !== "/") return at
  if (code[at + 1] === "/") {
    const end = code.indexOf("\n", at)
    return end === -1 ? code.length : end
  }
  if (code[at + 1] === "*") {
    const end = code.indexOf("*/", at + 2)
    return end === -1 ? code.length : end + 2
  }
  let before = at - 1
  while (before >= 0 && /\s/.test(code[before]!)) before--
  if (
    before >= 0 &&
    !BEFORE_REGEX.includes(code[before]!) &&
    !/(?:^|[^\w$.])(?:return|typeof|case|in|of)$/.test(code.slice(Math.max(0, before - 7), before + 1))
  )
    return at
  let end = at + 1
  let inClass = false
  while (end < code.length && code[end] !== "\n" && (inClass || code[end] !== "/")) {
    if (code[end] === "\\") end++
    else if (code[end] === "[") inClass = true
    else if (code[end] === "]") inClass = false
    end++
  }
  return code[end] === "/" ? end + 1 : at
}

/** The index after the `{` of the top-level `export const <name> = {`, of `entries` after the `=`, skipping strings, templates, comments, regexes and nested code. */
export function literalStart(code: string, name: keyof typeof STATEMENTS): number | undefined {
  const statement = STATEMENTS[name]
  let depth = 0
  for (let at = 0; at < code.length;) {
    const end = skipLiteral(code, at)
    if (end !== at) {
      at = end
      continue
    }
    const char = code[at]!
    if (depth === 0 && char === "e" && !/[\w$.]/.test(code[at - 1] ?? "")) {
      const found = statement.exec(code.slice(at, at + 200))
      if (found) return at + found[0].length
    }
    if ("{[(".includes(char)) depth++
    else if ("}])".includes(char)) depth--
    at++
  }
  return undefined
}

const metaStart = (code: string): number | undefined => literalStart(code, "meta")

/** The top-level keys of the object that `export const meta = { … }` holds in transpiled code, each with the code from its terminating `:`, `,`, `}` or `(`; a spread has the key `...`. */
export function metaEntries(code: string): Array<{ key: string; rest: string }> {
  const at = metaStart(code)
  return at === undefined ? [] : entriesAt(code, at)
}

/** The keys of the object literal that `code` opens just before `at`, as `metaEntries` gives them. */
function entriesAt(code: string, at: number): Array<{ key: string; rest: string }> {
  const entries: Array<{ key: string; rest: string }> = []
  let depth = 1
  let entry = true
  while (at < code.length && depth > 0) {
    if (entry && depth === 1) {
      if (/^\s*\.\.\./.test(code.slice(at, at + 300))) entries.push({ key: "...", rest: code.slice(at) })
      const key = /^\s*(?:"([^"\n]+)"|'([^'\n]+)'|([A-Za-z_$][\w$]*))\s*[:,}(]/.exec(code.slice(at, at + 300))
      if (key) entries.push({ key: key[1] ?? key[2] ?? key[3]!, rest: code.slice(at + key[0].length - 1) })
    }
    const end = skipLiteral(code, at)
    if (end !== at) {
      entry = false
      at = end
      continue
    }
    const char = code[at]!
    if (!/\s/.test(char)) entry = false
    if ("{[(".includes(char)) depth++
    else if ("}])".includes(char)) depth--
    else if (char === "," && depth === 1) entry = true
    at++
  }
  return entries
}

/** `meta.parents` of a page file, which must be the literal `true`, `false` or the name of a parent; `undefined` when the page sets none. */
export function parentsOf(file: string, source: string, shown: string): boolean | string | undefined {
  for (const code of transpiledScripts(file, source, shown)) {
    const entry = metaEntries(code).find((candidate) => candidate.key === "parents")
    if (!entry) continue
    const value = literalOf(entry.rest)
    if (typeof value === "boolean" || typeof value === "string") return value
    throw new ScanError("HAMUR_E1049", diagnostic("HAMUR_E1049", { shown }))
  }
  return undefined
}

type Literal = string | number | boolean | null | Literal[] | { [key: string]: Literal }

const SPACE = /\s*/y
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y
const WORD = /true|false|null/y
const IDENT = /[A-Za-z_$][\w$]*/y

function sticky(pattern: RegExp, code: string, at: number): string | undefined {
  pattern.lastIndex = at
  return pattern.exec(code)?.[0]
}

function skipSpace(code: string, at: number): number {
  return at + sticky(SPACE, code, at)!.length
}

function stringAt(code: string, at: number): { value: string; end: number } | undefined {
  const quote = code[at]
  if (quote !== '"' && quote !== "'" && quote !== "`") return undefined
  const end = skipLiteral(code, at)
  if (end === at || code[end - 1] !== quote) return undefined
  const body = code.slice(at + 1, end - 1)
  if (quote === '"') {
    try {
      return { value: JSON.parse(code.slice(at, end)) as string, end }
    } catch {
      return undefined
    }
  }
  return body.includes("\\") || body.includes("${") || body.includes("\n") ? undefined : { value: body, end }
}

/** The literal (string, number, `true`, `false`, `null`, an array of literals, an object with plain or quoted keys and literal values) at `at` in transpiled code. */
function literalAt(code: string, at: number): { value: Literal; end: number } | undefined {
  at = skipSpace(code, at)
  const text = stringAt(code, at)
  if (text) return text
  const number = sticky(NUMBER, code, at)
  if (number) return { value: Number(number), end: at + number.length }
  const word = sticky(WORD, code, at)
  if (word) return { value: word === "null" ? null : word === "true", end: at + word.length }
  const open = code[at]
  if (open !== "[" && open !== "{") return undefined
  const close = open === "[" ? "]" : "}"
  const list: Literal[] = []
  const object: Record<string, Literal> = {}
  at = skipSpace(code, at + 1)
  while (code[at] !== close) {
    let key: string | undefined
    if (open === "{") {
      const ident = sticky(IDENT, code, at)
      const named = stringAt(code, at) ?? (ident === undefined ? undefined : { value: ident, end: at + ident.length })
      if (!named) return undefined
      key = named.value
      at = skipSpace(code, named.end)
      if (code[at] !== ":") return undefined
      at++
    }
    const item = literalAt(code, at)
    if (!item) return undefined
    if (key === undefined) list.push(item.value)
    else Object.defineProperty(object, key, { value: item.value, enumerable: true, configurable: true, writable: true })
    at = skipSpace(code, item.end)
    if (code[at] === ",") at = skipSpace(code, at + 1)
    else if (code[at] !== close) return undefined
  }
  return { value: open === "[" ? list : object, end: at + 1 }
}

/** The literal a meta entry holds (`rest` starts at its `:`), or `undefined` when the value is anything else. */
export function literalOf(rest: string): Literal | undefined {
  if (!rest.startsWith(":")) return undefined
  const found = literalAt(rest, 1)
  return found && /^\s*[,}]/.test(rest.slice(found.end)) ? found.value : undefined
}

/**
 * What `meta.<key>` of a page or folder config names: its string, the `name` of its object form, or `false`; undefined when
 * the file sets none, or not as a literal.
 */
export function metaName(
  file: string,
  source: string,
  key: "layout" | "document",
  shown = file,
): string | false | undefined {
  let found: string | false | undefined
  for (const code of transpiledScripts(file, source, shown)) {
    const entry = metaEntries(code).findLast((each) => each.key === key)
    if (!entry) continue
    const object = /^:\s*\{/.exec(entry.rest)
    const rest = object
      ? entriesAt(entry.rest, object[0].length).findLast((each) => each.key === "name")?.rest
      : entry.rest
    const value = rest === undefined ? undefined : literalOf(rest)
    found = typeof value === "string" || value === false ? value : undefined
  }
  return found
}

const REDIRECT_STATUS = [301, 302, 303, 307, 308]

/** A literal `meta.ssr`; `null` for one that is not a literal. */
export type SsrLiteral = Literal

const ssrLiteral = (rest: string): SsrLiteral => literalOf(rest) ?? null

/** The build-read keys of `meta`; each absent when the page sets none. */
export interface MetaLiterals {
  path?: string
  alias?: string[]
  redirect?: { to: string; status: 301 | 302 | 303 | 307 | 308 }
  rules?: RouteRule
  /** `meta.serverOnly: true`, a server-only page. */
  serverOnly?: true
  /** `meta.hydrate`, `"islands"` for an island page. */
  hydrate?: "full" | "islands"
  /** `meta.ssr`; `null` when it is not a literal. */
  ssr?: SsrLiteral
  /** `meta.dynamicParams`; `false`: only the param sets of the page's `entries` exist. */
  dynamicParams?: boolean
  /** `meta.title` when it is a string literal; any other value leaves it absent. */
  title?: string
}

const SHELL_KEYS = ["head", "layout", "document", "scripts"] as const

/** The keys of a file's `meta` that the document of a page the server does not render holds; `null` for one that is not a literal. */
export interface ShellLiterals extends Partial<Record<(typeof SHELL_KEYS)[number], Literal>> {
  /** What else of `meta` may set one of the keys: all of it when it is no object literal, or a spread that not every key follows. */
  open?: "meta" | "a spread in meta"
  /** The keys whose literal stands before a spread, which may set them to something else. */
  hidden?: string[]
}

export function shellLiteralsOf(file: string, source: string, shown: string): ShellLiterals {
  const found: ShellLiterals = {}
  for (const code of transpiledScripts(file, source, shown)) {
    if (metaStart(code) === undefined && exportScanner.scan(code).exports.includes("meta")) found.open = "meta"
    const after = new Set<string>()
    for (const { key, rest } of metaEntries(code)) {
      if (key === "...") {
        found.open = "a spread in meta"
        after.clear()
        for (const name of SHELL_KEYS) {
          if (found[name] === undefined || found[name] === null) continue
          delete found[name]
          ;(found.hidden ??= []).push(name)
        }
      }
      const known = SHELL_KEYS.find((name) => name === key)
      if (!known) continue
      found[known] = literalOf(rest) ?? null
      after.add(known)
    }
    if (after.size === SHELL_KEYS.length) delete found.open
  }
  return found
}

/** What of a shell the build could not read in `literals`, as a message names it. */
export function unreadShellKeys(literals: ShellLiterals): string[] {
  const keys = SHELL_KEYS.filter((name) => literals[name] === null).map((name) => `meta.${name}`)
  return literals.open ? [...keys, literals.open] : keys
}

/** The `meta` a shell reads of a record: of each key, what the last of `files` that sets it holds, left out when that is not a literal or a spread follows it. */
export function mergeShellLiterals(files: ShellLiterals[]): Record<string, Literal> {
  return Object.fromEntries(
    SHELL_KEYS.flatMap((key) => {
      const value = files.findLast((literals) => literals[key] !== undefined || literals.hidden?.includes(key))?.[key]
      return value === undefined || value === null ? [] : [[key, value]]
    }),
  )
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The key path of the first value in the object at `at` (its `{`) that is not a literal, below `path`; `path` itself when the object breaks off before a value. */
function nonLiteralPath(code: string, at: number, path: string[]): string[] {
  at = skipSpace(code, at + 1)
  while (code[at] !== "}") {
    const ident = sticky(IDENT, code, at)
    const named = stringAt(code, at) ?? (ident === undefined ? undefined : { value: ident, end: at + ident.length })
    if (!named) return path
    at = skipSpace(code, named.end)
    if (code[at] !== ":") return path
    const here = [...path, named.value]
    at = skipSpace(code, at + 1)
    const item = literalAt(code, at)
    if (!item) return code[at] === "{" ? nonLiteralPath(code, at, here) : here
    at = skipSpace(code, item.end)
    if (code[at] === ",") at = skipSpace(code, at + 1)
    else if (code[at] !== "}") return here
  }
  return path
}

function rulesError(rest: string, shown: string): ScanError {
  const at = skipSpace(rest, 1)
  const path = rest.startsWith(":") && rest[at] === "{" ? nonLiteralPath(rest, at, []) : []
  return new ScanError(
    "HAMUR_E1050",
    diagnostic("HAMUR_E1050", {
      key: path.length ? `meta.rules.${path.join(".")}` : "meta.rules",
      file: shown,
      form: path.length ? "literal" : "literal object",
    }),
  )
}

const PATHLESS_KEYS = ["hydrate", "ssr", "dynamicParams"]

/** `meta.path`, `meta.alias`, `meta.redirect`, `meta.rules`, `meta.serverOnly`, `meta.hydrate` and `meta.dynamicParams` of a page file as literals; a value of another form is a `ScanError`, one message per key. Of a `pathless` page only `PATHLESS_KEYS` count. */
export function metaLiteralsOf(file: string, source: string, shown: string, pathless = false): MetaLiterals {
  const found: MetaLiterals = {}
  const seen = new Set<string>()
  let setsScripts = false
  for (const code of transpiledScripts(file, source, shown)) {
    for (const entry of metaEntries(code)) {
      if (pathless && !PATHLESS_KEYS.includes(entry.key)) continue
      if (entry.key === "scripts") setsScripts = true
      if (entry.key === "ssr" && found.ssr === undefined) found.ssr = ssrLiteral(entry.rest)
      if (seen.has(entry.key)) continue
      const value = literalOf(entry.rest)
      if (entry.key === "prerender")
        throw new ScanError(
          "HAMUR_E1051",
          diagnostic("HAMUR_E1051", {
            key: "prerender",
            file: shown,
            value: value === "shell" ? '"shell"' : "true",
          }),
        )
      if (entry.key === "speculation")
        throw new ScanError(
          "HAMUR_E1051",
          diagnostic("HAMUR_E1051", { key: "speculation", file: shown, value: "false" }),
        )
      if (entry.key === "ensureStatic")
        throw new ScanError(
          "HAMUR_E1051",
          diagnostic("HAMUR_E1051", { key: "ensureStatic", file: shown, value: "true" }),
        )
      if (entry.key === "stream")
        throw new ScanError(
          "HAMUR_E1051",
          diagnostic("HAMUR_E1051", { key: "stream", file: shown, value: value === false ? "false" : "true" }),
        )
      if (entry.key === "path") {
        seen.add("path")
        if (typeof value !== "string") throw new ScanError("HAMUR_E1052", diagnostic("HAMUR_E1052", { shown }))
        found.path = value
      } else if (entry.key === "alias") {
        seen.add("alias")
        if (typeof value === "string") found.alias = [value]
        else if (Array.isArray(value) && value.every((item) => typeof item === "string"))
          found.alias = value as string[]
        else throw new ScanError("HAMUR_E1053", diagnostic("HAMUR_E1053", { shown }))
      } else if (entry.key === "redirect") {
        seen.add("redirect")
        if (typeof value === "string") found.redirect = { to: value, status: 307 }
        else if (
          isObject(value) &&
          typeof value.to === "string" &&
          Object.keys(value).every((key) => key === "to" || key === "status") &&
          (value.status === undefined || typeof value.status === "number")
        ) {
          const status = value.status ?? 307
          if (!REDIRECT_STATUS.includes(status as number))
            throw new ScanError("HAMUR_E1054", diagnostic("HAMUR_E1054", { shown, status }))
          found.redirect = { to: value.to, status: status as 301 | 302 | 303 | 307 | 308 }
        } else throw new ScanError("HAMUR_E1055", diagnostic("HAMUR_E1055", { shown }))
      } else if (entry.key === "rules") {
        seen.add("rules")
        if (!isObject(value)) throw rulesError(entry.rest, shown)
        for (const key of ["appLayout", "appMiddleware"]) {
          if (key in value) throw new ScanError("HAMUR_E1056", diagnostic("HAMUR_E1056", { shown, key }))
        }
        found.rules = value as RouteRule
      } else if (entry.key === "serverOnly") {
        seen.add("serverOnly")
        if (value !== true) throw new ScanError("HAMUR_E1057", diagnostic("HAMUR_E1057", { shown }))
        found.serverOnly = true
      } else if (entry.key === "hydrate") {
        seen.add("hydrate")
        if (value !== "full" && value !== "islands")
          throw new ScanError("HAMUR_E1058", diagnostic("HAMUR_E1058", { shown }))
        found.hydrate = value
      } else if (entry.key === "dynamicParams") {
        seen.add("dynamicParams")
        if (typeof value !== "boolean") throw new ScanError("HAMUR_E1026", diagnostic("HAMUR_E1026", { shown }))
        found.dynamicParams = value
      } else if (entry.key === "title") {
        seen.add("title")
        if (typeof value === "string") found.title = value
      }
    }
  }
  if (found.hydrate === "islands") {
    const off =
      found.ssr !== undefined && found.ssr !== true
        ? ["meta.ssr", found.ssr]
        : found.rules?.ssr !== undefined && found.rules.ssr !== true
          ? ["meta.rules.ssr", found.rules.ssr]
          : undefined
    if (off)
      throw new ScanError(
        "HAMUR_E1059",
        diagnostic("HAMUR_E1059", {
          file: shown,
          reason: `${off[0]} is ${off[1] === null ? "not the literal true" : JSON.stringify(off[1])}`,
        }),
      )
  }
  if (found.serverOnly && found.hydrate === "islands")
    throw new ScanError("HAMUR_E1060", diagnostic("HAMUR_E1060", { shown }))
  if (found.redirect && found.rules?.redirect !== undefined)
    throw new ScanError("HAMUR_E1061", diagnostic("HAMUR_E1061", { shown }))
  if (setsScripts && found.rules?.scripts !== undefined)
    throw new ScanError("HAMUR_E1062", diagnostic("HAMUR_E1062", { shown }))
  return found
}

const META_NAME = /(?<![\w$])meta(?![\w$])/g
const METHOD_AFTER = /(?:[{},;*]|(?<![\w$.])(?:get|set|static|async))$/

/** How often transpiled code names the binding `meta`: a member, an object key and a method of that name are not it, and what the text leaves open counts. */
function metaReferences(code: string): number {
  const masked = mask(code, { jsx: false })
  return [...masked.matchAll(META_NAME)].filter(({ index }) => {
    const before = masked.slice(0, index).trimEnd()
    const after = masked.slice(index + 4).trimStart()
    // `...meta` is a spread of the binding, `.meta` and `#meta` are members.
    if (/(?<!\.\.)[.#]$/.test(before)) return false
    // A ternary's `meta :` follows `?`, never `{` or `,`.
    if (after.startsWith(":")) return !/[{,]$/.test(before)
    if (!after.startsWith("(") || !METHOD_AFTER.test(before)) return true
    const close = closing(masked, masked.indexOf("(", index))
    return !/^\s*\{/.test(masked.slice(close + 1))
  }).length
}

/** Whether `meta` of transpiled code is a literal that sets `dynamicParams` alone, and no other code refers to it. */
export function setsOnlyDynamicParams(code: string): boolean {
  const start = metaStart(code)
  const found = start === undefined ? undefined : literalAt(code, start - 1)
  return (
    isObject(found?.value) &&
    Object.keys(found.value).join() === "dynamicParams" &&
    /^\s*(?:;|$)/.test(code.slice(found.end)) &&
    metaReferences(code) === 1
  )
}

/** Lists the exports of transpiled code. */
export const exportScanner = new Bun.Transpiler({ loader: "js" })
const SERVER_PAGE_EXPORTS = ["default", "meta", "reads", "entries"]

/**
 * The `meta` the client build holds of a server-only page, which must be a literal object since the build writes it as read. The
 * page may export only its component, `meta`, `reads` and `entries`, and `meta.ssr` or `meta.rules.ssr` may not turn its server render off, so nothing
 * of the page module is needed in the browser.
 */
export function serverPageOf(file: string, source: string, shown: string): Record<string, unknown> {
  let meta: Record<string, unknown> | undefined
  for (const code of transpiledScripts(file, source, shown)) {
    const extra = exportScanner.scan(code).exports.filter((name) => !SERVER_PAGE_EXPORTS.includes(name))
    if (extra.length) throw new ScanError("HAMUR_E1063", diagnostic("HAMUR_E1063", { shown, extra: extra.join(", ") }))
    const start = metaStart(code)
    if (start === undefined) continue
    const found = literalAt(code, start - 1)
    if (!found || !isObject(found.value)) {
      const path = nonLiteralPath(code, start - 1, [])
      throw new ScanError(
        "HAMUR_E1064",
        diagnostic("HAMUR_E1064", {
          key: path[0] === "middleware" ? "meta.middleware" : path.length ? `meta.${path.join(".")}` : "meta",
          file: shown,
          form: path.length ? "literal" : "literal object",
          held:
            path[0] === "middleware"
              ? "its meta as written, so put the page's middleware in a _meta.ts of its folder"
              : path.length
                ? "its meta as written"
                : "it as written",
        }),
      )
    }
    meta = found.value
  }
  const rules = isObject(meta?.rules) ? meta.rules : undefined
  for (const [key, value] of [
    ["meta.ssr", meta?.ssr],
    ["meta.rules.ssr", rules?.ssr],
  ] as const) {
    if (value === false || value === "data-only")
      throw new ScanError(
        "HAMUR_E1065",
        diagnostic("HAMUR_E1065", { file: shown, reason: ` and ${key}: ${JSON.stringify(value)}` }),
      )
  }
  return meta ?? {}
}

const read = new WeakMap<RouteRecord, MetaLiterals & { parents?: false | string }>()

/** What `readUnscanned` read for a record of a hook, `addPage` or `app/routes.ts`; such a record may come back on the next scan, which reads its file again. */
const readLater = new WeakMap<RouteRecord, MetaLiterals & { parents?: false | string }>()

/** What the build read from the page file of `record`. */
export function readLiterals(record: RouteRecord): MetaLiterals & { parents?: false | string } {
  return read.get(record) ?? readLater.get(record) ?? {}
}

export function setReadLiterals(record: RouteRecord, literals: MetaLiterals & { parents?: false | string }): void {
  read.set(record, literals)
}

/** Gives `copy` what the scan read for `record`, when the scan made it. */
export function copyReadLiterals(record: RouteRecord, copy: RouteRecord): void {
  const literals = read.get(record)
  if (literals) read.set(copy, literals)
}

/** The `hydrate` the record sets, else the literal `meta.hydrate` of its file. */
export const hydrateOf = (record: RouteRecord): "full" | "islands" | undefined =>
  record.hydrate ?? readLiterals(record).hydrate

/** What the scan read of each page file, taken before `pages:extend` and `app/routes.ts` change the records. */
export function scannedLiterals(
  scanned: RouteRecord[],
): ReadonlyMap<string, MetaLiterals & { parents?: false | string }> {
  const literals = new Map<string, MetaLiterals & { parents?: false | string }>()
  for (const record of withSlots(scanned)) if (read.has(record)) literals.set(record.file, read.get(record)!)
  return literals
}

/**
 * Reads the page file of each record the scan did not make: the copy of a scanned record takes what the scan read of its
 * file, and a record made in code gets its file's `meta.hydrate`, `meta.ssr` and `meta.dynamicParams`.
 */
export async function readUnscanned(
  routes: RouteRecord[],
  scanned: ReturnType<typeof scannedLiterals>,
  rootDir: string,
): Promise<void> {
  const visit = async (list: RouteRecord[], slot: boolean): Promise<void> => {
    for (const record of list) {
      if (!read.has(record)) {
        const shown = slashPath(relative(rootDir, record.file))
        const file = Bun.file(record.file)
        const literals =
          scanned.get(record.file) ??
          ((await file.exists()) ? metaLiteralsOf(record.file, await file.text(), shown, true) : {})
        if (slot && literals.hydrate !== undefined)
          throw new ScanError("HAMUR_E1483", diagnostic("HAMUR_E1483", { file: shown }))
        readLater.set(record, literals)
      }
      await visit(record.children, slot)
      for (const { routes: pages, intercepts } of Object.values(record.slots ?? {})) {
        await visit(pages, true)
        await visit(intercepts, true)
      }
    }
  }
  await visit(routes, false)
}

const folderSsrs = new Map<string, SsrLiteral>()

/** `meta.ssr` of the folder config `file`, as the scan read it. */
export const folderSsr = (file: string): SsrLiteral | undefined => folderSsrs.get(file)

/** The `meta.ssr` that holds for the page of `record` alone: its own, else the one of its innermost folder config that sets it, with that `folder` config. */
export function ssrOf(record: RouteRecord): { value: SsrLiteral | undefined; folder?: string } {
  const own = readLiterals(record).ssr
  const folder = own === undefined ? record.folderConfig?.findLast((file) => folderSsr(file) !== undefined) : undefined
  return folder === undefined ? { value: own } : { value: folderSsr(folder), folder }
}

/** Keeps `meta.ssr` of the folder config `file`, whose `meta` has `entries`. */
export function setFolderSsr(file: string, entries: Array<{ key: string; rest: string }>): void {
  const entry = entries.find(({ key }) => key === "ssr")
  if (entry) folderSsrs.set(file, ssrLiteral(entry.rest))
  else folderSsrs.delete(file)
}

const recordsOf = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [route, ...recordsOf(route.children)])

const withSlots = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...withSlots(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => withSlots([...slot.routes, ...slot.intercepts])),
  ])

/** Dev: whether one of the saved `files` is a scanned page whose literal meta keys (`parents`, `path`, `alias`, `redirect`, `rules`, `serverOnly`, `hydrate`, `ssr`, `dynamicParams`) now differ from the scan, or no longer read as literals, or a folder config whose `ssr` does. */
export async function metaLiteralsChanged(routes: RouteRecord[], files: string[]): Promise<boolean> {
  const all = withSlots(routes)
  const records = new Map(all.map((route) => [route.file, route]))
  const folders = new Set(all.flatMap((route) => route.folderConfig ?? []))
  const changed = await Promise.all(
    files.map(async (file) => {
      const record = records.get(file)
      if (!record && !folders.has(file)) return false
      try {
        const source = await Bun.file(file).text()
        if (!record) {
          const entry = transpiledScripts(file, source)
            .flatMap(metaEntries)
            .find(({ key }) => key === "ssr")
          return !Bun.deepEquals(entry && ssrLiteral(entry.rest), folderSsr(file))
        }
        const parents = parentsOf(file, source, file)
        const now = {
          ...metaLiteralsOf(file, source, file, record.pathless),
          ...(parents === undefined || parents === true ? {} : { parents }),
        }
        return !Bun.deepEquals(now, readLiterals(record))
      } catch {
        return true
      }
    }),
  )
  return changed.some(Boolean)
}

/** The route-rule pattern of the page `pattern`, its params as written: `:id`, `:id?` and `**:path` (`[[...path]]` too, as `**` matches no segment). */
function rulePattern(pattern: string, shown: string, key: string): string {
  const segments = parsePattern(pattern).map((segment) => {
    if (segment.kind === "mixed") throw new ScanError("HAMUR_E1066", diagnostic("HAMUR_E1066", { key, shown, pattern }))
    if (segment.kind === "static") return segment.text
    if (segment.kind === "param") return `:${segment.name}`
    if (segment.kind === "optional") return `:${segment.name}?`
    return `**:${segment.name}`
  })
  return `/${segments.join("/")}`
}

/** Each page's `meta.redirect` and `meta.rules` as a route rule under the page's path and aliases; a rule of the config or a module on the same pattern wins. */
export function pageRules(routes: RouteRecord[], rootDir?: string): Record<string, RouteRule> {
  const rules: Record<string, RouteRule> = {}
  for (const route of recordsOf(routes)) {
    if (!route.redirect && !route.rules) continue
    const shown = slashPath(rootDir ? relative(rootDir, route.file) : route.file)
    const key = route.redirect ? "meta.redirect" : "meta.rules"
    for (const pattern of [route.path, ...(route.aliases ?? [])]
      .flatMap(expandOptional)
      .map((path) => rulePattern(path, shown, key))) {
      rules[pattern] ??= {
        ...(route.rules ? (structuredClone(route.rules) as RouteRule) : {}),
        ...(route.redirect ? { redirect: { ...route.redirect } } : {}),
      }
    }
  }
  return rules
}

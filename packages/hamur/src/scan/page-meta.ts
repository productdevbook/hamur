import { relative } from "node:path"
import type { RouteRecord } from "./types.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import { parsePattern } from "../router/pattern.ts"
import { SCRIPT_BLOCK, SCRIPT_FILE, SCRIPT_LOADERS, ScanError } from "./pages.ts"
import { isMarkdownPage, isMdxPage, markdownMetaSource, mdxMetaSource, mdxStylesheets } from "./markdown-pages.ts"
import { slashPath } from "../shared/slash-path.ts"

const transpilers = new Map<string, Bun.Transpiler>()

/** The code of a script file, or of each `<script>` block of a `.vue` or `.svelte` file, transpiled; a Markdown page's `meta` export, an MDX page's with the stylesheets it imports; none for another file or one that does not parse (the build reports that). */
export function transpiledScripts(file: string, source: string, shown = file): string[] {
  if (isMarkdownPage(file)) return [markdownMetaSource(source, shown)]
  if (isMdxPage(file))
    return [
      `${mdxStylesheets(source)
        .map((path) => `import ${JSON.stringify(path)};\n`)
        .join("")}${mdxMetaSource(source, shown)}`,
    ]
  const ext = SCRIPT_FILE.exec(file)?.[1]
  if (!ext && !/\.(?:vue|svelte)$/.test(file)) return []
  const loader = ext ? SCRIPT_LOADERS[ext]! : "ts"
  let transpiler = transpilers.get(loader)
  if (!transpiler) transpilers.set(loader, (transpiler = new Bun.Transpiler({ loader })))
  const blocks = ext ? [source] : [...source.matchAll(SCRIPT_BLOCK)].map((block) => block[1]!)
  return blocks.flatMap((block) => {
    try {
      return [transpiler.transformSync(block)]
    } catch {
      return []
    }
  })
}

const BEFORE_REGEX = "(,=:[!&|?{};+-*%<>~^"

/** The end of the string, template, comment or regex literal that starts at `at`; `at` itself when none does. */
function skipLiteral(code: string, at: number): number {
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

/** The index after the `{` of the top-level `export const meta = {`, skipping strings, templates, comments, regexes and nested code. */
function metaStart(code: string): number | undefined {
  let depth = 0
  for (let at = 0; at < code.length;) {
    const end = skipLiteral(code, at)
    if (end !== at) {
      at = end
      continue
    }
    const char = code[at]!
    if (depth === 0 && char === "e" && !/[\w$.]/.test(code[at - 1] ?? "")) {
      const found = /^export\s+const\s+meta\s*=\s*\{/.exec(code.slice(at, at + 200))
      if (found) return at + found[0].length
    }
    if ("{[(".includes(char)) depth++
    else if ("}])".includes(char)) depth--
    at++
  }
  return undefined
}

/** The top-level keys of the object that `export const meta = { … }` holds in transpiled code, each with the code from its terminating `:`, `,`, `}` or `(`. */
export function metaEntries(code: string): Array<{ key: string; rest: string }> {
  let at = metaStart(code)
  if (at === undefined) return []
  const entries: Array<{ key: string; rest: string }> = []
  let depth = 1
  let entry = true
  while (at < code.length && depth > 0) {
    if (entry && depth === 1) {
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

/** `meta.parents` of a page file, which must be the literal `true` or `false`; `undefined` when the page sets none. */
export function parentsOf(file: string, source: string, shown: string): boolean | undefined {
  for (const code of transpiledScripts(file, source, shown)) {
    const entry = metaEntries(code).find((candidate) => candidate.key === "parents")
    if (!entry) continue
    const value = /^:\s*(true|false)\s*[,}]/.exec(entry.rest)?.[1]
    if (value === undefined)
      throw new ScanError("HAMUR_E1049", `meta.parents in ${shown} must be the literal true or false`)
    return value === "true"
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

const REDIRECT_STATUS = [301, 302, 303, 307, 308]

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
  /** `meta.title` when it is a string literal; any other value leaves it absent. */
  title?: string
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
    path.length
      ? `meta.rules.${path.join(".")} in ${shown} must be a literal`
      : `meta.rules in ${shown} must be a literal object`,
  )
}

/** `meta.path`, `meta.alias`, `meta.redirect`, `meta.rules`, `meta.serverOnly` and `meta.hydrate` of a page file as literals; a value of another form is a `ScanError`, one message per key. */
export function metaLiteralsOf(file: string, source: string, shown: string): MetaLiterals {
  const found: MetaLiterals = {}
  const seen = new Set<string>()
  let setsScripts = false
  let ssr: { value: unknown } | undefined
  for (const code of transpiledScripts(file, source, shown)) {
    for (const entry of metaEntries(code)) {
      if (entry.key === "scripts") setsScripts = true
      if (entry.key === "ssr") ssr ??= { value: literalOf(entry.rest) }
      if (seen.has(entry.key)) continue
      const value = literalOf(entry.rest)
      if (entry.key === "prerender")
        throw new ScanError(
          "HAMUR_E1051",
          `meta.prerender in ${shown} is not a page meta key; write meta.rules: { prerender: ${value === "shell" ? '"shell"' : "true"} }`,
        )
      if (entry.key === "speculation")
        throw new ScanError(
          "HAMUR_E1051",
          `meta.speculation in ${shown} is not a page meta key; write meta.rules: { speculation: false }`,
        )
      if (entry.key === "ensureStatic")
        throw new ScanError(
          "HAMUR_E1051",
          `meta.ensureStatic in ${shown} is not a page meta key; write meta.rules: { ensureStatic: true }`,
        )
      if (entry.key === "stream")
        throw new ScanError(
          "HAMUR_E1051",
          `meta.stream in ${shown} is not a page meta key; write meta.rules: { stream: ${value === false ? "false" : "true"} }`,
        )
      if (entry.key === "path") {
        seen.add("path")
        if (typeof value !== "string")
          throw new ScanError("HAMUR_E1052", `meta.path in ${shown} must be a literal string`)
        found.path = value
      } else if (entry.key === "alias") {
        seen.add("alias")
        if (typeof value === "string") found.alias = [value]
        else if (Array.isArray(value) && value.every((item) => typeof item === "string"))
          found.alias = value as string[]
        else throw new ScanError("HAMUR_E1053", `meta.alias in ${shown} must be a literal string or string array`)
      } else if (entry.key === "redirect") {
        seen.add("redirect")
        const form = `meta.redirect in ${shown} must be a literal string or a literal { to, status } object`
        if (typeof value === "string") found.redirect = { to: value, status: 307 }
        else if (
          isObject(value) &&
          typeof value.to === "string" &&
          Object.keys(value).every((key) => key === "to" || key === "status") &&
          (value.status === undefined || typeof value.status === "number")
        ) {
          const status = value.status ?? 307
          if (!REDIRECT_STATUS.includes(status as number))
            throw new ScanError(
              "HAMUR_E1054",
              `meta.redirect in ${shown} has status ${status}; use 301, 302, 303, 307 or 308`,
            )
          found.redirect = { to: value.to, status: status as 301 | 302 | 303 | 307 | 308 }
        } else throw new ScanError("HAMUR_E1055", form)
      } else if (entry.key === "rules") {
        seen.add("rules")
        if (!isObject(value)) throw rulesError(entry.rest, shown)
        for (const key of ["appLayout", "appMiddleware"]) {
          if (key in value)
            throw new ScanError(
              "HAMUR_E1056",
              `meta.rules of ${shown} sets ${key}; set meta.layout or meta.middleware on the page`,
            )
        }
        found.rules = value as RouteRule
      } else if (entry.key === "serverOnly") {
        seen.add("serverOnly")
        if (value !== true) throw new ScanError("HAMUR_E1057", `meta.serverOnly in ${shown} must be the literal true`)
        found.serverOnly = true
      } else if (entry.key === "hydrate") {
        seen.add("hydrate")
        if (value !== "full" && value !== "islands")
          throw new ScanError("HAMUR_E1058", `meta.hydrate in ${shown} must be the literal "full" or "islands"`)
        found.hydrate = value
      } else if (entry.key === "title") {
        seen.add("title")
        if (typeof value === "string") found.title = value
      }
    }
  }
  if (found.hydrate === "islands") {
    const off =
      ssr && ssr.value !== true
        ? ["meta.ssr", ssr.value]
        : found.rules?.ssr !== undefined && found.rules.ssr !== true
          ? ["meta.rules.ssr", found.rules.ssr]
          : undefined
    if (off)
      throw new ScanError(
        "HAMUR_E1059",
        `meta.hydrate: "islands" in ${shown} needs ssr, but ${off[0]} is ${off[1] === undefined ? "not the literal true" : JSON.stringify(off[1])}`,
      )
  }
  if (found.serverOnly && found.hydrate === "islands")
    throw new ScanError(
      "HAMUR_E1060",
      `${shown} sets meta.serverOnly and meta.hydrate: "islands"; an island page already renders on the server only`,
    )
  if (found.redirect && found.rules?.redirect !== undefined)
    throw new ScanError("HAMUR_E1061", `${shown} sets meta.redirect and meta.rules.redirect; set one of them`)
  if (setsScripts && found.rules?.scripts !== undefined)
    throw new ScanError("HAMUR_E1062", `${shown} sets meta.scripts and meta.rules.scripts; set one of them`)
  return found
}

const exportScanner = new Bun.Transpiler({ loader: "js" })

/** The stylesheets a page file imports itself, as written. */
export function cssImportsOf(file: string, source: string): string[] {
  return transpiledScripts(file, source).flatMap((code) =>
    exportScanner.scan(code).imports.flatMap(({ path }) => (/\.css(?:\?.*)?$/.test(path) ? [path] : [])),
  )
}

/**
 * What the client build holds of a server-only page: its `meta`, which must be a literal object since the build writes it
 * as read, and the stylesheets the page file imports itself. The page may export only its component and `meta`, and `meta.ssr` or
 * `meta.rules.ssr` may not turn its server render off, so nothing of the page module is needed in the browser.
 */
export function serverPageOf(
  file: string,
  source: string,
  shown: string,
): { meta: Record<string, unknown>; css: string[] } {
  let meta: Record<string, unknown> | undefined
  const css: string[] = []
  for (const code of transpiledScripts(file, source, shown)) {
    const scanned = exportScanner.scan(code)
    const extra = scanned.exports.filter((name) => name !== "default" && name !== "meta")
    if (extra.length)
      throw new ScanError(
        "HAMUR_E1063",
        `${shown} is a server-only page and exports ${extra.join(", ")}; a server-only page exports only its component and meta`,
      )
    for (const { path } of scanned.imports) if (/\.css(?:\?.*)?$/.test(path)) css.push(path)
    const start = metaStart(code)
    if (start === undefined) continue
    const found = literalAt(code, start - 1)
    if (!found || !isObject(found.value)) {
      const path = nonLiteralPath(code, start - 1, [])
      throw new ScanError(
        "HAMUR_E1064",
        path[0] === "middleware"
          ? `meta.middleware of the server-only page ${shown} must be a literal; the client build holds its meta as written, so put the page's middleware in a _meta.ts of its folder`
          : path.length
            ? `meta.${path.join(".")} of the server-only page ${shown} must be a literal; the client build holds its meta as written`
            : `meta of the server-only page ${shown} must be a literal object; the client build holds it as written`,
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
        `${shown} sets meta.serverOnly and ${key}: ${JSON.stringify(value)}; a server-only page is its server render`,
      )
  }
  return { meta: meta ?? {}, css }
}

const read = new WeakMap<RouteRecord, MetaLiterals & { parents?: false }>()

/** What the scan read from the page file of `record`, kept for the dev server's checks. */
export function readLiterals(record: RouteRecord): MetaLiterals & { parents?: false } {
  return read.get(record) ?? {}
}

export function setReadLiterals(record: RouteRecord, literals: MetaLiterals & { parents?: false }): void {
  read.set(record, literals)
}

const recordsOf = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [route, ...recordsOf(route.children)])

/** Dev: whether one of the saved `files` is a scanned page whose literal meta keys (`parents`, `path`, `alias`, `redirect`, `rules`, `serverOnly`, `hydrate`) now differ from the scan, or no longer read as literals. */
export async function metaLiteralsChanged(routes: RouteRecord[], files: string[]): Promise<boolean> {
  const records = new Map(recordsOf(routes).map((route) => [route.file, route]))
  const changed = await Promise.all(
    files.map(async (file) => {
      const record = records.get(file)
      if (!record) return false
      try {
        const source = await Bun.file(file).text()
        const now = {
          ...metaLiteralsOf(file, source, file),
          ...(parentsOf(file, source, file) === false ? { parents: false as const } : {}),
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
    if (segment.kind === "mixed")
      throw new ScanError(
        "HAMUR_E1066",
        `${key} in ${shown}: the path ${pattern} has a segment mixing text and a param, which a route rule cannot match; use whole-segment params`,
      )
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
    for (const pattern of [route.path, ...(route.aliases ?? [])].map((path) => rulePattern(path, shown, key))) {
      rules[pattern] ??= {
        ...(route.rules ? (structuredClone(route.rules) as RouteRule) : {}),
        ...(route.redirect ? { redirect: { ...route.redirect } } : {}),
      }
    }
  }
  return rules
}

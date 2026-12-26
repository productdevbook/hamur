import { constants } from "node:fs"
import {
  copyFile,
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  rmdir,
  stat,
  writeFile,
} from "node:fs/promises"
import { basename, dirname, extname, isAbsolute, join, posix, relative, resolve, sep } from "node:path"
import {
  applyEdits,
  closing,
  findCalls,
  jsxOf,
  mask,
  members,
  parseImports,
  scriptBlocks,
  type Edit,
  type ImportBinding,
  type ImportStatement,
} from "../../build/source-scan.ts"
import { literalOf } from "../../scan/page-meta.ts"
import { SCRIPT_FILE, SCRIPT_LOADERS } from "../../scan/pages.ts"
import { CliError } from "../types.ts"
import { importName } from "../../config/imports.ts"
import { isPlainObject } from "../../shared/merge.ts"
import { unifiedDiff, writeAtomically } from "../upgrade.ts"
import { configFunction } from "../config-edit.ts"
import type { FixResult, Match, MigrationRow, MigrationSource, SourceFile, Status } from "./types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"
import { LeftError } from "./load-file.ts"
import { moduleRows } from "./modules.ts"

export const REPORT = "hamur-migration.md"

const EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte", ".astro"])
const NO_AUTO_IMPORT = "used without an import; Hamur has no auto-imports"
const REMOVED_ALIAS = 'the ~ and @ aliases were removed; add "#app/*": "./app/*" to package.json imports'
const UNKNOWN = "not in the migration table"
const NOT_LITERAL = "value is not a literal; move it by hand"
const DOOR = "server/index.ts"
const UNREADABLE = "its code could not be told apart from its strings and comments; rewrite it by hand"

/** One row of the report, one item of the source in one file. */
export interface Use {
  path: string
  lines: number[]
  source: string
  hamur: string
  status: Status
  note?: string
  rewrite: boolean
  /** Where `--write` leaves a use it does not rewrite, when that is another place. */
  now?: { path: string; lines: number[] }
}

export interface Migration {
  files: number
  uses: Use[]
  /** `to` is where `--write` moves an asset, as it is. */
  notRead: Array<{ path: string; reason: string; to?: string }>
}

/** One file `--write` writes: rewritten in place, moved (`to` differs from `path`), created (`before` is `undefined`), deleted (`remove`, `before` is its text), or moved as bytes (`binary`, never read as text). */
export interface Change {
  path: string
  to: string
  before?: string
  after: string
  remove?: true
  binary?: true
}

export interface Plan {
  migration: Migration
  /** In path order. */
  changes: Change[]
}

type Item = Omit<Use, "path" | "lines" | "now">
type Span = { start: number; end: number }

/** How `--write` rewrites one occurrence. */
type Fix =
  | { kind: "name"; name: string; to: string; from: string; default: boolean; range: number; type?: true }
  | { kind: "element"; name: string; to: string; from: string; default: boolean }
  | { kind: "binding"; statement: number; binding: ImportBinding; from: string; name?: string; range: number }
  | { kind: "type"; statement: number; imported: string; local: string; to: string; from: string; range: number }
  | { kind: "key"; key: Span; member: Span; colon: number; path: string; to: string; object: Holder }
  | { kind: "move"; to: string; transform?: string }
  | { kind: "transform"; name: string }
  | { kind: "remove"; member: Span; object: Holder }
  | { kind: "module"; entry: Span; from: string; local: string }
  | { kind: "delete"; span: Span }
  | { kind: "delete-file" }

/** The transform a fix runs: a `transform` fix, or a `move` that also runs one. */
const transformOf = (fix: Fix | undefined): string | undefined =>
  fix?.kind === "transform" ? fix.name : fix?.kind === "move" ? fix.transform : undefined

/** An object literal of the config, and the member of the object around it whose value it is. */
interface Holder {
  open: number
  close: number
  holder?: { member: Span; open: number; close: number }
}

type Found = { item: Item; at: number; fix?: Fix }

function sourceOf(match: Match): string {
  switch (match.kind) {
    case "import":
      return match.name ?? match.from
    case "element":
      return `<${match.name}>`
    case "config":
      return match.key
    case "file":
      return match.glob
    case "dependency":
      return match.below === true && match.name.startsWith("@") && !match.name.includes("/")
        ? `${match.name}/*`
        : match.name
    case "property":
      return `.${match.name}`
    case "directive":
      return JSON.stringify(match.name)
    case "query":
      return `?${match.name}`
    default:
      return match.name
  }
}

const item = (source: string, hamur: string, status: Status, note: string | undefined, rewrite: boolean): Item => ({
  source,
  hamur,
  status,
  note,
  rewrite,
})
const itemOf = (row: MigrationRow, note = row.note, rewrite = row.rewrite !== undefined): Item =>
  item(sourceOf(row.match), row.hamur, row.status, note, rewrite)
const unknown = (source: string, note = UNKNOWN): Item => item(source, "–", "none", note, false)
const own = (source: string, name: string, from: string): Item =>
  item(source, `\`${name}\` (\`${from}\`)`, "manual", NO_AUTO_IMPORT, true)

const blank = (text: string): string => text.replace(/[^\r\n]/g, " ")

/** Whether the brackets of masked code balance, counted as `closing` counts them. */
function balanced(masked: string): boolean {
  let depth = 0
  for (const c of masked) {
    if (c === "(" || c === "[" || c === "{") depth++
    else if ((c === ")" || c === "]" || c === "}") && --depth < 0) return false
  }
  return depth === 0
}
const nameRegExp = (name: string): string => name.replace(/\$/g, "\\$")
export const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

export function lineAt(source: string): (offset: number) => number {
  const starts = [0]
  for (let i = source.indexOf("\n"); i !== -1; i = source.indexOf("\n", i + 1)) starts.push(i + 1)
  return (offset) => {
    let low = 0
    let high = starts.length - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (starts[middle]! <= offset) low = middle
      else high = middle - 1
    }
    return low + 1
  }
}

const TEMPLATE_NOISE = /<!--[\s\S]*?-->|<style\b[^>]*>[\s\S]*?<\/style>/g
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/

/** Where code is: a script file is code throughout; a `.vue` or `.svelte` file's `<script>` blocks, an `.astro` file's frontmatter, and a template around them. */
export function sourceFile(path: string, source: string, aliases?: SourceFile["aliases"]): SourceFile {
  const file = codeRanges(path, source)
  return aliases ? { ...file, aliases } : file
}

const MARKDOWN_FILE = /\.mdx?$/

/** The `import` and `export` blocks of a Markdown or MDX file, each from its first line to the blank line after it; a fenced code block holds none. */
function markdownCode(source: string): SourceFile["code"] {
  const ranges: SourceFile["code"] = []
  let fence: string | undefined
  let start: number | undefined
  let at = 0
  for (const line of source.split("\n")) {
    const end = at + line.length
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]
    if (start === undefined && marker) {
      if (!fence) fence = marker[0]!
      else if (marker[0] === fence) fence = undefined
    } else if (!fence) {
      if (start === undefined && /^(?:import|export)\s/.test(line)) start = at
      else if (start !== undefined && line.trim() === "") {
        ranges.push({ start, end: at, lang: "jsx" })
        start = undefined
      }
    }
    at = end + 1
  }
  if (start !== undefined) ranges.push({ start, end: source.length, lang: "jsx" })
  return ranges
}

function codeRanges(path: string, source: string): SourceFile {
  if (MARKDOWN_FILE.test(path)) {
    const code = markdownCode(source)
    let masked = ""
    let from = 0
    for (const range of code) {
      masked += blank(source.slice(from, range.start)) + mask(source.slice(range.start, range.end), { jsx: true })
      from = range.end
    }
    return { path, source, masked: masked + blank(source.slice(from)), code, template: [] }
  }
  const script = SCRIPT_FILE.exec(path)
  if (script)
    return {
      path,
      source,
      masked: mask(source, { jsx: jsxOf(path) }),
      code: [{ start: 0, end: source.length, lang: SCRIPT_LOADERS[script[1]!]! }],
      template: [],
    }
  let code: SourceFile["code"]
  const template: SourceFile["template"] = []
  if (path.endsWith(".astro")) {
    const front = FRONTMATTER.exec(source)
    const start = front ? front[0].indexOf("\n") + 1 : 0
    code = front ? [{ start, end: start + front[1]!.length, lang: "ts" }] : []
    template.push({ start: front ? front[0].length : 0, end: source.length })
  } else {
    const blocks = scriptBlocks(source)
    code = blocks.map(({ start, end, lang }) => ({ start, end, lang }))
    let at = 0
    for (const { start, end, tag, close } of blocks) {
      if (start - tag.length > at) template.push({ start: at, end: start - tag.length })
      at = end + close.length
    }
    if (at < source.length) template.push({ start: at, end: source.length })
  }
  const parts = [
    ...code.map((range) => ({
      ...range,
      text: mask(source.slice(range.start, range.end), { jsx: range.lang !== "ts" }),
    })),
    ...template.map((range) => ({
      ...range,
      text: source.slice(range.start, range.end).replace(TEMPLATE_NOISE, blank),
    })),
  ].sort((a, b) => a.start - b.start)
  let masked = ""
  let at = 0
  for (const part of parts) {
    masked += blank(source.slice(at, part.start)) + part.text
    at = part.end
  }
  return { path, source, masked: masked + blank(source.slice(at)), code, template }
}

export async function collect(
  dir: string,
  source: Pick<MigrationSource, "config" | "dirs" | "skip" | "extensions" | "assets">,
  whole = false,
): Promise<{ files: string[]; notRead: Migration["notRead"]; config?: string; assets: Map<string, string> }> {
  const files: string[] = []
  const notRead: Migration["notRead"] = []
  const assets = new Map<string, string>()
  const skip = new Set(source.skip)
  const extensions = new Set([...EXTENSIONS, ...(source.extensions ?? [])])
  const seen = new Set<string>()
  const visit = async (path: string, named: boolean): Promise<void> => {
    if (seen.has(path)) return
    seen.add(path)
    const stats = await lstat(join(dir, path)).catch(() => undefined)
    if (!stats) return
    if (stats.isSymbolicLink()) notRead.push({ path, reason: "a symbolic link" })
    else if (stats.isDirectory()) {
      const names = (await readdir(join(dir, path))).sort()
      if (path !== "" && whole && names.includes("package.json")) return
      for (const name of names)
        if (!skip.has(name) && !name.startsWith(".") && (path !== "" || !skip.has(`/${name}`)))
          await visit(path === "" ? name : `${path}/${name}`, false)
    } else if (stats.isFile() && (named || extensions.has(extname(path))) && path !== REPORT) files.push(path)
    else if (
      stats.isFile() &&
      path !== REPORT &&
      (source.assets?.extensions.includes(extname(path)) || source.assets?.extensions.includes("*"))
    ) {
      const to = source.assets.to(path)
      if (to !== undefined) {
        assets.set(path, to)
        notRead.push({ path, reason: `an asset; \`--write\` moves it to ${to}`, to })
      }
    }
  }
  let config: string | undefined
  for (const name of source.config) {
    if (!(await lstat(join(dir, name)).catch(() => undefined))) continue
    await visit(name, true)
    if (files.includes(name)) config = name
    break
  }
  await visit("package.json", true)
  for (const entry of source.dirs) await visit(entry, true)
  return { files, notRead, config, assets }
}

const transpilers = new Map<string, Bun.Transpiler>()
function transpiler(loader: "js" | "jsx" | "ts" | "tsx"): Bun.Transpiler {
  let found = transpilers.get(loader)
  if (!found) transpilers.set(loader, (found = new Bun.Transpiler({ loader })))
  return found
}

const OWN_EXPORTS = /^(?:app\/)?(composables|utils|stores)\/([^/]+)\.([cm]?[jt]sx?)$/
const OWN_SERVER_EXPORTS = /^server\/utils\/.+\.([cm]?[jt]sx?)$/
const OWN_SHARED_EXPORTS = /^shared\/(?:utils|types)\/[^/]+\.([cm]?[jt]sx?)$/
const EXPORTED_TYPE =
  /(?<![\w$.])export\s+(?:interface|type)\s+([A-Za-z_$][\w$]*)\s*[<{=]|(?<![\w$.])export\s+interface\s+([A-Za-z_$][\w$]*)\s+extends\b/g
/** The package whose module imports the exports of `stores/` for the app. */
const STORES = "@pinia/nuxt"
const OWN_COMPONENT = /^(?:app\/)?components\/(.+)\.vue$/
const pascal = (text: string): string =>
  text
    .split(/[-_.]/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join("")

/** Nuxt's name for `components/<path>.vue`: its folders and file in PascalCase, a folder dropped when the file name starts with it. */
export function componentName(path: string): string {
  const parts = path.split("/").map(pascal)
  const file = parts.pop()!
  if (file === "Index" && parts.length) return parts.join("")
  if (parts.length && file.startsWith(parts[parts.length - 1]!)) parts.pop()
  return parts.join("") + file
}

const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()

/** A name the file uses, what the report says of it, and the import `--write` adds for it. */
interface Entry {
  item: Item
  to?: string
  from?: string
  default?: boolean
  transform?: string
  call?: boolean
  type?: true
  /** A file of the app that each file imports by a relative path. */
  file?: string
}

function entryOf(row: MigrationRow, name: string): Entry {
  const { rewrite } = row
  const call = row.match.kind === "global" && row.match.call === true
  if (rewrite?.kind === "transform") return { item: itemOf(row), transform: rewrite.name, call }
  if (rewrite?.kind === "add-import") return { item: itemOf(row), to: name, from: rewrite.from, call }
  if (rewrite?.kind === "import") return { item: itemOf(row), to: rewrite.name ?? name, from: rewrite.from, call }
  return { item: itemOf(row), call }
}

/** The names a script exports, and its exported types; none when it does not parse. */
function exportedBy(text: string, ext: string): { names: string[]; types: string[] } {
  try {
    const names = transpiler(SCRIPT_LOADERS[ext]!).scan(text).exports
    const types = [...mask(text, { jsx: ext.endsWith("x") }).matchAll(EXPORTED_TYPE)].map(
      (found) => found[1] ?? found[2]!,
    )
    return { names, types: types.filter((name) => !names.includes(name)) }
  } catch {
    return { names: [], types: [] }
  }
}

interface OwnNames {
  exports: Map<string, Entry>
  /** The exports of `server/utils/`. */
  serverExports: Map<string, Entry>
  /** The exports of `shared/utils/` and `shared/types/`, for both sides. */
  sharedExports: Map<string, Entry>
  components: Map<string, Entry>
}

/** What Nuxt imports for the app from its own `composables/`, `utils/`, `stores/`, `components/`, `server/utils/` and `shared/` (each is a manual row). */
function ownNames(texts: Map<string, string>, dependencies: ReadonlySet<string>): OwnNames {
  const exports = new Map<string, Entry>()
  const serverExports = new Map<string, Entry>()
  const sharedExports = new Map<string, Entry>()
  const components = new Map<string, Entry>()
  for (const [path, text] of texts) {
    const server = OWN_SERVER_EXPORTS.exec(path)
    const shared = OWN_SHARED_EXPORTS.exec(path)
    if (server || shared) {
      const into = server ? serverExports : sharedExports
      const { names, types } = exportedBy(text, (server ?? shared)![1]!)
      const from = server ? path : `#${path}`
      for (const name of [...names, ...types])
        if (name !== "default" && !into.has(name))
          into.set(name, {
            item: own(name, name, from),
            to: name,
            from,
            ...(types.includes(name) ? { type: true as const } : {}),
            ...(server ? { file: path } : {}),
          })
      continue
    }
    const exported = OWN_EXPORTS.exec(path)
    if (exported && (exported[1] !== "stores" || dependencies.has(STORES))) {
      const [, dir, base, ext] = exported
      const { names } = exportedBy(text, ext!)
      for (const name of names) {
        const local = name === "default" ? pascal(base!).replace(/^./, (first) => first.toLowerCase()) : name
        const from = `#app/${dir}/${base}.${ext}`
        if (!exports.has(local))
          exports.set(local, { item: own(local, local, from), to: local, from, default: name === "default" })
      }
    }
    const component = OWN_COMPONENT.exec(path)
    if (component) {
      const name = componentName(component[1]!)
      const from = `#app/components/${component[1]}.vue`
      if (!components.has(name))
        components.set(name, { item: own(`<${name}>`, name, from), to: name, from, default: true })
    }
  }
  return { exports, serverExports, sharedExports, components }
}

const DECLARATION =
  /(?<![\w$.])(?:function\s*\*?\s*|(?:class|interface|type|enum)\s+|(?:const|let|var)\s+)([A-Za-z_$][\w$]*)/g

/** The names a range of masked code declares outside every brace. */
function declared(masked: string): Set<string> {
  const depth: number[] = []
  let level = 0
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] === "}") level--
    depth.push(level)
    if (masked[i] === "{") level++
  }
  const names = new Set<string>()
  for (const found of masked.matchAll(DECLARATION)) if (depth[found.index] === 0) names.add(found[1]!)
  return names
}

interface Context {
  source: MigrationSource
  config?: string
  /** The call in `config` that takes the config, when it is not the default export. */
  configCall?: string
  own: OwnNames
  globs: Array<[Bun.Glob, MigrationRow]>
  paths: Set<string>
  texts: ReadonlyMap<string, string>
  /** The `dependencies` and `devDependencies` of `package.json`. */
  dependencies: Set<string>
}

function sideOf(path: string, context: Context): "app" | "server" | undefined {
  if (path.startsWith("server/")) return "server"
  if (path === "package.json" || path === context.config || path.startsWith("shared/")) return undefined
  return "app"
}

/** The names of an `import type { … }` statement. */
function typeOnlyNames(source: string, statement: ImportStatement): Array<{ imported: string; local: string }> {
  if (!statement.typeOnly || !statement.clause) return []
  const named = /\{([^{}]*)\}/.exec(source.slice(statement.clause.start, statement.clause.end))?.[1] ?? ""
  return named
    .split(",")
    .map((part) => /^\s*([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?/.exec(part))
    .flatMap((found) => (found ? [{ imported: found[1]!, local: found[2] ?? found[1]! }] : []))
}

/** The top-level imports of each code range of `file`, with offsets in the file. */
export function importsOf(file: SourceFile): ImportStatement[][] {
  return file.code.map((range) =>
    parseImports(file.source.slice(range.start, range.end), file.masked.slice(range.start, range.end)).map(
      (statement) => ({
        ...statement,
        start: range.start + statement.start,
        end: range.start + statement.end,
        clause: statement.clause && {
          start: range.start + statement.clause.start,
          end: range.start + statement.clause.end,
        },
      }),
    ),
  )
}

const EXPORTED =
  /(?<![\w$.])export\s+(?:(?:async\s+)?function\b\s*\*?\s*|(?:const|let|var|class)\s+)([A-Za-z_$][\w$]*)|(?<![\w$.])export\s*\{([^{}]*)\}/g

/** The names masked code exports by a declaration or an export list, each at the offset of its `export`. */
export function exportsOf(masked: string): Array<{ name: string; at: number }> {
  const found: Array<{ name: string; at: number }> = []
  for (const match of masked.matchAll(EXPORTED)) {
    if (match[1]) found.push({ name: match[1], at: match.index })
    else
      for (const part of match[2]!.split(","))
        if (part.trim()) found.push({ name: part.trim().split(/\s+/).at(-1)!, at: match.index })
  }
  return found
}

/** Each `async` default export of masked code: a function written in place, or one the export names. */
function asyncDefaults(masked: string): Array<{ name: string; at: number }> {
  return [...masked.matchAll(/(?<![\w$.])export\s+default\s+(async(?![\w$])|[A-Za-z_$][\w$]*)/g)]
    .filter(
      ([, name]) =>
        name === "async" ||
        new RegExp(
          `(?<![\\w$.])(?:async\\s+function\\s+${nameRegExp(name!)}(?![\\w$])|const\\s+${nameRegExp(name!)}\\s*(?::[^=]*)?=\\s*async(?![\\w$]))`,
        ).test(masked),
    )
    .map((found) => ({ name: "async default", at: found.index }))
}

/** The directive `name` (`"use client"`) at each place a directive can stand in the code range: the start, after `{` or `;`, or after another directive. */
function directivesOf(file: SourceFile, range: { start: number; end: number }, name: string): number[] {
  const found: number[] = []
  for (const quote of ['"', "'"]) {
    const text = `${quote}${name}${quote}`
    for (
      let at = file.source.indexOf(text, range.start);
      at !== -1 && at + text.length <= range.end;
      at = file.source.indexOf(text, at + 1)
    ) {
      if (file.masked[at] !== quote) continue
      const before = file.masked.slice(range.start, at).trimEnd()
      const after = /^[ \t]*(.?)/.exec(file.masked.slice(at + text.length, range.end))![1]!
      if ((before === "" || /[{;"']$/.test(before)) && /^[;\r\n]?$/.test(after)) found.push(at)
    }
  }
  return found.sort((a, b) => a - b)
}

/** The lines of the directive at `at` (`"use client"`, `length` with its quotes), and the blank line after them, when it stands alone on its lines. */
function directiveLines(source: string, at: number, length: number): Span | undefined {
  const start = source.lastIndexOf("\n", at - 1) + 1
  if (!/^[ \t]*$/.test(source.slice(start, at))) return undefined
  const rest = /^[ \t]*;?[ \t]*(?:\r?\n|$)/.exec(source.slice(at + length))
  if (!rest) return undefined
  const end = at + length + rest[0].length
  const blank = /^[ \t]*\r?\n/.exec(source.slice(end))
  return { start, end: end + (blank?.[0].length ?? 0) }
}

/** The prefix of the name a `renames` result has among the results of a file. */
const RENAME = "rename:"

/** A use of a name that a result of its file gives another place. */
function placed(entry: Found, results: ReadonlyMap<string, FixResult>): Found {
  const { fix } = entry
  if (fix?.kind !== "name" && fix?.kind !== "binding") return entry
  const source = fix.kind === "name" ? fix.name : fix.binding.imported
  for (const { names } of results.values()) {
    const place = names && Object.hasOwn(names, source) ? names[source]! : undefined
    if (!place) continue
    if ("left" in place) return { at: entry.at, item: { ...entry.item, note: place.left, rewrite: false } }
    const { to, from, note } = place
    return {
      at: entry.at,
      item: { ...entry.item, hamur: `\`${to}\` (\`${from}\`)`, status: "manual", note },
      fix: fix.kind === "name" ? { ...fix, to, from } : { ...fix, name: to, from },
    }
  }
  return entry
}

const fixOf = (entry: Entry, name: string, range: number): Fix | undefined =>
  entry.transform
    ? { kind: "transform", name: entry.transform }
    : entry.from && entry.to
      ? {
          kind: "name",
          name,
          to: entry.to,
          from: entry.from,
          default: entry.default === true,
          range,
          ...(entry.type ? { type: true as const } : {}),
        }
      : undefined

/** The entry for the file `path`: an entry of `server/utils/` is imported by its path from there, and is no import in its own file. */
function entryIn(path: string, entry: Entry): Entry | undefined {
  if (entry.file === undefined) return entry.from === `#${path}` ? undefined : entry
  if (entry.file === path) return undefined
  const to = posix.relative(posix.dirname(path), entry.file)
  const from = to.startsWith(".") ? to : `./${to}`
  return { ...entry, from, item: own(entry.to!, entry.to!, from) }
}

function codeUses(file: SourceFile, context: Context): Found[] {
  const { rows, specifiers } = context.source
  const found: Found[] = []
  const side = sideOf(file.path, context)
  const locals = new Set<string>()
  const statements: Array<[number, number]> = []
  const imports = importsOf(file)
  file.code.forEach((range, index) => {
    for (const name of declared(file.masked.slice(range.start, range.end))) locals.add(name)
    for (const statement of imports[index]!) {
      const at = statement.start
      statements.push([at, statement.end])
      for (const { local } of [...statement.bindings, ...typeOnlyNames(file.source, statement)]) locals.add(local)
      const alias = context.source.id === "nuxt" ? /^[~@]\/(.*)$/.exec(statement.specifier) : null
      if (alias) {
        found.push({ item: item(statement.specifier, `\`#app/${alias[1]}\``, "manual", REMOVED_ALIAS, false), at })
        continue
      }
      const query = /\?([^?&=/]+)$/.exec(statement.specifier)?.[1]
      for (const row of rows)
        if (row.match.kind === "query" && row.match.name === query) found.push({ item: itemOf(row), at })
      const matching = rows.filter(
        (row) =>
          row.match.kind === "import" &&
          (row.match.from === statement.specifier ||
            (row.match.below === true && statement.specifier.startsWith(`${row.match.from}/`))),
      )
      if (!matching.length) {
        const installed = dependencyRow(rows, statement.specifier)
        if (installed) {
          found.push({ item: itemOf(installed, installed.note, false), at })
          continue
        }
        if (!specifiers.test(statement.specifier)) continue
      }
      const rowOf = (name?: string) => matching.find((row) => row.match.kind === "import" && row.match.name === name)
      const owned = specifiers.test(statement.specifier)
      if (!statement.bindings.length) {
        const types = typeOnlyNames(file.source, statement)
        if (types.some(({ imported }) => rowOf(imported))) {
          for (const { imported, local } of types) {
            const row = rowOf(imported) ?? rowOf()
            if (!row) {
              if (owned) found.push({ item: unknown(imported), at })
              continue
            }
            const { rewrite } = row
            const fix: Fix | undefined =
              rewrite?.kind === "transform"
                ? { kind: "transform", name: rewrite.name }
                : rewrite?.kind === "import"
                  ? {
                      kind: "type",
                      statement: statement.start,
                      imported,
                      local,
                      to: rewrite.name ?? imported,
                      from: rewrite.from,
                      range: index,
                    }
                  : undefined
            found.push({ item: itemOf(row, row.note, fix !== undefined), at, fix })
          }
          continue
        }
        const row = rowOf()
        const transform = row?.rewrite?.kind === "transform" ? row.rewrite.name : undefined
        if (row || owned)
          found.push({
            item: row ? itemOf(row, row.note, transform !== undefined) : unknown(statement.specifier),
            at,
            fix: transform === undefined ? undefined : { kind: "transform", name: transform },
          })
        continue
      }
      for (const binding of statement.bindings) {
        const row = rowOf(binding.imported) ?? rowOf()
        if (!row) {
          if (owned)
            found.push({ item: unknown(binding.kind === "named" ? binding.imported : statement.specifier), at })
          continue
        }
        const rewrite =
          row.rewrite?.kind === "import" &&
          (row.match.kind === "import" && row.match.name === undefined && row.rewrite.name !== undefined
            ? binding.imported === "default"
            : binding.kind === "named")
            ? row.rewrite
            : undefined
        const transform = row.rewrite?.kind === "transform" ? row.rewrite.name : undefined
        found.push({
          item: itemOf(row, row.note, rewrite !== undefined || transform !== undefined),
          at,
          fix: rewrite
            ? {
                kind: "binding",
                statement: statement.start,
                binding,
                from: rewrite.from,
                name: rewrite.name,
                range: index,
              }
            : transform
              ? { kind: "transform", name: transform }
              : undefined,
        })
      }
    }
  })
  const outsideImports = (at: number) => !statements.some(([start, end]) => at >= start && at < end)
  const globals = new Map<string, Entry>()
  for (const row of rows) {
    if (row.match.kind !== "global" || (row.match.side && row.match.side !== side) || globals.has(row.match.name))
      continue
    if (
      row.when &&
      (context.own.exports.has(row.match.name) || !row.when.some((name) => context.dependencies.has(name)))
    )
      continue
    globals.set(row.match.name, entryOf(row, row.match.name))
  }
  for (const names of [
    ...(side === "app" ? [context.own.exports] : side === "server" ? [context.own.serverExports] : []),
    context.own.sharedExports,
  ])
    for (const [name, entry] of names) {
      const here = entryIn(file.path, entry)
      if (here && !globals.has(name)) globals.set(name, here)
    }
  const calls = rows.filter((row) => row.match.kind === "call")
  const exportRows = new Map(
    rows.flatMap((row): Array<[string, MigrationRow]> => (row.match.kind === "export" ? [[row.match.name, row]] : [])),
  )
  const directives = rows.filter(
    (row): row is MigrationRow & { match: { kind: "directive"; name: string } } => row.match.kind === "directive",
  )
  file.code.forEach((range, index) => {
    const exporting = file.masked.slice(range.start, range.end)
    for (const exported of [...exportsOf(exporting), ...asyncDefaults(exporting)]) {
      const row = exportRows.get(exported.name)
      if (row?.match.kind === "export" && (row.match.files?.test(file.path) ?? true))
        found.push({
          item: itemOf(row),
          at: range.start + exported.at,
          fix: row.rewrite?.kind === "transform" ? { kind: "transform", name: row.rewrite.name } : undefined,
        })
    }
    for (const row of directives)
      for (const at of directivesOf(file, range, row.match.name)) {
        const span =
          row.rewrite?.kind === "remove" ? directiveLines(file.source, at, row.match.name.length + 2) : undefined
        found.push({
          item: itemOf(row, row.note, span !== undefined),
          at,
          fix: span && { kind: "delete", span },
        })
      }
    const masked = file.masked.slice(range.start, range.end)
    for (const [name, entry] of globals) {
      if (locals.has(name)) continue
      for (const use of masked.matchAll(
        new RegExp(`(?<![\\w$.])${nameRegExp(name)}(?![\\w$])${entry.call ? "(?=\\s*\\()" : "(?!\\s*\\??\\s*:)"}`, "g"),
      )) {
        if (outsideImports(range.start + use.index))
          found.push({ item: entry.item, at: range.start + use.index, fix: fixOf(entry, name, index) })
      }
    }
    for (const row of calls) {
      const name = sourceOf(row.match)
      if (locals.has(name)) continue
      for (const call of findCalls(masked, [nameRegExp(name)]))
        found.push({ item: itemOf(row, row.note, false), at: range.start + call.start })
    }
  })
  if (file.template.length) {
    const tags = new Map<string, Entry>()
    for (const row of rows) if (row.match.kind === "element") tags.set(row.match.name, entryOf(row, row.match.name))
    if (side === "app") for (const [name, entry] of context.own.components) if (!tags.has(name)) tags.set(name, entry)
    for (const range of file.template) {
      const masked = file.masked.slice(range.start, range.end)
      for (const [name, entry] of tags) {
        if (locals.has(name)) continue
        for (const use of masked.matchAll(new RegExp(`<(?:${name}|${kebab(name)})(?=[\\s/>])`, "g"))) {
          const fix: Fix | undefined = entry.transform
            ? { kind: "transform", name: entry.transform }
            : entry.from && entry.to
              ? { kind: "element", name, to: entry.to, from: entry.from, default: entry.default === true }
              : undefined
          found.push({ item: entry.item, at: range.start + use.index, fix })
        }
      }
      for (const row of rows) {
        if (row.match.kind !== "attribute") continue
        const name = row.match.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        for (const use of masked.matchAll(new RegExp(`(?<=\\s)${name}(?![\\w:-])`, "g")))
          found.push({ item: itemOf(row), at: range.start + use.index })
      }
    }
  }
  for (const row of rows) {
    if (row.match.kind !== "property") continue
    for (const { start, end } of [...file.code, ...file.template])
      for (const use of file.masked
        .slice(start, end)
        .matchAll(new RegExp(`(?<=\\.)${nameRegExp(row.match.name)}(?![\\w$])`, "g")))
        found.push({ item: itemOf(row), at: start + use.index })
  }
  return found
}

/** The object literal that `export default` (or `module.exports =`) gives, directly, through one call or through one `const`; with `name`, the one that the call `name({ … })` takes. */
function configLiteral(masked: string, name?: string): { open: number } | { at: number } | undefined {
  if (name !== undefined) {
    const call = new RegExp(`(?<![\\w$.])${nameRegExp(name)}\\s*\\(\\s*`).exec(masked)
    if (!call || masked[call.index + call[0].length] === ")") return undefined
    const open = call.index + call[0].length
    return masked[open] === "{" && closing(masked, open) !== -1 ? { open } : { at: call.index }
  }
  const exported = /(?<![\w$.])export\s+default\s+|(?<![\w$.])module\.exports\s*=\s*/.exec(masked)
  if (!exported) return { at: 0 }
  const from = (at: number, binding: boolean): number | undefined => {
    if (masked[at] === "{") return at
    const call = /^[A-Za-z_$][\w$]*\s*\(\s*/.exec(masked.slice(at))
    if (call) return masked[at + call[0].length] === "{" ? at + call[0].length : undefined
    const name = /^[A-Za-z_$][\w$]*/.exec(masked.slice(at))
    if (!name || !binding) return undefined
    const constant = new RegExp(`(?<![\\w$.])const\\s+${nameRegExp(name[0])}\\s*(?::[^=]*)?=\\s*`).exec(masked)
    return constant ? from(constant.index + constant[0].length, false) : undefined
  }
  const open = from(exported.index + exported[0].length, true)
  return open === undefined || closing(masked, open) === -1 ? { at: exported.index } : { open }
}

/** The string literal that starts at the first non-space character from `from`, with a quote on each side and no escape. */
function stringAt(masked: string, source: string, from: number): Span | undefined {
  const start = from + masked.slice(from).search(/\S/)
  const quote = source[start]
  if (masked[start] !== quote || (quote !== '"' && quote !== "'")) return undefined
  const end = source.indexOf(quote, start + 1)
  if (end === -1 || source.slice(start, end).includes("\\")) return undefined
  return { start, end: end + 1 }
}

const KEY = /^\s*(?:([A-Za-z_$][\w$]*)|(["'])( *)\2)\s*:/
const BARE_KEY = /^\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*(?:\(|$)/

function configUses(file: SourceFile, context: Context): Found[] {
  const { source, masked } = file
  const rows = context.source.rows
  const keys = rows.filter(
    (row): row is MigrationRow & { match: Extract<Match, { kind: "config" }> } => row.match.kind === "config",
  )
  const found: Found[] = []
  const literal = configLiteral(masked, context.configCall)
  if (!literal) return found
  const cjs = /(?<![\w$.])module\.exports\s*=/.test(masked)
  if ("at" in literal) {
    found.push({
      item: item(
        context.configCall ?? "export default",
        "`defineConfig` (`hamur`)",
        "manual",
        "the config is not an object literal",
        false,
      ),
      at: literal.at,
    })
    return found
  }
  const longest = (path: string) => {
    let best: (typeof keys)[number] | undefined
    for (const row of keys)
      if (
        (path === row.match.key || path.startsWith(`${row.match.key}.`)) &&
        (!best || row.match.key.length > best.match.key.length)
      )
        best = row
    return best
  }
  const walk = (object: Holder, prefix: string): void => {
    for (const member of members(masked, object.open, object.close)) {
      const text = masked.slice(member.start, member.end)
      const at = member.start + text.search(/\S/)
      const keyed = KEY.exec(text)
      const bare = keyed ? undefined : BARE_KEY.exec(text)
      if (!keyed && !bare) continue
      const key = keyed ? (keyed[1] ?? source.slice(at + 1, at + 1 + keyed[3]!.length)) : bare![1]!
      const path = prefix ? `${prefix}.${key}` : key
      const colon = keyed ? member.start + keyed[0].length - 1 : undefined
      const valueAt = colon === undefined ? undefined : colon + 1 + masked.slice(colon + 1, member.end).search(/\S/)
      const children = keys.some((row) => row.match.key.startsWith(`${path}.`))
      if (valueAt !== undefined && masked[valueAt] === "{" && children) {
        walk(
          {
            open: valueAt,
            close: closing(masked, valueAt),
            holder: { member, open: object.open, close: object.close },
          },
          path,
        )
        continue
      }
      const value = colon === undefined ? undefined : literalOf(source.slice(colon, member.end + 1))
      const row = longest(path)
      if (!row) found.push({ item: unknown(path, children ? NOT_LITERAL : UNKNOWN), at })
      else if (row.status === "none" || row.rewrite?.kind === "remove") {
        const removed = prefix === "" && row.rewrite?.kind === "remove" && row.match.key === path
        found.push({
          item: itemOf(row, row.note, removed),
          at,
          fix: removed ? { kind: "remove", member, object } : undefined,
        })
      } else if (value === undefined) found.push({ item: itemOf(row, row.rewrite ? NOT_LITERAL : row.note, false), at })
      else {
        const to = row.rewrite?.kind === "key" && row.match.key === path ? row.rewrite.to : undefined
        const fix: Fix | undefined =
          to === undefined || to === path || (cjs && path === "modules")
            ? undefined
            : {
                kind: "key",
                key: { start: at, end: at + (keyed![1] ? key.length : key.length + 2) },
                member,
                colon: colon!,
                path,
                to,
                object,
              }
        found.push({
          item: itemOf(row, row.note, row.rewrite !== undefined && (to !== undefined || row.rewrite.kind !== "key")),
          at,
          fix,
        })
      }
      if (path !== "modules" || row?.match.key !== "modules" || !Array.isArray(value) || valueAt === undefined) continue
      const list: Holder = {
        open: valueAt,
        close: closing(masked, valueAt),
        holder: { member, open: object.open, close: object.close },
      }
      const bound = new Set<string>()
      for (const entry of members(masked, list.open, list.close)) {
        const written = literalOf(`:${source.slice(entry.start, entry.end)}}`)
        const name =
          typeof written === "string"
            ? written
            : Array.isArray(written) && typeof written[0] === "string"
              ? written[0]
              : undefined
        if (name === undefined) continue
        const listed = rows.find((candidate) => candidate.match.kind === "module" && candidate.match.name === name)
        const at = entry.start + masked.slice(entry.start, entry.end).search(/\S/)
        let fix: Fix | undefined
        if (!listed || listed.rewrite?.kind === "remove") fix = { kind: "remove", member: entry, object: list }
        else if (listed?.rewrite?.kind === "import" && !cjs) {
          const { from } = listed.rewrite
          const local = importName(from)
          const string = stringAt(masked, source, Array.isArray(written) ? at + 1 : at)
          if (bound.has(from)) fix = { kind: "remove", member: entry, object: list }
          else if (string && !Array.isArray(written) && !new RegExp(`(?<![\\w$.])${local}(?![\\w$])`).test(masked)) {
            fix = { kind: "module", entry: string, from, local }
            bound.add(from)
          }
        }
        found.push({
          item: listed
            ? itemOf(listed, listed.note, fix !== undefined)
            : {
                ...unknown(name, `a module of ${context.source.name} does not run on Hamur; it is not in \`use\``),
                rewrite: true,
              },
          at,
          fix,
        })
      }
    }
  }
  walk({ open: literal.open, close: closing(masked, literal.open) }, "")
  return found
}

function dependencyNames(text: string | undefined): Set<string> {
  const names = new Set<string>()
  if (text === undefined) return names
  let manifest: Record<string, unknown>
  try {
    manifest = JSON.parse(text) as Record<string, unknown>
  } catch {
    return names
  }
  for (const field of ["dependencies", "devDependencies"]) {
    const declaredIn = manifest[field]
    if (isPlainObject(declaredIn)) for (const name of Object.keys(declaredIn)) names.add(name)
  }
  return names
}

function dependencyRow(rows: MigrationRow[], name: string): MigrationRow | undefined {
  return rows.find(
    ({ match }) =>
      match.kind === "dependency" &&
      (match.name === name || (match.below === true && name.startsWith(`${match.name}/`))),
  )
}

function dependencyUses(text: string, context: Context): Found[] {
  let manifest: Record<string, unknown>
  try {
    manifest = JSON.parse(text) as Record<string, unknown>
  } catch {
    return []
  }
  const found: Found[] = []
  for (const field of ["dependencies", "devDependencies"]) {
    const declaredIn = manifest[field]
    if (!declaredIn || typeof declaredIn !== "object") continue
    const from = text.indexOf(`"${field}"`)
    for (const name of Object.keys(declaredIn)) {
      const row = dependencyRow(context.source.rows, name)
      if (!row && !context.source.specifiers.test(name)) continue
      const key = new RegExp(`${JSON.stringify(name).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\s*:`, "g")
      key.lastIndex = from
      found.push({ item: row ? itemOf(row) : unknown(name), at: key.exec(text)?.index ?? from })
    }
  }
  return found
}

const NUMBER_PREFIX = /^\d+\.(?=.+\.[^./]+$)/
const unnumbered = (path: string): string => basename(path).replace(NUMBER_PREFIX, "")
const dropsNumber = (row: MigrationRow): boolean =>
  row.rewrite?.kind === "move" && row.rewrite.to.includes("{unnumbered}")

/** A file row's `to` or Hamur cell for `path`: `{path}` is what the glob's `**` matched (the folders only, when a file name follows it), `{file}` the file name, `{ext}` the extension of a page, `.tsx` or `.jsx`. */
function filled(path: string, glob: string, text: string, name = unnumbered(path)): string {
  const star = glob.indexOf("/**")
  const matched =
    star === -1
      ? ""
      : glob.endsWith("/**")
        ? path.slice(star + 1)
        : path.slice(star + 1, Math.max(star + 1, path.lastIndexOf("/")))
  if (!/\{(?:path|file|ext|unnumbered)\}/.test(text)) return text
  return text
    .replace("{path}", matched)
    .replace("{file}", basename(path))
    .replace("{unnumbered}", name)
    .replace("{ext}", extname(path).slice(1).replace(/s$/, "sx"))
    .replace(/\/{2,}/g, "/")
}

/** The first file row whose glob matches `path`. */
function fileUses(path: string, context: Context): Found[] {
  const first = context.globs.find(
    ([glob, row]) => glob.match(path) && (!dropsNumber(row) || NUMBER_PREFIX.test(basename(path))),
  )
  if (!first) return []
  const [, row] = first
  const glob = row.match.kind === "file" ? row.match.glob : ""
  const { rewrite } = row
  if (dropsNumber(row)) {
    const clash = [...context.paths].find(
      (other) => other !== path && dirname(other) === dirname(path) && unnumbered(other) === unnumbered(path),
    )
    if (clash) {
      const name = basename(path)
      const kept = `${name} stays numbered: it would collide with ${basename(clash)}; rename it by hand, and order the plugin with dependsOn or order, since the scan fails on a number prefix`
      const fix: Fix = { kind: "move", to: filled(path, glob, rewrite!.kind === "move" ? rewrite!.to : "", name) }
      return [{ item: { ...itemOf(row, kept, true), hamur: filled(path, glob, row.hamur, name) }, at: 0, fix }]
    }
  }
  const to = rewrite?.kind === "move" ? filled(path, glob, rewrite.to) : undefined
  const placed = context.source.place?.(path, to, context.paths, context.texts)
  if (placed === false) return []
  if (placed) {
    const hamur = `\`${placed.to}\``
    if (placed.left !== undefined)
      return [{ item: { ...itemOf(row, placed.left, false), hamur, status: "manual" }, at: 0 }]
    const status = placed.status ?? row.status
    return [
      {
        item: { ...itemOf(row, placed.note ?? row.note, true), hamur, status },
        at: 0,
        fix: { kind: "move", to: placed.to },
      },
    ]
  }
  const fix: Fix | undefined =
    to !== undefined
      ? { kind: "move", to, ...(rewrite?.kind === "move" && rewrite.transform ? { transform: rewrite.transform } : {}) }
      : rewrite?.kind === "transform"
        ? { kind: "transform", name: rewrite.name }
        : rewrite?.kind === "delete"
          ? { kind: "delete-file" }
          : undefined
  return [{ item: { ...itemOf(row, row.note, fix !== undefined), hamur: filled(path, glob, row.hamur) }, at: 0, fix }]
}

const counted = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`
const cell = (text: string): string => text.replace(/\|/g, "\\|")

const SPACE_BEFORE = /[ \t]*$/
const lineStart = (source: string, at: number): number => source.lastIndexOf("\n", at - 1) + 1
const newlineAt = (source: string, at: number): number =>
  source.startsWith("\r\n", at) ? 2 : source[at] === "\n" ? 1 : 0

export interface Need {
  named: Map<string, string>
  default?: string
}

/** The quote and the semicolon the file writes its imports with, from the first one; double quotes and a semicolon when it has none. */
export function importStyle(source: string, statements: ImportStatement[]): { quote: string; semicolon: string } {
  const first = statements[0]
  const written = first && /(["'])(?:(?!\1)[^\n])*\1[ \t]*(;?)$/.exec(source.slice(first.start, first.end))
  return written ? { quote: written[1]!, semicolon: written[2]! } : { quote: '"', semicolon: ";" }
}

export function clauseText(def: string | undefined, namespace: string | undefined, named: string[]): string {
  return [def, namespace, named.length ? `{ ${named.join(", ")} }` : undefined].filter(Boolean).join(", ")
}

/** The import edits of one code range: bindings that leave their statement, names merged into an import of their specifier, the rest as new lines after the last import. */
export function importEdits(
  source: string,
  at: number,
  statements: ImportStatement[],
  leaving: Map<number, Set<string>>,
  needs: Map<string, Need>,
): Edit[] {
  const edits: Edit[] = []
  const kept = new Map(
    statements.map((statement) => [
      statement,
      statement.bindings.filter((binding) => !leaving.get(statement.start)?.has(binding.local)),
    ]),
  )
  const added = new Map<ImportStatement, { named: string[]; default?: string }>()
  const lines: string[] = []
  const { quote, semicolon } = importStyle(source, statements)
  for (const [from, need] of [...needs].sort(([a], [b]) => order(a, b))) {
    const into = statements.find(
      (statement) =>
        statement.specifier === from &&
        !statement.typeOnly &&
        statement.clause &&
        !kept.get(statement)!.some((binding) => binding.kind === "namespace") &&
        (kept.get(statement)!.length > 0 || !leaving.has(statement.start)),
    )
    if (!into) {
      lines.push(
        `import ${clauseText(need.default, undefined, [...need.named.values()].sort(order))} from ${quote}${from}${quote}${semicolon}`,
      )
      continue
    }
    const locals = new Set(kept.get(into)!.map((binding) => binding.local))
    const def =
      need.default !== undefined && !kept.get(into)!.some((binding) => binding.kind === "default")
        ? need.default
        : undefined
    added.set(into, {
      named: [...need.named]
        .filter(([local]) => !locals.has(local))
        .map(([, text]) => text)
        .sort(order),
      default: def,
    })
  }
  const removed: ImportStatement[] = []
  for (const statement of statements) {
    if (!leaving.has(statement.start) && !added.has(statement)) continue
    const bindings = kept.get(statement)!
    const more = added.get(statement)
    const def = bindings.find((binding) => binding.kind === "default")?.text ?? more?.default
    const namespace = bindings.find((binding) => binding.kind === "namespace")?.text
    const named = [
      ...bindings.filter((binding) => binding.kind === "named").map((binding) => binding.text),
      ...(more?.named ?? []),
    ]
    if (!def && !namespace && !named.length) removed.push(statement)
    else edits.push({ ...statement.clause!, text: ` ${clauseText(def, namespace, named)} ` })
  }
  const remaining = statements.filter((statement) => !removed.includes(statement))
  removed.forEach((statement, index) => {
    if (lines.length && index === 0 && !remaining.length)
      edits.push({ start: statement.start, end: statement.end, text: lines.join("\n") })
    else edits.push({ start: statement.start, end: statement.end + newlineAt(source, statement.end), text: "" })
  })
  if (!lines.length) return edits
  if (remaining.length) {
    const last = remaining.reduce((a, b) => (b.end > a.end ? b : a))
    edits.push({ start: last.end, end: last.end, text: `\n${lines.join("\n")}` })
  } else if (!removed.length) {
    const start = at + newlineAt(source, at)
    edits.push({ start, end: start, text: `${lines.join("\n")}\n${newlineAt(source, start) ? "" : "\n"}` })
  }
  return edits
}

/** The members `from` to `to` of an object literal, with a comma, as an edit that removes them; the last of the literal takes the comma before it. */
function removal(masked: string, list: Span[], from: number, to = from): Span {
  const first = list[from]!
  const last = list[to]!
  if (masked[last.end] === ",") {
    const gap = from === 0 ? /^[ \t]*(?:\r?\n(?=[ \t]*\r?\n))?/.exec(masked.slice(last.end + 1))![0].length : 0
    return { start: first.start, end: last.end + 1 + gap }
  }
  const end = last.start + masked.slice(last.start, last.end).trimEnd().length
  return from > 0 ? { start: list[from - 1]!.end, end } : { start: first.start, end }
}

/** Members written into an object literal after its last one, on lines of their own when the literal spans lines. */
export function insertion(source: string, masked: string, open: number, close: number, texts: string[]): Edit {
  const list = members(masked, open, close)
  const multi = masked.slice(open, close).includes("\n")
  if (!list.length) {
    if (!multi) return { start: open + 1, end: close, text: ` ${texts.join(", ")} ` }
    const indent = SPACE_BEFORE.exec(source.slice(lineStart(source, close), close))![0]
    return { start: open + 1, end: close, text: `${texts.map((text) => `\n${indent}  ${text},`).join("")}\n${indent}` }
  }
  const last = list[list.length - 1]!
  const end = last.start + masked.slice(last.start, last.end).trimEnd().length
  if (!multi) return { start: end, end, text: texts.map((text) => `, ${text}`).join("") }
  const indent = /\n([ \t]*)\S/.exec(masked.slice(list[0]!.start, list[0]!.end))?.[1] ?? "  "
  if (masked[last.end] === ",")
    return { start: last.end + 1, end: last.end + 1, text: texts.map((text) => `\n${indent}${text},`).join("") }
  return { start: end, end, text: texts.map((text) => `,\n${indent}${text}`).join("") }
}

const keyOf = (masked: string, source: string, member: Span): string | undefined => {
  const text = masked.slice(member.start, member.end)
  const keyed = KEY.exec(text)
  if (!keyed) return undefined
  const at = member.start + text.search(/\S/)
  return keyed[1] ?? source.slice(at + 1, at + 1 + keyed[3]!.length)
}

/** Config keys moved within the literal; a parent object left empty goes with them. */
function keyEdits(
  file: SourceFile,
  found: Array<Found & { fix: Extract<Fix, { kind: "key" | "remove" }> }>,
  left: Map<Found, string>,
): Edit[] {
  const { source, masked } = file
  const root = configLiteral(masked) as { open: number }
  const rootClose = closing(masked, root.open)
  const rootMembers = members(masked, root.open, rootClose)
  const memberNamed = (list: Span[], key: string) => list.find((member) => keyOf(masked, source, member) === key)
  const edits: Edit[] = []
  const leaving = new Map<number, { object: Holder; members: Span[] }>()
  const inserts = new Map<string, string[]>()
  for (const entry of found) {
    const { fix } = entry
    if (fix.kind === "remove") {
      const group = leaving.get(fix.object.open) ?? { object: fix.object, members: [] }
      group.members.push(fix.member)
      leaving.set(fix.object.open, group)
      continue
    }
    const parts = fix.to.split(".")
    const key = parts.pop()!
    const parent = parts.join(".")
    const from = fix.path.split(".").slice(0, -1).join(".")
    const objectMembers = members(masked, fix.object.open, fix.object.close)
    if (parent === from) {
      if (memberNamed(objectMembers, key)) left.set(entry, `${fix.to} already exists; move it by hand`)
      else edits.push({ ...fix.key, text: key })
      continue
    }
    if (parts.length > 1) {
      left.set(entry, `${fix.path} moves to ${fix.to}; move it by hand`)
      continue
    }
    const target = parent ? memberNamed(rootMembers, parent) : undefined
    if (target) {
      const valueAt = masked.indexOf(":", target.start)
      const open = valueAt + 1 + masked.slice(valueAt + 1, target.end).search(/\S/)
      if (masked[open] !== "{") {
        left.set(entry, NOT_LITERAL)
        continue
      }
      if (memberNamed(members(masked, open, closing(masked, open)), key)) {
        left.set(entry, `${fix.to} already exists; move it by hand`)
        continue
      }
    } else if (!parent && memberNamed(rootMembers, key)) {
      left.set(entry, `${fix.to} already exists; move it by hand`)
      continue
    }
    const value = source.slice(fix.colon + 1, fix.member.end).trim()
    const list = inserts.get(parent) ?? []
    list.push(`${key}: ${value}`)
    inserts.set(parent, list)
    const group = leaving.get(fix.object.open) ?? { object: fix.object, members: [] }
    group.members.push(fix.member)
    leaving.set(fix.object.open, group)
  }
  const removals: Span[] = []
  for (const { object, members: gone } of leaving.values()) {
    const list = members(masked, object.open, object.close)
    if (object.holder && gone.length === list.length) {
      const outer = members(masked, object.holder.open, object.holder.close)
      removals.push(
        removal(
          masked,
          outer,
          outer.findIndex((member) => member.start === object.holder!.member.start),
        ),
      )
    } else {
      const indices = gone
        .map((member) => list.findIndex((candidate) => candidate.start === member.start))
        .sort((a, b) => a - b)
      for (let from = 0; from < indices.length;) {
        let to = from
        while (indices[to + 1] === indices[to]! + 1) to++
        removals.push(removal(masked, list, indices[from]!, indices[to]))
        from = to + 1
      }
    }
  }
  removals.sort((a, b) => a.start - b.start)
  for (const span of removals) {
    const last = edits.at(-1)
    if (last && last.text === "" && span.start <= last.end && removals.includes(last as Span))
      last.end = Math.max(last.end, span.end)
    else edits.push(Object.assign(span, { text: "" }))
  }
  for (const [parent, texts] of inserts) {
    const target = parent ? memberNamed(rootMembers, parent) : undefined
    if (!parent) edits.push(insertion(source, masked, root.open, rootClose, texts))
    else if (target) {
      const colon = masked.indexOf(":", target.start)
      const open = colon + 1 + masked.slice(colon + 1, target.end).search(/\S/)
      edits.push(insertion(source, masked, open, closing(masked, open), texts))
    } else edits.push(insertion(source, masked, root.open, rootClose, [`${parent}: { ${texts.join(", ")} }`]))
  }
  return edits
}

/** The names of an `import type` statement that `fixes` take, in one of its own for each package; the others stay in it. */
function typeEdits(file: SourceFile, statement: ImportStatement, fixes: Array<Extract<Fix, { kind: "type" }>>): Edit[] {
  const { source, masked } = file
  const { quote, semicolon } = importStyle(source, [statement])
  const line = (from: string, names: string[]) =>
    `import type { ${names.join(", ")} } from ${quote}${from}${quote}${semicolon}`
  const written = (imported: string, local: string) => (imported === local ? imported : `${imported} as ${local}`)
  const byFrom = new Map<string, string[]>()
  const edits: Edit[] = []
  for (const { imported, local, to, from } of fixes) {
    const renamed = to !== imported && local === imported
    byFrom.set(from, [...(byFrom.get(from) ?? []), written(to, renamed ? to : local)])
    if (!renamed) continue
    for (const range of file.code)
      for (const use of masked
        .slice(range.start, range.end)
        .matchAll(new RegExp(`(?<![\\w$.])${nameRegExp(local)}(?![\\w$])(?!\\s*\\??\\s*:)`, "g"))) {
        const at = range.start + use.index
        if (at < statement.start || at >= statement.end) edits.push({ start: at, end: at + local.length, text: to })
      }
  }
  const kept = typeOnlyNames(source, statement).filter(({ local }) => !fixes.some((fix) => fix.local === local))
  const lines = [...byFrom].sort(([a], [b]) => order(a, b)).map(([from, names]) => line(from, names.sort(order)))
  if (kept.length)
    lines.unshift(
      line(
        statement.specifier,
        kept.map(({ imported, local }) => written(imported, local)),
      ),
    )
  edits.push({ start: statement.start, end: statement.end, text: lines.join("\n") })
  return edits
}

const SETUP = /\bsetup\b/

/** Every edit of one file: transforms, renames, imports and config keys, checked for overlap. */
function fileEdits(
  file: SourceFile,
  found: Found[],
  results: Map<string, FixResult>,
  context: Context,
  left: Map<Found, string>,
): Edit[] {
  const { source, masked } = file
  const edits: Edit[] = []
  for (const [name, result] of results) {
    edits.push(...result.edits)
    for (const { at, reason } of result.left)
      for (const entry of found)
        if ((name.startsWith(RENAME) || transformOf(entry.fix) === name) && entry.at === at) left.set(entry, reason)
  }
  const imports = importsOf(file)
  const tags = file.code.map((range) => source.slice(source.lastIndexOf("<script", range.start), range.start))
  const setup = file.path.endsWith(".vue") ? tags.findIndex((tag) => SETUP.test(tag)) : file.code.length ? 0 : -1
  const needs = new Map<number, Map<string, Need>>()
  const need = (range: number, from: string, local: string, text: string, isDefault: boolean) => {
    const byFrom = needs.get(range) ?? new Map<string, Need>()
    needs.set(range, byFrom)
    const entry = byFrom.get(from) ?? { named: new Map<string, string>() }
    byFrom.set(from, entry)
    if (isDefault) entry.default = local
    else entry.named.set(local, text)
  }
  const leaving = new Map<number, Set<string>>()
  for (const result of results.values()) {
    for (const { from, name } of result.imports ?? []) need(setup, from, name, name, false)
    for (const { at, name } of result.unused ?? []) {
      const statement = imports.flat().find((candidate) => candidate.start === at)
      if (!statement) continue
      const set = leaving.get(at) ?? new Set<string>()
      for (const binding of statement.bindings) if (name === undefined || binding.local === name) set.add(binding.local)
      leaving.set(at, set)
    }
  }
  const closed = new Set<string>()
  const types = new Map<number, Array<Extract<Fix, { kind: "type" }>>>()
  const keys: Array<Found & { fix: Extract<Fix, { kind: "key" | "remove" }> }> = []
  for (const entry of found) {
    const { fix } = entry
    if (!fix) continue
    if (fix.kind === "name") {
      if (fix.to !== fix.name) edits.push({ start: entry.at, end: entry.at + fix.name.length, text: fix.to })
      need(fix.range, fix.from, fix.to, fix.type ? `type ${fix.to}` : fix.to, fix.default)
    } else if (fix.kind === "type") {
      types.set(fix.statement, [...(types.get(fix.statement) ?? []), fix])
    } else if (fix.kind === "element") {
      const written = /^<([\w-]+)/.exec(masked.slice(entry.at))![1]!
      if (written !== fix.to) edits.push({ start: entry.at + 1, end: entry.at + 1 + written.length, text: fix.to })
      need(setup, fix.from, fix.to, fix.to, fix.default)
      if (closed.has(fix.name)) continue
      closed.add(fix.name)
      for (const range of file.template) {
        for (const end of masked
          .slice(range.start, range.end)
          .matchAll(new RegExp(`</(${fix.name}|${kebab(fix.name)})(?=[\\s>])`, "g"))) {
          if (end[1] === fix.to) continue
          const start = range.start + end.index + 2
          edits.push({ start, end: start + end[1]!.length, text: fix.to })
        }
      }
    } else if (fix.kind === "binding") {
      const { binding } = fix
      const imported = fix.name ?? binding.imported
      const set = leaving.get(fix.statement) ?? new Set<string>()
      set.add(binding.local)
      leaving.set(fix.statement, set)
      const renamed = imported !== binding.imported && binding.local === binding.imported
      const local = renamed ? imported : binding.local
      need(
        fix.range,
        fix.from,
        local,
        `${binding.typeOnly ? "type " : ""}${imported}${local === imported ? "" : ` as ${local}`}`,
        false,
      )
      if (!renamed) continue
      const range = file.code[fix.range]!
      const statements = imports[fix.range]!
      for (const use of masked
        .slice(range.start, range.end)
        .matchAll(new RegExp(`(?<![\\w$.])${nameRegExp(binding.local)}(?![\\w$])(?!\\s*\\??\\s*:)`, "g"))) {
        const at = range.start + use.index
        if (!statements.some((statement) => at >= statement.start && at < statement.end))
          edits.push({ start: at, end: at + binding.local.length, text: imported })
      }
    } else if (fix.kind === "delete") edits.push({ ...fix.span, text: "" })
    else if (fix.kind === "module") {
      edits.push({ ...fix.entry, text: `${fix.local}()` })
      need(0, fix.from, fix.local, fix.local, true)
    } else if (fix.kind === "key" || fix.kind === "remove") keys.push({ ...entry, fix })
  }
  for (const [at, fixes] of types)
    edits.push(
      ...typeEdits(
        file,
        imports[fixes[0]!.range]!.find((statement) => statement.start === at)!,
        fixes,
      ),
    )
  if (keys.length) {
    const keyLeft = new Map<Found, string>()
    edits.push(...keyEdits(file, keys, keyLeft))
    for (const [copy, reason] of keyLeft)
      left.set(
        found.find((entry) => entry.at === copy.at && entry.fix === copy.fix)!,
        reason,
      )
  }
  for (const [range, byFrom] of needs) {
    if (range >= 0) {
      edits.push(...importEdits(source, file.code[range]!.start, imports[range]!, leaving, byFrom))
      continue
    }
    const lines = importEdits("", 0, [], new Map(), byFrom).map((edit) => edit.text.trimEnd())
    const lang = file.code.some((block) => block.lang.startsWith("ts")) || !file.code.length ? ' lang="ts"' : ""
    edits.push({ start: 0, end: 0, text: `<script setup${lang}>\n${lines.join("\n")}\n</script>\n\n` })
  }
  for (const [range, statements] of imports.entries()) {
    if (needs.has(range)) continue
    if (statements.some((statement) => leaving.has(statement.start)))
      edits.push(...importEdits(source, file.code[range]!.start, statements, leaving, new Map()))
  }
  edits.sort((a, b) => a.start - b.start || a.end - b.end)
  const deleted = edits.filter((edit) => edit.text === "" && edit.end > edit.start)
  if (deleted.length)
    edits.splice(
      0,
      edits.length,
      ...edits.filter(
        (edit) =>
          !deleted.some(
            (span) =>
              span !== edit &&
              edit.start >= span.start &&
              edit.end <= span.end &&
              (edit.end > edit.start
                ? edit.start > span.start || edit.end < span.end
                : edit.start > span.start && edit.end < span.end),
          ),
      ),
    )
  for (let i = 1; i < edits.length; i++) {
    if (edits[i]!.start < edits[i - 1]!.end)
      throw new CliError(
        "HAMUR_E0208",
        diagnostic("HAMUR_E0208", {
          file: file.path,
          line: lineAt(source)(edits[i]!.start),
          from: context.source.id,
        }),
      )
  }
  return edits
}

const EXPORT_FROM = /(?<![\w$.])export\s+(?:type\s+)?(?:\*(?:\s*as\s+[\w$]+)?|\{[^{}]*\})\s*from\s*["']/g
const CALLED_PATH =
  /(?<![\w$.])(?:import|require)\s*\(\s*["']|(?<![\w$.])new\s+URL\s*\(\s*["'](?= *["']\s*,\s*import\.meta)/g
/** SvelteKit's generated types, which are beside every route file. */
const GENERATED = /(?:^|\/)\$types(?:\.[jt]s)?$/
const STEM = /\.[cm]?[jt]sx?$/

/** What a relative import may call each moved file: its path, the path without the extension, and a folder for its `index`. */
function movedNames(moves: Map<string, string>): Map<string, string> {
  const names = new Map<string, string>()
  const short = (path: string) => path.replace(STEM, "")
  for (const [path, to] of moves) if (short(path).endsWith("/index")) names.set(dirname(path), short(to))
  for (const [path, to] of moves) if (STEM.test(path)) names.set(short(path), short(to))
  for (const [path, to] of moves) names.set(path, to)
  return names
}

/** The offset of the opening quote of each module specifier of a file: an import, an `export … from`, an `import()` or a `require()`. */
export function specifierQuotes(file: SourceFile): number[] {
  const { masked } = file
  const quotes = importsOf(file)
    .flat()
    .map(({ start, end, clause }) => {
      const from = clause?.end ?? start + "import".length
      return from + masked.slice(from, end).search(/["']/)
    })
  for (const { start, end } of file.code)
    for (const pattern of [EXPORT_FROM, CALLED_PATH])
      for (const found of masked.slice(start, end).matchAll(pattern))
        quotes.push(start + found.index + found[0].length - 1)
  return [...new Set(quotes)]
}

const SCRIPT_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs"]

interface Aliased {
  alias: NonNullable<MigrationSource["alias"]>
  /** Every file that moves, from its path to its new path. */
  moved: Map<string, string>
}

/** The specifier of `alias` that names the file `specifier` named before the moves: the file itself, its path without the extension, or a folder's `index` file. */
function aliasTarget(specifier: string, { alias, moved }: Aliased): string | undefined {
  const original = `${alias.dir}/${specifier.slice(alias.prefix.length)}`
  let target = moved.get(original)
  if (target === undefined) {
    const ext = SCRIPT_EXTENSIONS.find((each) => moved.has(`${original}${each}`))
    const found = ext === undefined ? undefined : moved.get(`${original}${ext}`)
    if (found !== undefined && STEM.test(found)) target = found.replace(STEM, "")
  }
  if (target === undefined) {
    const ext = SCRIPT_EXTENSIONS.find((each) => moved.has(`${original}/index${each}`))
    if (ext !== undefined) target = moved.get(`${original}/index${ext}`)
  }
  if (target === undefined || !target.startsWith(`${alias.to}/`)) return undefined
  return `${alias.prefix}${target.slice(alias.to.length + 1)}`
}

/** `text`, written for `path`, with its relative imports naming the same files from `to`, after the moves in `names`, and the specifiers of `aliased` naming the files' new paths. */
function withRelativeImports(
  text: string,
  path: string,
  to: string,
  names: Map<string, string>,
  aliased?: Aliased,
): string {
  const file = sourceFile(to, text)
  const { masked } = file
  const edits: Edit[] = []
  for (const quote of specifierQuotes(file)) {
    const end = masked.indexOf(masked[quote]!, quote + 1)
    const written = text.slice(quote + 1, end)
    const query = written.indexOf("?")
    const specifier = query === -1 ? written : written.slice(0, query)
    const suffix = query === -1 ? "" : written.slice(query)
    if (aliased && specifier.startsWith(aliased.alias.prefix)) {
      const next = aliasTarget(specifier, aliased)
      if (next !== undefined && next !== specifier) edits.push({ start: quote + 1, end, text: `${next}${suffix}` })
      continue
    }
    if (!/^\.\.?(?:\/|$)/.test(specifier) || GENERATED.test(specifier)) continue
    const target = posix.join(posix.dirname(path), specifier)
    const moved = names.get(target)
    if (moved === undefined && posix.dirname(path) === posix.dirname(to)) continue
    const relativeTo = posix.relative(posix.dirname(to), moved ?? target) || "."
    const next = relativeTo.startsWith(".") ? relativeTo : `./${relativeTo}`
    if (posix.normalize(specifier) !== posix.normalize(next))
      edits.push({ start: quote + 1, end, text: `${next}${suffix}` })
  }
  return applyEdits(text, edits)
}

/** Where the offset `at` of a source is after `edits`. */
function shifted(at: number, edits: Edit[]): number {
  let to = at
  for (const { start, end, text } of edits) {
    if (end <= at) to += text.length - (end - start)
    else if (start < at) to -= at - start
  }
  return to
}

/** The scripts of a rewritten file, each with the loader that reads it. */
function scriptsOf(path: string, text: string): Array<{ code: string; loader: "js" | "jsx" | "ts" | "tsx" }> {
  const script = SCRIPT_FILE.exec(path)
  if (script) return [{ code: text, loader: SCRIPT_LOADERS[script[1]!]! }]
  if (!/\.(?:vue|svelte|astro)$/.test(path)) return []
  return sourceFile(path, text).code.map((range) => ({ code: text.slice(range.start, range.end), loader: range.lang }))
}

/** The message of the first script of `text` that `Bun.Transpiler` refuses. */
function parseError(path: string, text: string): string | undefined {
  for (const { code, loader } of scriptsOf(path, text)) {
    try {
      transpiler(loader).transformSync(code)
    } catch (error) {
      return error instanceof Error ? error.message : String(error)
    }
  }
  return undefined
}

/** For each line of `before` its line in `after`, both from 1: the next one with the same text, or the place where it was. */
function lineMap(before: string, after: string): (line: number) => number {
  const lines = after.split("\n")
  let next = 0
  const found = before.split("\n").map((line) => {
    const at = lines.indexOf(line, next)
    if (at === -1) return next + 1
    next = at + 1
    return next
  })
  return (line) => Math.min(found[line - 1] ?? line, lines.length)
}

/** Reads the app in `dir` as text, without running it, and computes every edit `--write` would make. */
/** `compilerOptions.paths` of the app's `tsconfig.json`, or its `jsconfig.json`: the entries that map `prefix*` to one folder `dir/*`, inside `dir`. */
async function readAliases(dir: string): Promise<NonNullable<SourceFile["aliases"]>> {
  for (const name of ["tsconfig.json", "jsconfig.json"]) {
    const text = await readFile(join(dir, name), "utf8").catch(() => undefined)
    if (text === undefined) continue
    let options: unknown
    try {
      options = (Bun.JSONC.parse(text) as { compilerOptions?: unknown }).compilerOptions
    } catch {
      return []
    }
    if (!isPlainObject(options) || !isPlainObject(options.paths)) return []
    const base = typeof options.baseUrl === "string" ? options.baseUrl : "."
    const found: NonNullable<SourceFile["aliases"]> = []
    for (const [pattern, targets] of Object.entries(options.paths)) {
      const target = Array.isArray(targets) && targets.length === 1 ? targets[0] : undefined
      if (!pattern.endsWith("/*") || typeof target !== "string" || !target.endsWith("/*")) continue
      const folder = posix.normalize(posix.join(base, target.slice(0, -2)))
      if (folder === ".." || folder.startsWith("../") || posix.isAbsolute(folder)) continue
      found.push({ prefix: pattern.slice(0, -1), dir: folder === "." ? "" : folder })
    }
    return found
  }
  return []
}

export async function planApp(dir: string, own: MigrationSource): Promise<Plan> {
  const source = { ...own, rows: [...own.rows, ...moduleRows(own)] }
  const { files, notRead, config: ownConfig, assets } = await collect(dir, source, source.dirs.includes(""))
  const config = ownConfig ?? source.configCall?.files.find((name) => files.includes(name))
  const texts = new Map<string, string>()
  for (const path of files) texts.set(path, await readFile(join(dir, path), "utf8"))
  const dependencies = dependencyNames(texts.get("package.json"))
  const autoImports = source.rows.some((row) => row.match.kind === "global" && !row.match.name.includes("."))
  const context: Context = {
    source,
    config,
    configCall: ownConfig === undefined ? source.configCall?.name : undefined,
    own: ownNames(autoImports ? texts : new Map(), dependencies),
    paths: new Set(files),
    texts,
    dependencies,
    globs: source.rows.flatMap((row): Array<[Bun.Glob, MigrationRow]> =>
      row.match.kind === "file" ? [[new Bun.Glob(row.match.glob), row]] : [],
    ),
  }
  const aliases = source.aliases ? await readAliases(dir) : undefined
  const leave = (source.leave ?? []).map((glob) => new Bun.Glob(glob))
  const read = new Map<string, { file?: SourceFile; found: Found[]; results: Map<string, FixResult> }>()
  for (const [path, text] of texts) {
    let found = fileUses(path, context)
    if (path === "package.json") {
      found.push(...dependencyUses(text, context))
      read.set(path, { found, results: new Map() })
      continue
    }
    const file = sourceFile(path, text, aliases)
    if (!file.code.every((range) => balanced(file.masked.slice(range.start, range.end)))) {
      notRead.push({ path, reason: UNREADABLE })
      continue
    }
    found.push(...codeUses(file, context))
    if (path === config) found.push(...configUses(file, context))
    if (leave.some((glob) => glob.match(path)))
      found = found.map((entry) => ({ item: { ...entry.item, rewrite: false }, at: entry.at }))
    const results = new Map<string, FixResult>()
    if (!leave.some((glob) => glob.match(path)))
      for (const [name, rename] of Object.entries(source.renames ?? {})) results.set(`${RENAME}${name}`, rename(file))
    for (const entry of found) {
      const name = transformOf(entry.fix)
      if (name === undefined || results.has(name)) continue
      const transform = source.transforms?.[name]
      if (transform) results.set(name, transform(file, texts))
    }
    found = found.map((entry) => placed(entry, results))
    read.set(path, { file, found, results })
  }
  const leaveAll = (path: string, name: string, reason: string) => {
    const { found, results } = read.get(path)!
    const at = found.filter((entry) => transformOf(entry.fix) === name).map((entry) => entry.at)
    results.set(name, { edits: [], left: at.map((each) => ({ at: each, reason })) })
  }
  const leaveUnmet = () => {
    for (const [path, { results }] of read)
      for (const [name, { after }] of results)
        if (after && results.get(after.transform)?.left.length !== 0) leaveAll(path, name, after.reason)
  }
  leaveUnmet()
  for (const [path, { results }] of read)
    for (const [name, { page }] of results) {
      if (!page) continue
      const target = read.get(page.path)
      if (!target?.file) {
        leaveAll(
          path,
          name,
          `its page \`${page.path}\` is not read; write the handler and the \`reads\` of the page by hand`,
        )
        continue
      }
      try {
        const edits = fileEdits(target.file, target.found, target.results, context, new Map())
        page.write(applyEdits(texts.get(page.path)!, edits))
      } catch (error) {
        if (!(error instanceof LeftError)) throw error
        leaveAll(path, name, error.message)
      }
    }
  const door: Array<{ name: string; path: string }> = []
  const steps: string[] = []
  const created: Array<{ path: string; text: string }> = []
  const doorBlocked = !read.has(DOOR) && (await lstat(join(dir, DOOR)).catch(() => undefined)) !== undefined
  for (const [path, { results }] of read) {
    for (const [name, result] of results) {
      const exported = [
        ...(result.door ?? []).map((each) => ({ name: each, path })),
        ...(result.files ?? []).flatMap((file) => (file.door ?? []).map((each) => ({ name: each, path: file.path }))),
      ]
      let taken: string | undefined
      for (const file of result.files ?? []) {
        if (
          texts.has(file.path) ||
          created.some((other) => other.path === file.path && other.text !== file.text) ||
          (await lstat(join(dir, file.path)).catch(() => undefined)) !== undefined
        ) {
          taken = file.path
          break
        }
      }
      const clash = exported.find((entry) => door.some((other) => other.name === entry.name))
      const reason = taken
        ? `${taken} already exists; move it by hand`
        : result.middleware && (doorBlocked || read.has(DOOR))
          ? `${DOOR} exists; list the middleware in \`middleware\` of its \`defineServer\` by hand`
          : exported.length && doorBlocked
            ? `${DOOR} is not read; export ${exported.map((entry) => entry.name).join(", ")} from it by hand`
            : clash && `${clash.name} is exported by another route; rename it by hand`
      if (reason) leaveAll(path, name, reason)
      else {
        door.push(...exported)
        if (result.middleware) steps.push(path)
        for (const file of result.files ?? [])
          if (!created.some((other) => other.path === file.path)) created.push({ path: file.path, text: file.text })
      }
    }
  }
  leaveUnmet()
  const pages = new Map(
    [...read.values()].flatMap(({ results }) =>
      [...results.values()].flatMap(({ page }) => (page ? [[page.path, page.write] as const] : [])),
    ),
  )
  const left = new Map<Found, string>()
  const changes: Change[] = []
  const targets = new Set<string>(created.map((file) => file.path))
  const moves = new Map<string, string>()
  for (const [path, { found }] of read) {
    let to = path
    for (const entry of found) {
      if (entry.fix?.kind !== "move") continue
      const taken =
        targets.has(entry.fix.to) ||
        (!moves.has(entry.fix.to) &&
          (texts.has(entry.fix.to) || (await lstat(join(dir, entry.fix.to)).catch(() => undefined)) !== undefined))
      if (taken) left.set(entry, `${entry.fix.to} already exists; move it by hand`)
      else to = entry.fix.to
    }
    targets.add(to)
    if (to !== path) moves.set(path, to)
  }
  for (const [path, to] of assets) {
    const taken = targets.has(to) || texts.has(to) || (await lstat(join(dir, to)).catch(() => undefined)) !== undefined
    if (taken) {
      assets.delete(path)
      const entry = notRead.find((each) => each.path === path)!
      entry.reason = `${to} exists; move ${path} by hand or remove ${to}`
      delete entry.to
    } else targets.add(to)
  }
  const names = movedNames(new Map([...moves, ...assets]))
  const aliased = source.alias && { alias: source.alias, moved: new Map([...moves, ...assets]) }
  const places = new Map<string, { path: string; line: (at: number) => number }>()
  for (const [path, { file, found, results }] of read) {
    const before = texts.get(path)!
    if (found.some((entry) => entry.fix?.kind === "delete-file")) {
      changes.push({ path, to: path, before, after: "", remove: true })
      continue
    }
    const to = moves.get(path) ?? path
    let after = before
    if (file) {
      const edits = fileEdits(file, found, results, context, left)
      const edited = applyEdits(before, edits)
      const shown = pages.get(path)?.(edited) ?? edited
      const text =
        path === config && /(?:^|\/)hamur\.config\.[cm]?[jt]s$/.test(to) ? configFunction(shown, jsxOf(to)) : shown
      const line = lineAt(edited)
      const moved = lineMap(edited, shown)
      places.set(path, { path: to, line: (at) => (at === 0 ? 1 : moved(line(shifted(at, edits)))) })
      after = moves.size ? withRelativeImports(text, path, to, names, aliased) : text
    }
    if (path === DOOR && door.length) after = `${after}${after.endsWith("\n") || !after ? "" : "\n"}${doorLines(door)}`
    if (to !== path || after !== before) changes.push({ path, to, before, after })
  }
  for (const [path, to] of assets) changes.push({ path, to, after: "", binary: true })
  for (const file of created)
    changes.push({
      path: file.path,
      to: file.path,
      after: withRelativeImports(file.text, file.path, file.path, names, aliased),
    })
  const manifest = texts.get("package.json")
  const folders = ["app", "shared"].filter((folder) =>
    changes.some((change) => new RegExp(`["']#${folder}/`).test(change.after)),
  )
  const imported = manifest === undefined ? undefined : withImports(manifest, folders)
  if (imported !== undefined)
    changes.push({ path: "package.json", to: "package.json", before: manifest, after: imported })
  if ((door.length || steps.length) && !texts.has(DOOR))
    changes.push({ path: DOOR, to: DOOR, after: doorText(door, steps) })
  const grouped = new Map<string, Use>()
  for (const [path, { found, results }] of read) {
    const line = lineAt(texts.get(path)!)
    for (const entry of found) {
      const reason = left.get(entry)
      const name = transformOf(entry.fix)
      const said = name === undefined ? undefined : results.get(name)?.note
      const shown =
        reason !== undefined
          ? { ...entry.item, note: reason, rewrite: false }
          : said === undefined
            ? entry.item
            : { ...entry.item, note: entry.item.note === undefined ? said : `${entry.item.note}; ${said}` }
      const key = `${path}\0${JSON.stringify(shown)}`
      let use = grouped.get(key)
      if (!use) grouped.set(key, (use = { path, lines: [], ...shown }))
      const number = line(entry.at)
      if (!use.lines.includes(number)) use.lines.push(number)
      const place = places.get(path)
      if (shown.rewrite || !place) continue
      use.now ??= { path: place.path, lines: [] }
      const after = place.line(entry.at)
      if (!use.now.lines.includes(after)) use.now.lines.push(after)
    }
  }
  const uses = [...grouped.values()]
  for (const { lines, now } of uses) for (const list of [lines, now?.lines]) list?.sort((a, b) => a - b)
  uses.sort((a, b) => order(a.path, b.path) || a.lines[0]! - b.lines[0]! || order(a.source, b.source))
  changes.sort((a, b) => order(a.path, b.path))
  return { migration: { files: files.length, uses, notRead }, changes }
}

/** The manifest with `"#app/*": "./app/*"` in its `imports` for each of `folders`, which the rewritten imports need; `undefined` when it has the entries or does not parse. */
function withImports(text: string, folders: string[]): string | undefined {
  let manifest: Record<string, unknown>
  try {
    manifest = JSON.parse(text) as Record<string, unknown>
  } catch {
    return undefined
  }
  const imports = isPlainObject(manifest.imports) ? manifest.imports : {}
  const missing = folders.filter((folder) => imports[`#${folder}/*`] === undefined)
  if (!missing.length) return undefined
  const entries = Object.entries(manifest).filter(([key]) => key !== "imports")
  const at = entries.reduce(
    (last, [key], index) => (["name", "version", "private", "type"].includes(key) ? index + 1 : last),
    0,
  )
  entries.splice(at, 0, [
    "imports",
    { ...imports, ...Object.fromEntries(missing.map((folder) => [`#${folder}/*`, `./${folder}/*`])) },
  ])
  const indent = /^[ \t]+/m.exec(text)?.[0] ?? "  "
  return `${JSON.stringify(Object.fromEntries(entries), null, indent)}${text.endsWith("\n") ? "\n" : ""}`
}

/** A new door: its handlers, and `defineServer` with the default exports of `steps` as its middleware, in file name order. */
function doorText(door: Array<{ name: string; path: string }>, steps: string[]): string {
  if (!steps.length) return doorLines(door)
  const names = new Set<string>()
  const imports = steps.sort(order).map((path) => {
    const base = importName(basename(path).replace(NUMBER_PREFIX, "").replace(STEM, ""))
    let name = base
    for (let i = 2; names.has(name); i++) name = `${base}${i}`
    names.add(name)
    return { name, path: `./${path.slice("server/".length)}` }
  })
  return [
    'import { defineServer } from "hamur/server";',
    ...imports.map(({ name, path }) => `import ${name} from ${JSON.stringify(path)};`),
    "",
    ...(door.length ? [doorLines(door)] : []),
    `export default defineServer({ middleware: [${[...names].join(", ")}] });`,
    "",
  ].join("\n")
}

function doorLines(door: Array<{ name: string; path: string }>): string {
  return door
    .sort((a, b) => order(a.path, b.path) || order(a.name, b.name))
    .map(({ name, path }) => `export { ${name} } from ${JSON.stringify(`./${path.slice("server/".length)}`)};\n`)
    .join("")
}

/** Reads the app in `dir` as text, without running it, and returns its uses of the source. */
export async function readApp(dir: string, source: MigrationSource): Promise<Migration> {
  return (await planApp(dir, source)).migration
}

/** `hamur migrate nuxt: 48 uses in 17 files: 21 same, 22 manual, 5 none` */
export function summaryLine(source: MigrationSource, migration: Migration): string {
  const { same, manual, none } = counts(migration)
  return `hamur migrate ${source.id}: ${counted(migration.uses.length, "use")} in ${counted(migration.files, "file")}: ${same} same, ${manual} manual, ${none} none`
}

function counts(migration: Migration): Record<Status | "rewrites", number> {
  const result = { same: 0, manual: 0, none: 0, rewrites: 0 }
  for (const use of migration.uses) {
    result[use.status]++
    if (use.rewrite) result.rewrites++
  }
  return result
}

/** `Rewrote 9 files, moved 8; 8 uses are left to do`, with `, deleted 2` after the moves when a file is deleted. */
export function writeLine(plan: Plan): string {
  const rewritten = plan.changes.filter(
    (change) => !change.remove && !change.binary && change.before !== change.after,
  ).length
  const moved = plan.changes.filter((change) => change.to !== change.path).length
  const deleted = plan.changes.filter((change) => change.remove).length
  const left = plan.migration.uses.filter((use) => !use.rewrite).length
  return `Rewrote ${counted(rewritten, "file")}, moved ${moved}${deleted ? `, deleted ${deleted}` : ""}; ${left === 1 ? "1 use is" : `${left} uses are`} left to do`
}

/** `hamur-migration.md`; the same tree gives the same bytes. `written` is the report `--write` writes, whose rewrites are `done`. */
export function reportText(source: MigrationSource, migration: Migration, written = false): string {
  const { same, manual, none, rewrites } = counts(migration)
  const where = (use: Use): string => {
    const { path, lines: numbers } = (written && use.now) || use
    return `\`${path}:${numbers.join(",")}\``
  }
  const lines = [
    `# Migration report: ${source.name}`,
    "",
    `\`hamur migrate ${source.id}\` read ${counted(migration.files, "file")}: ${counted(migration.uses.length, "use")}, ${same} same, ${manual} manual, ${none} none. \`--write\` rewrites ${rewrites} of them.`,
    "",
    "| Source | Hamur | Status | Where | Rewrite | Note |",
    "|---|---|---|---|---|---|",
    ...migration.uses.map(
      (use) =>
        `| ${cell(`\`${use.source}\``)} | ${cell(use.hamur)} | ${use.status} | ${cell(where(use))} | ${use.rewrite ? (written ? "done" : "yes") : "no"} | ${cell(use.note ?? "–")} |`,
    ),
  ]
  if (migration.notRead.length)
    lines.push(
      "",
      "## Not read",
      "",
      ...migration.notRead.map(
        ({ path, reason, to }) => `- \`${path}\`: ${written && to ? `an asset; moved to ${to}` : reason}`,
      ),
    )
  return `${lines.join("\n")}\n`
}

/** A unified diff per change; a move is the header pair `--- <path>` / `+++ <to>`, a new file starts from `/dev/null` and a deleted one ends at it. */
export function planDiff(plan: Pick<Plan, "changes">): string[] {
  const out: string[] = []
  for (const change of plan.changes) {
    if (change.binary) {
      out.push(`--- ${change.path}`, `+++ ${change.to}`, "Binary file moved as it is")
      continue
    }
    if (change.remove) {
      const lines = change.before!.replace(/\n$/, "").split("\n")
      out.push(
        `--- ${change.path}`,
        "+++ /dev/null",
        `@@ -1,${lines.length} +0,0 @@`,
        ...lines.map((line) => `-${line}`),
      )
      continue
    }
    if (change.before === undefined) {
      const lines = change.after.replace(/\n$/, "").split("\n")
      out.push("--- /dev/null", `+++ ${change.to}`, `@@ -0,0 +1,${lines.length} @@`, ...lines.map((line) => `+${line}`))
      continue
    }
    const diff = unifiedDiff(change.path, change.before, change.after)
    if (change.to === change.path) out.push(...diff)
    else out.push(`--- ${change.path}`, `+++ ${change.to}`, ...diff.slice(2))
  }
  return out
}

/** Whether `path` resolves outside `dir`, through `..` or through a symbolic link of a folder on its way. */
async function outside(dir: string, path: string): Promise<boolean> {
  const out = (root: string, target: string) => {
    const rel = relative(root, target)
    return rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)
  }
  const full = resolve(dir, path)
  if (out(dir, full)) return true
  const real = await realpath(dir).catch(() => dir)
  for (let at = dirname(full); at !== dir && at.startsWith(dir); at = dirname(at)) {
    const found = await realpath(at).catch(() => undefined)
    if (found !== undefined) return found !== real && out(real, found)
  }
  return false
}

/** Every path written is inside `dir`, and every rewritten script parses; nothing is written before both hold. */
export async function checkPlan(real: string, shown: string, plan: Pick<Plan, "changes">): Promise<void> {
  for (const change of plan.changes) {
    if (await outside(real, change.to))
      throw new CliError("HAMUR_E0204", diagnostic("HAMUR_E0204", { path: change.to, dir: shown }))
  }
  for (const change of plan.changes) {
    if (change.before === change.after || change.remove || change.binary) continue
    const message = parseError(change.to, change.after)
    if (message !== undefined)
      throw new CliError("HAMUR_E0206", diagnostic("HAMUR_E0206", { file: change.to, message }))
  }
}

async function removeEmpty(real: string, path: string): Promise<void> {
  for (let folder = dirname(path); folder !== "."; folder = dirname(folder)) {
    if (
      !(await rmdir(join(real, folder)).then(
        () => true,
        () => false,
      ))
    )
      break
  }
}

/** Each change written as `hamur upgrade` writes `package.json`; a move writes the new file, then removes the old one and the folders it leaves empty; a delete removes the file and those folders, a binary move copies the bytes first. */
export async function writePlan(
  real: string,
  plan: Pick<Plan, "changes">,
  command: "migrate" | "upgrade" = "migrate",
): Promise<void> {
  let written = 0
  const changed = (path: string) =>
    new CliError("HAMUR_E0207", diagnostic("HAMUR_E0207", { file: path, command, written, total: plan.changes.length }))
  const taken = (path: string) => (error: NodeJS.ErrnoException) => {
    throw error.code === "EEXIST" ? changed(path) : error
  }
  for (const change of plan.changes) {
    const file = join(real, change.path)
    const target = join(real, change.to)
    if (change.binary) {
      const source = await lstat(file).catch(() => undefined)
      if (!source?.isFile()) throw changed(change.path)
      await mkdir(dirname(target), { recursive: true })
      await copyFile(file, target, constants.COPYFILE_EXCL).catch(taken(change.to))
      await rm(file)
      await removeEmpty(real, change.path)
    } else if (change.remove) {
      const current = await readFile(file, "utf8").catch(() => undefined)
      if (current !== change.before) throw changed(change.path)
      await rm(file)
      await removeEmpty(real, change.path)
    } else if (change.before === undefined) {
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, change.after, { flag: "wx" }).catch(taken(change.to))
    } else if (change.to !== change.path) {
      const current = await readFile(file, "utf8").catch(() => undefined)
      if (current !== change.before) throw changed(change.path)
      const { mode } = await stat(file)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, change.after, { flag: "wx", mode: mode & 0o777 }).catch(taken(change.to))
      if ((await readFile(file, "utf8").catch(() => undefined)) !== change.before) {
        await rm(target)
        throw changed(change.path)
      }
      await rm(file)
      await removeEmpty(real, change.path)
    } else if (!(await writeAtomically(file, change.before, change.after))) throw changed(change.path)
    written++
  }
}

/** What the fixes did over the app, and the uses they left. */
export interface FixPlan {
  changes: Change[]
  fixed: Array<{ id: string; uses: number; files: number }>
  left: Array<{ path: string; line: number; id: string; reason: string }>
}

/** Runs each of `fixes` over the files below `roots` (folders and files, relative to `dir`, `""` for `dir` itself) and computes the edits, as `planApp` does. */
export async function planFixes(
  dir: string,
  roots: string[],
  skip: string[],
  fixes: Record<string, (file: SourceFile) => FixResult>,
): Promise<FixPlan> {
  const { files } = await collect(dir, { config: [], dirs: roots, skip: ["node_modules", "dist", ...skip] })
  const plan: FixPlan = { changes: [], fixed: [], left: [] }
  const ids = Object.keys(fixes).sort(order)
  const uses = new Map<string, { uses: number; files: number }>(ids.map((id) => [id, { uses: 0, files: 0 }]))
  for (const path of [...new Set(files)].filter((name) => name !== "package.json").sort(order)) {
    const before = await readFile(join(dir, path), "utf8")
    const file = sourceFile(path, before)
    const line = lineAt(before)
    const edits: Edit[] = []
    for (const id of ids) {
      const result = fixes[id]!(file)
      edits.push(...result.edits)
      const count = uses.get(id)!
      if (result.edits.length) {
        count.uses += result.edits.length
        count.files++
      }
      for (const { at, reason } of result.left) plan.left.push({ path, line: line(at), id, reason })
    }
    edits.sort((a, b) => a.start - b.start || a.end - b.end)
    for (let i = 1; i < edits.length; i++) {
      if (edits[i]!.start < edits[i - 1]!.end)
        throw new CliError(
          "HAMUR_E0208",
          diagnostic("HAMUR_E0208", { file: path, line: line(edits[i]!.start), from: "deprecations" }),
        )
    }
    const after = applyEdits(before, edits)
    if (after !== before) plan.changes.push({ path, to: path, before, after })
  }
  plan.fixed = ids.map((id) => ({ id, ...uses.get(id)! })).filter((entry) => entry.uses > 0)
  plan.left.sort((a, b) => order(a.path, b.path) || a.line - b.line || order(a.id, b.id))
  return plan
}

/** Inside a git work tree, `--write` needs the tree under `dir` clean, except the file named by `except`; with no git, or outside a work tree, there is no check. */
export function uncommitted(dir: string, except?: string): boolean {
  const git = Bun.which("git")
  if (!git) return false
  const inside = Bun.spawnSync([git, "-C", dir, "rev-parse", "--is-inside-work-tree"], {
    stdout: "pipe",
    stderr: "ignore",
  })
  if (inside.exitCode !== 0 || inside.stdout.toString().trim() !== "true") return false
  const status = Bun.spawnSync(
    [
      git,
      "--no-optional-locks",
      "-C",
      dir,
      "status",
      "--porcelain",
      "--",
      ".",
      ...(except ? [`:(exclude)${except}`] : []),
    ],
    {
      stdout: "pipe",
      stderr: "ignore",
    },
  )
  return status.exitCode !== 0 || status.stdout.toString().trim() !== ""
}

/** Writes the report into `dir` through a temporary file renamed over it, so a link at its name is replaced, never followed. */
export async function writeReport(dir: string, text: string): Promise<void> {
  const target = join(dir, REPORT)
  const temporary = `${target}.${process.pid}.${crypto.randomUUID()}.tmp`
  try {
    await writeFile(temporary, text, { flag: "wx" })
    await rename(temporary, target)
  } finally {
    await rm(temporary, { force: true })
  }
}

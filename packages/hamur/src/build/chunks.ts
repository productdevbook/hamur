import { createHash } from "node:crypto"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { composeMappings, shiftMappings, type ColumnShift } from "../shared/sourcemap.ts"
import type { HamurContext } from "./context.ts"
import type { TraceArgs } from "./trace.ts"
import type { ChunkGraph } from "../runtime/preload.ts"
import type { LazyStylesTable } from "../runtime/lazy-styles.ts"
import { asyncDataDir } from "./async-data-handlers.ts"
import { CLIENT_ENTRY_INPUT, noVirtualOutput, ROUTE_CHUNKS_INPUT } from "./manifest.ts"
import { fileHash } from "./assets.ts"
import { metafilePath, realPath, realPathOf } from "./paths.ts"
import { publicPath } from "./asset-name.ts"
import { documentChunkKey, islandChunkEntries } from "./islands.ts"
import { registrationEntries } from "./service-worker.ts"
import { vercelDeploymentId } from "./skew-protection.ts"
import { createMinifiers, minifyEntry, type SourceMapFile } from "./minify.ts"
import { memoKey, type ContentMemo, type MemoStep } from "./memo.ts"
import {
  appGlobal,
  chunkPrefix,
  DEFAULT_APP_ID,
  globalReference,
  graphPart,
  graphSpecifier,
  pagePart,
} from "../shared/app-id.ts"

export { graphSpecifier }
export const entrySpecifier = (appId: string): string => `${chunkPrefix(appId)}entry`
/** The graph's key for the entry, listed last only when a module with render imports or a component file is bundled into it; every render walk starts there too. */
export const ENTRY_KEY = "entry"
export interface Edit {
  start: number
  end: number
  text: string
}

export interface ImportTarget {
  specifier: string
}

/** The chunk graph before the build names its CSS: what `chunkGraph` returns, and the file of each chunk once `stableChunks` named it. */
export type ChunkEdges = Omit<ChunkGraph, "files" | "styles" | "css" | "sheets" | "later" | "held">

export interface StableChunks {
  metafile: Bun.BuildMetafile
  /** The chunk entries of the document's import map, the entry first: the entry, every chunk some chunk imports with a static import, and every chunk a chunk names by a bare specifier; no island chunk, which an island page's payload or the chunk graph resolves. */
  importMap: Record<string, string>
  /** Every chunk specifier and the URL of its file, the entry first. */
  urls: Record<string, string>
  /** The chunk graph without its CSS, which `writeChunkGraph` adds once the CSS files have their names. */
  graph: ChunkEdges & Pick<ChunkGraph, "files">
  loads: ChunkLoads
  /** By chunk key, the names of the CSS files of `ChunkOptions.sheets`. */
  sheets: Record<string, readonly string[]>
  /** The keys of the chunks with an `import()` of the app or its packages that only the chunk graph answers. */
  asking: Set<string>
}

/** By the part of the chunk graph that lists them, the keys of the chunks an `import()` names: the key of the chunk it is written in, or `entry`, with `/<hex digits>` for a table's. */
export type ChunkLoads = Record<string, string[]>

export const WORKER_PLACEHOLDER = /(["'`])__HAMUR_WORKER_([0-9a-f]{8})__\1/g

// With 8 digits, two chunks of an app with some thousand chunks shared a key.
const sha = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 12)

// The literal is only looked at: taken, the end of a string such as "An import" would hide the import after it.
const IMPORT_LITERAL = /(\bfrom\s*|\bimport\s*|\bimport\s*\(\s*)(?=(["'`])([^"'`\\\n]*)\2(\s*\))?)/g

const SPACE = /\s/

const isBreak = (char: number) => char === 34 || char === 39 || char === 96 || char === 92 || char === 10
const isWord = (char: number) =>
  (char >= 48 && char <= 57) || (char >= 65 && char <= 90) || (char >= 97 && char <= 122) || char === 95

function endsWith(code: string, word: string, end: number): boolean {
  return end >= word.length && code.startsWith(word, end - word.length)
}

/** Where the `from`, `import` or `import(` that `IMPORT_LITERAL` puts before the quote at `quote` starts, and whether it is the call. */
function keywordBefore(code: string, quote: number): { start: number; dynamic: boolean } | undefined {
  let end = quote
  while (end > 0 && SPACE.test(code[end - 1]!)) end--
  const dynamic = end > 0 && code.charCodeAt(end - 1) === 40
  if (dynamic) {
    end--
    while (end > 0 && SPACE.test(code[end - 1]!)) end--
  }
  const word = endsWith(code, "import", end) ? "import" : !dynamic && endsWith(code, "from", end) ? "from" : undefined
  if (!word) return undefined
  const start = end - word.length
  return start === 0 || !isWord(code.charCodeAt(start - 1)) ? { start, dynamic } : undefined
}

interface ImportLiteral {
  /** Where the keyword starts, and where the literal and its optional closing parenthesis end. */
  start: number
  end: number
  /** Where the opening quote is. */
  quote: number
  url: string
  dynamic: boolean
  closed: boolean
}

const commonPrefix = (keys: Iterable<string>): string => {
  let prefix: string | undefined
  for (const key of keys) {
    if (prefix === undefined) prefix = key
    else {
      let at = 0
      while (at < prefix.length && at < key.length && prefix.charCodeAt(at) === key.charCodeAt(at)) at++
      prefix = prefix.slice(0, at)
    }
    if (prefix === "") break
  }
  return prefix ?? ""
}

/**
 * The imports of `targets`' URLs that `IMPORT_LITERAL` finds in a chunk, in source order. Every URL starts with their common
 * prefix, so a chunk is searched for that text with `indexOf` and only the quotes before it are read, not every position of the text.
 */
function importLiterals(targets: Map<string, ImportTarget>): (code: string) => ImportLiteral[] {
  const prefix = commonPrefix(targets.keys())
  return (code) => {
    const found: ImportLiteral[] = []
    if (prefix === "" || targets.size === 0 || /["'`\\\n]/.test(prefix)) {
      for (const match of code.matchAll(IMPORT_LITERAL)) {
        const [keyword, , , url, close] = match as unknown as [string, string, string, string, string | undefined]
        const quote = match.index + keyword.length
        if (targets.has(url))
          found.push({
            start: match.index,
            end: quote + url.length + 2 + (close?.length ?? 0),
            quote,
            url,
            dynamic: keyword.includes("("),
            closed: close !== undefined,
          })
      }
      return found
    }
    for (let at = code.indexOf(prefix); at !== -1; at = code.indexOf(prefix, at + 1)) {
      const quote = at - 1
      const char = quote >= 0 ? code.charCodeAt(quote) : -1
      if (char !== 34 && char !== 39 && char !== 96) continue
      let close = at + prefix.length
      while (close < code.length && !isBreak(code.charCodeAt(close))) close++
      if (code.charCodeAt(close) !== char) continue
      const url = code.slice(at, close)
      if (!targets.has(url)) continue
      const keyword = keywordBefore(code, quote)
      if (!keyword) continue
      let end = close + 1
      let after = end
      while (after < code.length && SPACE.test(code[after]!)) after++
      const closed = code.charCodeAt(after) === 41
      if (closed) end = after + 1
      found.push({ start: keyword.start, end, quote, url, dynamic: keyword.dynamic, closed })
    }
    return found
  }
}

/** `importEdits` for one set of targets, read once for many chunks; `from` gives the part of the chunk graph that lists an `import()`'s URL, `undefined` for the one its key names. */
export function importEditor(
  targets: Map<string, ImportTarget>,
  appId = DEFAULT_APP_ID,
  styled: (url: string) => boolean = () => false,
) {
  const importer = globalReference(appGlobal("_import", appId))
  const scan = importLiterals(targets)
  return (code: string, from?: (url: string) => string | undefined) => {
    const edits: Edit[] = []
    const dynamic: string[] = []
    const bare: string[] = []
    for (const literal of scan(code)) {
      const specifier = JSON.stringify(targets.get(literal.url)!.specifier)
      if (literal.dynamic && literal.closed) {
        dynamic.push(literal.url)
        const part = from?.(literal.url)
        const sheets = styled(literal.url) ? ",1" : ""
        const args = part === undefined ? sheets && `,void 0${sheets}` : `,${JSON.stringify(part)}${sheets}`
        edits.push({ start: literal.start, end: literal.end, text: `${importer}(${specifier}${args})` })
      } else {
        // Static imports and import() with options rely on the import map.
        bare.push(literal.url)
        edits.push({ start: literal.quote, end: literal.quote + literal.url.length + 2, text: specifier })
      }
    }
    return { edits, dynamic, bare }
  }
}

/** The edits that turn each import of another client JS file's URL into its chunk specifier; a dynamic one becomes a call of the app's `__<appId>_import`. */
export const importEdits = (code: string, targets: Map<string, ImportTarget>, appId = DEFAULT_APP_ID): Edit[] =>
  importEditor(targets, appId)(code).edits

export function applyEdits(code: string, edits: Edit[]): string {
  let out = ""
  let at = 0
  for (const edit of edits.toSorted((a, b) => a.start - b.start)) {
    out += code.slice(at, edit.start) + edit.text
    at = edit.end
  }
  return out + code.slice(at)
}

/** The column shifts that `edits` cause in `code`, for `shiftMappings`. */
export function editShifts(code: string, edits: Edit[]): ColumnShift[] {
  const shifts: ColumnShift[] = []
  let line = 0
  let lineStart = 0
  for (const edit of edits.toSorted((a, b) => a.start - b.start)) {
    for (
      let index = code.indexOf("\n", lineStart);
      index !== -1 && index < edit.start;
      index = code.indexOf("\n", lineStart)
    ) {
      line++
      lineStart = index + 1
    }
    shifts.push({ line, end: edit.end - lineStart, delta: edit.text.length - (edit.end - edit.start) })
  }
  return shifts
}

/** `<key>` of a chunk, from its sorted, root-relative input paths; `kind` sets apart a chunk keyed by another list than its inputs. */
export function chunkKey(inputs: string[], rootDir: string, kind = ""): string {
  const root = realPath(rootDir)
  const paths = inputs.map((input) => {
    if (/^[\w-]+:/.test(input) && !isAbsolute(input)) return input
    return relative(root, realPathOf(metafilePath(input)))
      .split("\\")
      .join("/")
  })
  return sha(kind + paths.sort().join("\n"))
}

/** What `chunkGraph` writes `render` and `routes` from. */
export interface RenderImports {
  /** `Adapter.renderImports`' result: each module's render imports, by the metafile's `inputs` keys. */
  imports: Record<string, string[]>
  /** Each route name, `layout:<name>` and `app:root`, and the absolute path of its component file. */
  components: Record<string, string>
}

/**
 * The chunk graph: every chunk's key but the entry's, sorted, and by position the chunks each one imports statically (direct imports, in
 * the metafile's order) and the chunks `dynamic`, by specifier as `dynamicImports` returns it, lists for it. With `render`, the chunks
 * each chunk's render imports are in and the chunk of each route, layout and the root.
 */
export function chunkGraph(
  outputs: Bun.BuildMetafile["outputs"],
  specifiers: Map<string, string>,
  entry: string,
  dynamic: Record<string, string[]> = {},
  render?: RenderImports,
): ChunkEdges {
  const keyOf = (path: string) => {
    const specifier = specifiers.get(path)!
    return specifier.slice(specifier.indexOf("/") + 1)
  }
  const paths = [...specifiers.keys()]
    .filter((path) => path !== entry)
    .sort((a, b) => (specifiers.get(a)! < specifiers.get(b)! ? -1 : 1))
  const keys = paths.map(keyOf)
  const at = new Map(paths.map((path, position) => [path, position]))
  const bySpecifier = new Map(paths.map((path, position) => [specifiers.get(path)!, position]))
  // Dense chunk indices let every source reuse the same table while retaining first-seen order.
  const seen = new Uint32Array(paths.length)
  const imports = paths.map((path, from) => {
    const edges: number[] = []
    for (const dependency of outputs[path]?.imports ?? []) {
      const to = dependency.kind === "import-statement" ? at.get(dependency.path) : undefined
      if (to !== undefined && seen[to] !== from + 1) {
        seen[to] = from + 1
        edges.push(to)
      }
    }
    return edges
  })
  const lazy: Record<string, number[]> = {}
  for (const [specifier, targets] of Object.entries(dynamic)) {
    const from = bySpecifier.get(specifier)
    const positions = targets.flatMap((target) => bySpecifier.get(target) ?? [])
    if (from !== undefined && positions.length) lazy[String(from)] = positions
  }
  const graph: ChunkEdges = { keys, imports, dynamic: lazy }
  if (!render || !Object.keys(render.imports).length) return graph
  // A module bundled into the entry (the app root) gets the entry as a last key with no imports, which the entry already loaded.
  let entryAt: number | undefined
  const positionOf = (path: string | undefined): number | undefined => {
    if (path !== entry) return path === undefined ? undefined : at.get(path)
    if (entryAt === undefined) {
      entryAt = keys.length
      keys.push(ENTRY_KEY)
      imports.push([])
    }
    return entryAt
  }
  const chunkOf = new Map<string, string>()
  const byFile = new Map<string, string>()
  for (const path of [entry, ...paths])
    for (const input of Object.keys(outputs[path]?.inputs ?? {})) {
      chunkOf.set(input, path)
      if (!/^[\w-]+:/.test(input) || isAbsolute(input)) byFile.set(realPath(metafilePath(input)), path)
    }
  const renderEdges = new Map<number, Set<number>>()
  for (const [module, targets] of Object.entries(render.imports)) {
    const owner = chunkOf.get(module)
    const reached = targets.flatMap((target) => {
      const path = chunkOf.get(target)
      return path === undefined || path === owner || path === entry ? [] : [at.get(path)!]
    })
    if (owner === undefined || !reached.length) continue
    const from = positionOf(owner)!
    let list = renderEdges.get(from)
    if (!list) renderEdges.set(from, (list = new Set()))
    for (const to of reached) list.add(to)
  }
  const byEntry = new Map<string, string>()
  for (const path of paths) {
    const point = outputs[path]?.entryPoint
    if (point !== undefined && !point.startsWith("hamur-virtual:")) byEntry.set(realPath(metafilePath(point)), path)
  }
  const routes: Record<string, number> = {}
  for (const [name, file] of Object.entries(render.components)) {
    const real = realPath(file)
    const position = positionOf(byEntry.get(real) ?? byFile.get(real))
    if (position !== undefined) routes[name] = position
  }
  const edges: Record<string, number[]> = {}
  for (const [from, targets] of renderEdges) edges[from] = [...targets]
  return { ...graph, render: edges, routes }
}

/** The URLs that `code` loads with `import()` of a string literal. */
export function dynamicImportURLs(code: string): string[] {
  const urls: string[] = []
  for (const found of code.matchAll(IMPORT_LITERAL))
    if (found[1]!.includes("(") && found[4] !== undefined) urls.push(found[3]!)
  return urls
}

/**
 * Each specifier and the specifiers its chunk imports with `import()` (`written`, by output path), without the entry and itself;
 * a chunk with none is left out. A page or layout (an entry point of a real file) and a lazily imported chunk of app files are recorded; the
 * entry, the app root and a chunk of `hamur-virtual:` modules (the route table, the layouts, `@hamur/i18n`'s locale loaders, which a chunk
 * that is no entry point of its own says by an input) are not. A target is never a chunk that the entry or such a chunk imports with
 * `import()` (a route, a layout, the root) or such a chunk.
 */
export function dynamicImports(
  outputs: Bun.BuildMetafile["outputs"],
  written: Map<string, string[]>,
  specifiers: Map<string, string>,
  entry: string,
  appRoot?: string,
): Record<string, string[]> {
  const virtual = (path: string) => {
    const point = outputs[path]?.entryPoint
    if (point !== undefined) return point.startsWith("hamur-virtual:")
    return Object.keys(outputs[path]?.inputs ?? {}).some((input) => input.startsWith("hamur-virtual:"))
  }
  const isRoot = (path: string) =>
    appRoot !== undefined &&
    outputs[path]?.entryPoint !== undefined &&
    realPath(metafilePath(outputs[path]!.entryPoint!)) === appRoot
  const framework = new Set([...written].flatMap(([path, targets]) => (path === entry || virtual(path) ? targets : [])))
  const imports: Record<string, string[]> = {}
  for (const path of [...specifiers.keys()].sort((a, b) => (specifiers.get(a)! < specifiers.get(b)! ? -1 : 1))) {
    if (path === entry || virtual(path) || isRoot(path)) continue
    const found = new Set<string>()
    for (const target of written.get(path) ?? []) {
      if (target === path || target === entry || !specifiers.has(target) || framework.has(target) || virtual(target))
        continue
      found.add(specifiers.get(target)!)
    }
    if (found.size) imports[specifiers.get(path)!] = [...found].sort()
  }
  return imports
}

/** A module that imports more modules than this with `import()` is a table of them, such as a lazy `import.meta.glob`: the app picks one at run time. */
const TABLE_IMPORTS = 32

/** A table of more modules than this has 256 parts of the chunk graph instead of 16, and the entry's, the pages of a large app, parts at all. */
const LARGE_TABLE = 512

/** By output path, the outputs it loads with `import()` only from tables, each with how many its table names. */
function tableTargets({ inputs, outputs }: Bun.BuildMetafile): (path: string) => ReadonlyMap<string, number> {
  const byEntry = new Map(
    Object.entries(outputs).flatMap(([path, { entryPoint }]) => (path.endsWith(".js") ? [[entryPoint, path]] : [])),
  )
  return (path) => {
    const listed = new Map<string, number>()
    const named = new Set<string>()
    for (const input of Object.keys(outputs[path]?.inputs ?? {})) {
      const targets = new Set(
        (inputs[input]?.imports ?? []).flatMap(({ kind, entryPoint }) =>
          kind === "dynamic-import" && entryPoint !== undefined ? (byEntry.get(entryPoint) ?? []) : [],
        ),
      )
      for (const target of targets)
        if (targets.size > TABLE_IMPORTS) listed.set(target, Math.max(targets.size, listed.get(target) ?? 0))
        else named.add(target)
    }
    for (const target of named) listed.delete(target)
    return listed
  }
}

/** Every module of this package, whose own `import()`s run only for a failure, a redirect or a plugin. */
const CORE_SOURCE = `${realPath(join(import.meta.dir, ".."))}${sep}`

/** By output path, the outputs a module that is not Hamur's loads with `import()`. */
function appTargets({ inputs, outputs }: Bun.BuildMetafile): (path: string) => ReadonlySet<string> {
  const byEntry = new Map(
    Object.entries(outputs).flatMap(([path, { entryPoint }]) => (path.endsWith(".js") ? [[entryPoint, path]] : [])),
  )
  const own = (input: string) =>
    input.startsWith("hamur-virtual:") || realPath(metafilePath(input)).startsWith(CORE_SOURCE)
  return (path) =>
    new Set(
      Object.keys(outputs[path]?.inputs ?? {}).flatMap((input) => {
        const targets = (inputs[input]?.imports ?? []).flatMap(({ kind, entryPoint }) =>
          kind === "dynamic-import" && entryPoint !== undefined ? (byEntry.get(entryPoint) ?? []) : [],
        )
        return targets.length && !own(input) ? targets : []
      }),
    )
}

/** An import map of up to this many entries is small on every page, so the edit of a chunk renames that chunk alone. */
const MAP_ENTRIES = 256

/** Above it, a chunk leaves the map when its importers, which its edit then renames too, are together up to this many bytes. */
const RENAMED_BYTES = 262_144

/**
 * The chunks that leave the import map, so that their importers name their files: every one of `mapped` but `kept` whose static
 * importers, direct and not, are together at most `limit` bytes. One in an import cycle stays, since its name would depend on itself.
 */
export function unmappedChunks(
  mapped: ReadonlySet<string>,
  kept: ReadonlySet<string>,
  imports: ReadonlyMap<string, readonly string[]>,
  bytes: ReadonlyMap<string, number>,
  limit = RENAMED_BYTES,
): Set<string> {
  const importers = new Map<string, string[]>()
  for (const [from, targets] of imports)
    for (const to of targets) {
      const list = importers.get(to)
      if (list) list.push(from)
      else importers.set(to, [from])
    }
  const fits = (chunk: string) => {
    const seen = new Set(importers.get(chunk))
    let size = 0
    for (const from of seen) {
      size += bytes.get(from) ?? 0
      if (from === chunk || size > limit) return false
      for (const next of importers.get(from) ?? []) seen.add(next)
    }
    return true
  }
  return new Set([...mapped].filter((chunk) => !kept.has(chunk) && fits(chunk)))
}

const TRAILER_LINES = ["//# debugId=", "//# sourceMappingURL="]

/**
 * `code` without its trailing `//# debugId=` and `//# sourceMappingURL=` lines and the newlines after them, read from the end:
 * a regular expression for it tries every newline of the file.
 */
export function withoutTrailer(code: string): string {
  let end = code.length
  while (end > 0 && code.charCodeAt(end - 1) === 10) end--
  let cut = -1
  for (let start = code.lastIndexOf("\n", end - 1); start !== -1; start = code.lastIndexOf("\n", end - 1)) {
    // With a backtick the line is the end of a template literal.
    if (!TRAILER_LINES.some((line) => code.startsWith(line, start + 1)) || code.slice(start, end).includes("`")) break
    cut = end = start
    if (end === 0) break
  }
  return cut === -1 ? code : code.slice(0, cut)
}

type Minify = Bun.BuildConfig["minify"]

/** True when `minify` renames identifiers. */
export function minifiesIdentifiers(minify: Minify): boolean {
  return minify === true || (typeof minify === "object" && minify.identifiers === true)
}

/** `minify` without identifier renaming, which `stableChunks` does one file at a time. */
export function withoutIdentifiers(minify: Minify): Minify {
  if (minify === true) return { whitespace: true, syntax: true, identifiers: false }
  return typeof minify === "object" ? { ...minify, identifiers: false } : minify
}

export interface ChunkOptions {
  outdir: string
  sourcemap: Bun.BuildConfig["sourcemap"]
  /** The client build's `minify`; when it renames identifiers, each file is minified again on its own after the rewrite. */
  minify?: Minify
  /** The worker chunk URL of each `__HAMUR_WORKER_<key>__` placeholder. */
  workers?: ReadonlyMap<string, string>
  /** `build.compileHints`: the real paths of the app root, layouts and pages; the entry, the chunks of these files and their static imports start with `COMPILE_HINT`. */
  compileHintFiles?: readonly string[]
  /** Where the per-file minify looks up a body before it minifies it, and stores what it minified. */
  memo?: ContentMemo
  minifyFile?: typeof minifyFile
  /** The adapter's render imports and the component files of the routes, layouts and root, for the graph's `render` and `routes`. */
  render?: RenderImports
  /** The build has no client entry: every document is an island page. */
  noEntry?: boolean
  /** By entry point, the CSS files of each chunk an `import()` loads (`LazyStyles.parts`). */
  sheets?: ReadonlyMap<string, readonly string[]>
  /** The file that took the place of each chunk `joinStart` joined, which other files still import by its old URL. */
  joined?: ReadonlyMap<string, string>
}

export const COMPILE_HINT = "//# allFunctionsCalledOnLoad"

/** The output paths that start with `COMPILE_HINT`: `entry` and the chunks of `files`, each with its static import closure; a chunk reached only by `import()` is not one. */
export function compileHintChunks(
  outputs: Bun.BuildMetafile["outputs"],
  js: readonly string[],
  entry: string,
  files: readonly string[],
): Set<string> {
  const wanted = new Set(files.map((file) => realPath(file)))
  const scripts = new Set(js)
  const hinted = new Set<string>()
  const visit = (path: string) => {
    if (hinted.has(path)) return
    hinted.add(path)
    for (const dependency of outputs[path]?.imports ?? [])
      if (dependency.kind === "import-statement" && scripts.has(dependency.path)) visit(dependency.path)
  }
  for (const path of js) {
    const point = outputs[path]!.entryPoint
    if (
      path === entry ||
      (point !== undefined && !point.startsWith("hamur-virtual:") && wanted.has(realPath(metafilePath(point))))
    )
      visit(path)
  }
  return hinted
}

export const MINIFY_STEP: MemoStep = { name: "minify", version: 1 }

// Bun picks minified names from character counts over the whole build, so one page edit renamed exports of unchanged shared chunks.
export async function minifyFile(
  file: string,
  code: string,
  minify: Minify,
  maps: boolean,
): Promise<{ code: string; map?: SourceMapFile }> {
  await writeFile(file, code)
  return minifyEntry(file, minify, maps)
}

// Bun.build is threaded itself; on 19,574 chunks 16 at a time took 13 s against 85 s one by one.
const MINIFY_CONCURRENCY = 16

interface Minified {
  body: string
  /** With a map: the composed `mappings` and the minified map's `names`. */
  mappings?: string
  names?: string[]
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function minifiedParts({ body, mappings, names }: Minified): Uint8Array[] {
  return [body, ...(mappings !== undefined ? [mappings, JSON.stringify(names ?? [])] : [])].map((part) =>
    encoder.encode(part),
  )
}

function fromParts(parts: Uint8Array[]): Minified {
  const [body, mappings, names] = parts.map((part) => decoder.decode(part))
  return {
    body: body ?? "",
    ...(mappings !== undefined ? { mappings, names: JSON.parse(names ?? "[]") as string[] } : {}),
  }
}

interface ChunkFile {
  path: string
  renamed: string
  text: string
  map?: SourceMapFile
}

/**
 * Rewrites the client build in `outdir` so that each JS file imports the others through chunk specifiers
 * and is named after its own rewritten text; returns the updated metafile, the import map's chunk entries, every chunk's URL and the
 * chunk graph without its CSS.
 */
export async function stableChunks(
  hamur: HamurContext,
  output: Bun.BuildOutput,
  {
    outdir,
    sourcemap,
    minify,
    workers = new Map(),
    compileHintFiles,
    memo,
    minifyFile: minifyOne = minifyFile,
    render,
    noEntry = false,
    sheets: sheetsOf = new Map(),
    joined = new Map(),
  }: ChunkOptions,
): Promise<StableChunks> {
  const { rootDir } = hamur.options
  const base = publicPath(hamur)
  const salt = hamur.options.build.hashSalt
  const outputs = output.metafile!.outputs
  const name = (path: string) => path.replace(/^\.\//, "")
  const js = Object.keys(outputs).filter((path) => path.endsWith(".js"))

  const specifiers = new Map<string, string>()
  const owners = new Map<string, string>()
  const fixed = new Map(
    [
      ...(hamur.documentComponents ?? []).map((entry) => ({ file: entry.file, key: documentChunkKey(hamur, entry) })),
      ...islandChunkEntries(hamur),
      ...registrationEntries(hamur),
    ].map((entry) => [realPath(entry.file), entry.key]),
  )
  let entry = ""
  for (const path of js) {
    const point = outputs[path]!.entryPoint
    if (point === CLIENT_ENTRY_INPUT) {
      entry = path
      specifiers.set(path, entrySpecifier(hamur.options.appId))
      continue
    }
    const own =
      point === undefined || point.startsWith("hamur-virtual:") ? undefined : fixed.get(realPath(metafilePath(point)))
    const inputs = Object.keys(outputs[path]!.inputs)
    // A module both imported by the entry and loaded with import() gets a chunk of its own that only re-exports it, with no inputs.
    const key =
      own ??
      (inputs.length || point === undefined ? chunkKey(inputs, rootDir) : chunkKey([point], rootDir, "re-export\n"))
    const other = owners.get(key)
    if (other) throw new Error(`Two client chunks share the key ${key}: ${name(other)}, ${name(path)}`)
    owners.set(key, path)
    specifiers.set(path, `${chunkPrefix(hamur.options.appId)}${key}`)
  }
  if (!entry && !noEntry) throw new Error(noVirtualOutput(output.metafile!, CLIENT_ENTRY_INPUT))

  const byURL = new Map(
    [...js.map((path) => [path, path] as const), ...joined].map(([from, path]) => [`${base}${name(from)}`, path]),
  )
  // Bun makes every import() target an entry point of its own output, so the import()s are read from each chunk's text, as the rewrite reads them.
  // An extracted async-data handler is fetched only when it runs, and a module of a table when the app picks it, so neither is prefetched.
  const handlers = `${realPath(asyncDataDir(hamur))}${sep}`
  const handler = (path: string) =>
    outputs[path]?.entryPoint !== undefined && realPath(metafilePath(outputs[path]!.entryPoint!)).startsWith(handlers)
  const targets = new Map<string, ImportTarget>()
  for (const [url, path] of byURL) targets.set(url, { specifier: specifiers.get(path)! })
  const cssFiles = (path: string) => sheetsOf.get(outputs[path]!.entryPoint ?? "") ?? []
  const editor = importEditor(targets, hamur.options.appId, (url) => cssFiles(byURL.get(url)!).length > 0)
  const tabled = tableTargets(output.metafile!)
  const keyOf = (path: string) => specifiers.get(path)!.slice(chunkPrefix(hamur.options.appId).length)
  const loads: ChunkLoads = {}
  const written = new Map<string, string[]>()
  const mapped = new Set<string>(entry ? [entry] : [])
  const sidecars = sourcemap === true || sourcemap === "external" || sourcemap === "linked"
  const perFile = minifiesIdentifiers(minify)
  const hinted = compileHintFiles ? compileHintChunks(outputs, js, entry, compileHintFiles) : new Set<string>()
  const files: ChunkFile[] = []
  const bodies = new Map<string, string>()
  interface Prepared {
    path: string
    file: string
    body: string
    map?: SourceMapFile
    failure?: Error
    minified?: Minified
  }
  const prepared: Prepared[] = []
  const statedBy = (path: string) =>
    new Set(outputs[path]!.imports.flatMap(({ kind, path: to }) => (kind === "import-statement" ? to : [])))
  for (const path of js) {
    const file = join(outdir, name(path))
    const code = await readFile(file, "utf8")
    try {
      const framework = path === entry || outputs[path]!.entryPoint?.startsWith("hamur-virtual:")
      // What the route manifest files name; the browser asks for their part without knowing how many there are.
      const discovered = outputs[path]!.entryPoint === ROUTE_CHUNKS_INPUT
      const table = tabled(path)
      const partOf = (target: string) => {
        const size = table.get(target) ?? 0
        const key = keyOf(target)
        if (framework) return discovered || (size > LARGE_TABLE && !render) ? pagePart(key) : undefined
        return size ? `${keyOf(path)}/${key.slice(0, size > LARGE_TABLE ? 2 : 1)}` : keyOf(path)
      }
      const { edits, dynamic, bare } = editor(code, (url) => partOf(byURL.get(url)!))
      const loaded = [...new Set(dynamic.map((url) => byURL.get(url)!))]
      for (const target of loaded) (loads[partOf(target) ?? ENTRY_KEY] ??= []).push(keyOf(target))
      written.set(
        path,
        loaded.filter((target) => !handler(target) && !table.has(target)),
      )
      const stated = statedBy(path)
      for (const url of bare) if (!stated.has(byURL.get(url)!)) mapped.add(byURL.get(url)!)
      for (const found of code.matchAll(WORKER_PLACEHOLDER)) {
        const url = workers.get(found[2]!)
        if (url === undefined)
          throw new Error(
            `The client chunk ${name(path)} holds the placeholder of a worker that was not built (${found[2]}).`,
          )
        edits.push({ start: found.index, end: found.index + found[0].length, text: JSON.stringify(url) })
      }
      const body = withoutTrailer(applyEdits(code, edits))
      const map = sidecars
        ? await readFile(`${file}.map`, "utf8").then(
            (text) => JSON.parse(text) as SourceMapFile,
            () => undefined,
          )
        : undefined
      if (map) map.mappings = shiftMappings(map.mappings, editShifts(code, edits))
      prepared.push({ path, file, body, ...(map ? { map } : {}) })
    } catch (error) {
      prepared.push({ path, file, body: "", failure: error as Error })
      break
    }
  }
  const fromApp = appTargets(output.metafile!)
  const asking = new Set(
    [...written].flatMap(([path, loaded]) => {
      const stated = statedBy(path)
      const asked = loaded.filter((target) => !mapped.has(target) && !stated.has(target))
      const app = asked.length ? fromApp(path) : undefined
      return app && asked.some((target) => app.has(target)) ? [keyOf(path)] : []
    }),
  )
  const dynamic = dynamicImports(
    outputs,
    written,
    specifiers,
    entry,
    hamur.appRoot ? realPath(resolve(process.cwd(), hamur.appRoot)) : undefined,
  )
  const edges = chunkGraph(outputs, specifiers, entry, dynamic, render)

  if (perFile) {
    let next = 0
    let stopped = false
    let hits = 0
    let misses = 0
    // Bun.build spends more time opening each entry as its directory fills up. Keep only the
    // in-flight chunks together, with their original basenames. Nested outputs can share a basename.
    let scratch: Promise<string | undefined> | undefined
    const compact = prepared.length > MINIFY_CONCURRENCY
    const pool =
      minifyOne === minifyFile && prepared.length >= 1024 ? createMinifiers(navigator.hardwareConcurrency) : undefined
    const minifyChunk = async (file: string, body: string, maps: boolean) => {
      const name = basename(file)
      if (!compact || file !== join(outdir, name)) return minifyOne(file, body, minify, maps)
      scratch ??= mkdtemp(join(outdir, ".minify-")).catch(() => undefined)
      const dir = await scratch
      if (!dir) return minifyOne(file, body, minify, maps)
      const entry = join(dir, name)
      try {
        // Start helpers only after enough misses to rule out a warm build with a few edits.
        if (pool && misses > 64) {
          await writeFile(entry, body)
          return await pool.run(entry, minify, maps)
        }
        return await minifyOne(entry, body, minify, maps)
      } catch {
        // Report a failure against the original file, including its path in Bun's diagnostics.
        return minifyOne(file, body, minify, maps)
      } finally {
        await rm(entry, { force: true })
      }
    }
    const minified = async ({ file, body, map }: Prepared): Promise<Minified> => {
      const maps = map !== undefined
      const key =
        memo &&
        memoKey(MINIFY_STEP, { minify, maps, target: "browser", format: "esm" }, map ? [body, map.mappings] : [body])
      const found = key && (await memo!.get(MINIFY_STEP, key))
      if (found) {
        hits++
        return fromParts(found.parts)
      }
      misses++
      const result = await minifyChunk(file, body, maps)
      const done: Minified = {
        body: withoutTrailer(result.code),
        ...(map && result.map
          ? { mappings: composeMappings(result.map.mappings, map.mappings), names: result.map.names ?? [] }
          : {}),
      }
      if (key) await memo!.set(MINIFY_STEP, key, { parts: minifiedParts(done) })
      return done
    }
    const work = async () => {
      while (!stopped && next < prepared.length) {
        const item = prepared[next++]!
        if (item.failure) {
          stopped = true
          return
        }
        try {
          item.minified = await minified(item)
        } catch (error) {
          item.failure = error as Error
          stopped = true
        }
      }
    }
    const args: TraceArgs = {
      files: prepared.length,
      bytes: prepared.reduce((sum, item) => sum + Buffer.byteLength(item.body), 0),
    }
    await hamur.trace.step(
      "client/stable-chunks/minify",
      async () => {
        try {
          await Promise.all(Array.from({ length: Math.min(MINIFY_CONCURRENCY, prepared.length) }, work))
        } finally {
          await pool?.close()
          const dir = await scratch
          if (dir) await rm(dir, { recursive: true, force: true })
        }
        args.hits = hits
        args.misses = misses
        const failed = prepared.find((item) => item.failure)
        if (failed) throw failed.failure
      },
      args,
    )
  }
  const failed = prepared.find((item) => item.failure)
  if (failed) throw failed.failure
  const imports = new Map(
    js.map((path) => [
      path,
      outputs[path]!.imports.filter(({ kind, path: to }) => kind === "import-statement" && specifiers.has(to)).map(
        ({ path: to }) => to,
      ),
    ]),
  )
  // An import() with options resolves through the map, and the server looks up there what the entry imports.
  const kept = new Set(entry ? [entry] : [])
  for (const path of kept) for (const to of imports.get(path)!) kept.add(to)
  for (const path of mapped) kept.add(path)
  for (const targets of imports.values()) for (const to of targets) mapped.add(to)
  // A relative import drops the `?dpl=` of skew protection, which would load the module a second time.
  const unmapped =
    mapped.size > MAP_ENTRIES && !vercelDeploymentId(hamur)
      ? unmappedChunks(
          mapped,
          kept,
          imports,
          new Map(prepared.map(({ path, body, minified }) => [path, Buffer.byteLength(minified?.body ?? body)])),
        )
      : new Set<string>()
  const siblings = new Map<string, ImportTarget>(
    [...unmapped].map((path) => [specifiers.get(path)!, { specifier: "" }]),
  )
  const toSiblings = importEditor(siblings, hamur.options.appId)
  for (const item of unmapped.size ? importedFirst(prepared, unmapped, imports, specifiers) : prepared) {
    const { path } = item
    let { body, map } = item
    if (item.minified) {
      const { mappings, names } = item.minified
      body = item.minified.body
      if (map && mappings !== undefined) map = { ...map, names: names ?? [], mappings }
    }
    if (imports.get(path)!.some((to) => unmapped.has(to))) {
      const { edits } = toSiblings(body)
      if (map) map = { ...map, mappings: shiftMappings(map.mappings, editShifts(body, edits)) }
      body = applyEdits(body, edits)
    }
    if (hinted.has(path)) {
      body = `${COMPILE_HINT}\n${body}`
      if (map) map.mappings = `;${map.mappings}`
    }
    const hashed = `${fileHash(body, salt)}.js`
    // Two files of one text are two modules, each with its own state; one URL would make them one.
    const renamed = bodies.get(hashed) === body ? `${fileHash(`${body}\0${specifiers.get(path)}`, salt)}.js` : hashed
    bodies.set(hashed, body)
    const sibling = siblings.get(specifiers.get(path)!)
    if (sibling) sibling.specifier = `./${renamed}`
    let text = body
    if (map) {
      const debugId = createHash("sha256").update(body).digest("hex").slice(0, 32).toUpperCase()
      map = { ...map, debugId, ...(map.file !== undefined ? { file: renamed } : {}) }
      text = `${body.replace(/\n*$/, "\n")}\n//# debugId=${debugId}\n${sourcemap === "linked" ? `//# sourceMappingURL=${base}${renamed}.map\n` : ""}`
    }
    files.push({ path, renamed, text, ...(map ? { map } : {}) })
  }
  const seen = new Map<string, string>()
  for (const file of files) {
    const other = seen.get(file.renamed)
    if (other) throw new Error(`Two client chunks share the name ${file.renamed}: ${name(other)}, ${name(file.path)}`)
    seen.set(file.renamed, file.path)
  }

  await Promise.all(
    files.flatMap((file) => [
      rm(join(outdir, name(file.path)), { force: true }),
      ...(sidecars ? [rm(join(outdir, `${name(file.path)}.map`), { force: true })] : []),
    ]),
  )
  await Promise.all(
    files.flatMap((file) => [
      writeFile(join(outdir, file.renamed), file.text),
      ...(file.map ? [writeFile(join(outdir, `${file.renamed}.map`), JSON.stringify(file.map))] : []),
    ]),
  )

  const renames = new Map(files.map((file) => [file.path, `./${file.renamed}`]))
  const bytes = new Map(files.map((file) => [file.path, Buffer.byteLength(file.text)]))
  const updated: Bun.BuildMetafile["outputs"] = {}
  for (const [path, meta] of Object.entries(outputs)) {
    updated[renames.get(path) ?? path] = {
      ...meta,
      ...(bytes.has(path) ? { bytes: bytes.get(path)! } : {}),
      imports: meta.imports.map((dependency) => ({
        ...dependency,
        path: renames.get(dependency.path) ?? dependency.path,
      })),
    }
  }

  const urlOf = (path: string) => `${base}${name(renames.get(path) ?? path)}`
  const urls: Record<string, string> = {}
  const importMap: Record<string, string> = {}
  for (const [path, specifier] of [...specifiers].sort(([a, x], [b, y]) =>
    a === entry ? -1 : b === entry ? 1 : x < y ? -1 : 1,
  )) {
    urls[specifier] = urlOf(path)
    if (mapped.has(path) && !unmapped.has(path)) importMap[specifier] = urls[specifier]
  }
  const bySpecifier = new Map([...specifiers].map(([path, specifier]) => [specifier, path]))
  const prefix = chunkPrefix(hamur.options.appId)
  const fileNames = edges.keys.map((key) =>
    name(renames.get(bySpecifier.get(`${prefix}${key}`)!)!).replace(/\.js$/, ""),
  )
  return {
    metafile: { ...output.metafile!, outputs: updated },
    importMap,
    urls,
    graph: { ...edges, files: fileNames },
    loads,
    sheets: Object.fromEntries(js.flatMap((path) => (cssFiles(path).length ? [[keyOf(path), cssFiles(path)]] : []))),
    asking,
  }
}

/** `items` with each of `unmapped` before what imports it, else in specifier order: a name is made from the names it holds. */
function importedFirst<Item extends { path: string }>(
  items: readonly Item[],
  unmapped: ReadonlySet<string>,
  imports: ReadonlyMap<string, readonly string[]>,
  specifiers: ReadonlyMap<string, string>,
): Set<Item> {
  const byPath = new Map(items.map((item) => [item.path, item]))
  const ordered = new Set<Item>()
  const visit = (path: string) => {
    const item = byPath.get(path)!
    if (ordered.has(item)) return
    for (const to of imports.get(path)!) if (unmapped.has(to)) visit(to)
    ordered.add(item)
  }
  for (const path of [...byPath.keys()].sort((a, b) => (specifiers.get(a)! < specifiers.get(b)! ? -1 : 1))) visit(path)
  return ordered
}

/** `map` with the chunk graph's specifier, the entry first and the other chunks in specifier order. */
export function withGraph(map: Record<string, string>, appId: string, url: string): Record<string, string> {
  const entry = entrySpecifier(appId)
  const all = { ...map, [graphSpecifier(appId)]: url }
  return Object.fromEntries(
    Object.entries(all).sort(([a], [b]) => (a === entry ? -1 : b === entry ? 1 : a < b ? -1 : 1)),
  )
}

/** `graph` without the `dynamic` edges to the chunks whose file name is in `left`, so no page prefetches them when idle. */
export function withoutPrefetch<Graph extends Pick<ChunkGraph, "dynamic" | "files">>(
  graph: Graph,
  left: ReadonlySet<string>,
): Graph {
  const dynamic: Record<string, number[]> = {}
  for (const [from, targets] of Object.entries(graph.dynamic)) {
    const kept = targets.filter((at) => !left.has(`${graph.files[at]}.js`))
    if (kept.length) dynamic[from] = kept
  }
  return { ...graph, dynamic }
}

/** The JSON text a chunk graph is one file up to. */
const GRAPH_BYTES = 16_384

/** About the JSON text a part takes in beyond what it has to list. */
const PART_ROOM = 4_096

/**
 * `graph` in parts, by name. The part of a chunk with `import()`s lists the chunks they name with their static closure, those of a table
 * in 16 or 256 parts by the start of their key; `entry` those of the entry and of the framework's own modules, the chunks nothing else lists,
 * the CSS and everything the render imports reach; a `<folder>` the chunks with a `<folder>/<name>` key. A part also takes in what its
 * chunks import with `import()` in turn, nearest first, while that stays within `limit`; `parts` lists the others, whose own part the
 * browser reads as it loads them.
 */
export function chunkGraphParts(graph: ChunkGraph, loads: ChunkLoads, limit = PART_ROOM): Map<string, ChunkGraph> {
  const { keys, imports, files, dynamic, render = {}, routes } = graph
  const position = new Map(keys.map((key, at) => [key, at]))
  const positions = (names: readonly string[]) => names.flatMap((key) => position.get(key) ?? [])
  const roots = new Map<string, number[]>([[ENTRY_KEY, []]])
  const add = (part: string, targets: number[]) => {
    const held = roots.get(part)
    if (held) held.push(...targets)
    else roots.set(part, targets)
  }
  const listed = new Set([...imports.flat(), ...Object.values(loads).flatMap(positions)])
  for (const [from, targets] of Object.entries(loads)) add(from, positions(targets))
  keys.forEach((key, at) => {
    if (key.includes("/")) add(graphPart(key), [at])
    else if (!listed.has(at)) add(ENTRY_KEY, [at])
  })
  add(ENTRY_KEY, Object.values(routes ?? {}))
  const cost = (at: number) => 32 + 5 * imports[at]!.length
  return new Map(
    [...roots].map(([name, targets]) => {
      const isEntry = name === ENTRY_KEY
      const held = new Set<number>()
      const reach = (from: readonly number[], into: Set<number>) => {
        const queue = [...from]
        for (const at of queue) {
          if (held.has(at) || into.has(at)) continue
          into.add(at)
          queue.push(...imports[at]!, ...(isEntry ? (render[String(at)] ?? []) : []))
        }
      }
      reach(targets, held)
      const own = position.get(name)
      const open = new Set(own === undefined ? [] : [own])
      const parts: number[] = []
      let room = limit
      for (const at of held) {
        const next = at === own ? undefined : loads[keys[at]!]
        if (!next) continue
        const more = new Set<number>()
        reach(positions(next), more)
        const size = [...more].reduce((sum, to) => sum + cost(to), 0)
        if (size > room) {
          parts.push(at)
          continue
        }
        room -= size
        open.add(at)
        for (const to of more) held.add(to)
      }
      // The chunk of the part runs already, so its own static imports are not listed.
      const self = own !== undefined && !held.has(own) && dynamic[String(own)] ? own : undefined
      if (self !== undefined) held.add(self)
      const order = [...held].sort((a, b) => a - b)
      const at = new Map(order.map((from, to) => [from, to]))
      const moved = (list: readonly number[]) => list.map((from) => at.get(from)!)
      const edges = (all: Record<string, number[]>, from: Iterable<number>) =>
        Object.fromEntries(
          [...from].flatMap((key) => (all[String(key)] ? [[at.get(key)!, moved(all[String(key)]!)]] : [])),
        )
      const part: ChunkGraph = {
        keys: order.map((from) => keys[from]!),
        imports: order.map((from) => (from === self ? [] : moved(imports[from]!))),
        dynamic: edges(dynamic, open),
        parts: moved(parts),
        ...(isEntry && routes
          ? {
              render: edges(render, order),
              routes: Object.fromEntries(Object.entries(routes).map(([route, from]) => [route, at.get(from)!])),
            }
          : {}),
        files: order.map((from) => files[from]!),
        styles: isEntry ? graph.styles : [],
        css: isEntry ? graph.css : {},
        ...(isEntry && graph.later ? { later: graph.later } : {}),
        ...(isEntry && graph.held ? { held: graph.held } : {}),
      }
      if (graph.sheets) {
        const named = order.flatMap((from, to) =>
          graph.sheets![String(from)] ? [[to, graph.sheets![String(from)]!] as const] : [],
        )
        if (!isEntry)
          part.styles = [...new Set(named.flatMap(([, list]) => list))]
            .sort((a, b) => a - b)
            .map((from) => graph.styles[from]!)
        if (named.length)
          part.sheets = Object.fromEntries(
            named.map(([to, list]) => [to, list.map((from) => part.styles.indexOf(graph.styles[from]!))]),
          )
      }
      return [name, part] as const
    }),
  )
}

/**
 * Writes the chunk graph into `outdir` with `styles` and `css` from `css`, each CSS key and the URL of its file, and adds its files to
 * `metafile`; returns the URL of the file, or of the entry's part. A graph of up to `GRAPH_BYTES` is one file, `<16 hex>.json`; a larger
 * one is `chunks/<16 hex>/<part>.json`, as `chunkGraphParts` splits it. It holds chunk file names, so it is written after the CSS files have theirs.
 */
export async function writeChunkGraph(
  hamur: HamurContext,
  graph: ChunkEdges & Pick<ChunkGraph, "files">,
  loads: ChunkLoads,
  css: Record<string, string>,
  outdir: string,
  metafile: Bun.BuildMetafile,
  sheets: Record<string, readonly string[]> = {},
  lazy?: LazyStylesTable,
): Promise<string> {
  const base = publicPath(hamur)
  const salt = hamur.options.build.hashSalt
  const fileOf = (url: string) => (url.startsWith(base) ? url.slice(base.length) : url).replace(/\.css$/, "")
  const later = Object.entries(lazy?.order ?? {}).map(([key, urls]) => [key, urls.map(fileOf)] as const)
  const linked = new Set([...Object.values(css), ...later.flatMap(([, files]) => files)].map(fileOf))
  const held = (lazy?.held ?? []).flatMap(({ css: url, by }) => {
    const files = by.map(fileOf).filter((file) => linked.has(file))
    return files.length ? [[fileOf(url), files] as const] : []
  })
  const styles = [
    ...new Set([...linked, ...Object.values(sheets).flat().map(fileOf), ...held.map(([file]) => file)]),
  ].sort()
  const positions = new Map(styles.map((file, at) => [file, at]))
  const placed = (entries: ReadonlyArray<readonly [string, readonly string[]]>, keyOf = (key: string) => key) =>
    Object.fromEntries(entries.map(([key, files]) => [keyOf(key), files.map((file) => positions.get(fileOf(file))!)]))
  const chunkAt = new Map(graph.keys.map((key, at) => [key, String(at)]))
  const full: ChunkGraph = {
    ...graph,
    styles,
    css: Object.fromEntries(Object.entries(css).map(([key, url]) => [key, positions.get(fileOf(url))!])),
    ...(Object.keys(sheets).length ? { sheets: placed(Object.entries(sheets), (key) => chunkAt.get(key)!) } : {}),
    ...(later.length ? { later: placed(later) } : {}),
    ...(held.length ? { held: placed(held, (file) => String(positions.get(file)!)) } : {}),
  }
  const text = JSON.stringify(full)
  const written = new Map<string, string>()
  let main = `${fileHash(text, salt)}.json`
  if (Buffer.byteLength(text) <= GRAPH_BYTES) written.set(main, text)
  else {
    const parts = [...chunkGraphParts(full, loads)].map(([name, part]) => [name, JSON.stringify(part)] as const)
    const folder = `chunks/${fileHash(JSON.stringify(parts), salt)}`
    main = `${folder}/${ENTRY_KEY}.json`
    for (const [name, part] of parts) written.set(`${folder}/${name}.json`, part)
  }
  for (const [file, part] of written) {
    await mkdir(dirname(join(outdir, file)), { recursive: true })
    await writeFile(join(outdir, file), part)
    metafile.outputs[`./${file}`] = { bytes: Buffer.byteLength(part), inputs: {}, imports: [], exports: [] }
  }
  return `${base}${main}`
}

/** Renames each CSS file of the client build to `<16 hex>.css` over its bytes and `build.hashSalt`, in the files, the metafile and its `cssBundle` and import paths. */
export async function hashCssFiles(hamur: HamurContext, metafile: Bun.BuildMetafile, outdir: string): Promise<void> {
  const salt = hamur.options.build.hashSalt
  const outputs = metafile.outputs
  const renames = new Map<string, string>()
  const bytes = new Map<string, Buffer>()
  const bundles = new Set(
    Object.values(outputs).flatMap((meta) => (meta.cssBundle !== undefined ? [meta.cssBundle] : [])),
  )
  for (const [path, meta] of Object.entries(outputs)) {
    if (!path.endsWith(".css") || !(bundles.has(path) || meta.entryPoint !== undefined)) continue
    const file = join(outdir, path.replace(/^\.\//, ""))
    const content = await readFile(file)
    renames.set(path, `./${fileHash(content, salt)}.css`)
    bytes.set(path, content)
  }
  await Promise.all(
    [...renames.keys()].flatMap((path) => [
      rm(join(outdir, path), { force: true }),
      rm(join(outdir, `${path}.map`), { force: true }),
    ]),
  )
  await Promise.all([...renames].map(([path, renamed]) => writeFile(join(outdir, renamed), bytes.get(path)!)))
  const updated: Bun.BuildMetafile["outputs"] = {}
  for (const [path, meta] of Object.entries(outputs)) {
    updated[renames.get(path) ?? path] = {
      ...meta,
      ...(meta.cssBundle !== undefined ? { cssBundle: renames.get(meta.cssBundle) ?? meta.cssBundle } : {}),
      imports: meta.imports.map((dependency) => ({
        ...dependency,
        path: renames.get(dependency.path) ?? dependency.path,
      })),
    }
  }
  metafile.outputs = updated
}

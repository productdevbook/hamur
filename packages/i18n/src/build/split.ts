import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { dirname, join, sep } from "node:path"
import type { HamurContext, RouteRecord } from "hamur/kit"

const SCRIPT_LOADERS: Record<string, Bun.JavaScriptLoader> = {
  ".ts": "ts",
  ".mts": "ts",
  ".cts": "ts",
  ".tsx": "tsx",
  ".js": "js",
  ".mjs": "js",
  ".cjs": "js",
  ".jsx": "jsx",
}
export const SOURCE = /\.(?:[cm]?[jt]sx?|vue|svelte|md|mdx|html)$/
const IMPORT_TEXT = /\b(?:import|export)\s+(?:[^'"`;]*?\bfrom\s*)?(["'])([^"'\n]+)\1/g
const DYNAMIC_IMPORT_TEXT = /\bimport\s*\(\s*(["'])([^"'\n]+)\1\s*\)/g
const INLINE_OBJECT = "useTranslation\\s*\\([^()]*\\)\\s*\\)?\\s*\\.\\s*t\\s*"
const BINDING =
  /\b(?:const|let|var)\s+(\{[^}]*\}|[A-Za-z_$][\w$]*)\s*=\s*(?:await\s+)?[\w$.]*?(?:useI18n|useTranslation|translator)\s*\(/g
const baseOf = (name: string): string => name.split("___")[0]!
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

const transpilers = new Map<Bun.Loader, Bun.Transpiler>()

/** What one file asks of the catalog: the literal keys of its `t` calls, and whether any call has a key that is not a literal. */
export interface KeyRead {
  keys: Set<string>
  dynamic: boolean
  /** Offset of the first call whose key is not a literal. */
  at?: number
  /** Key to the offset of its first call. */
  positions: Map<string, number>
}

/** The names a `useI18n()`, `useTranslation(event)` or `translator(code)` result is bound to: the `t` aliases and the whole-result names. */
function boundNames(source: string): { functions: Set<string>; objects: Set<string> } {
  const functions = new Set<string>()
  const objects = new Set<string>()
  for (const found of source.matchAll(BINDING)) {
    const target = found[1]!
    if (!target.startsWith("{")) {
      objects.add(target)
      continue
    }
    for (const member of target.slice(1, -1).split(",")) {
      const named = /^\s*t\s*(?::\s*([A-Za-z_$][\w$]*))?\s*(?:=.*)?$/s.exec(member)
      if (named) functions.add(named[1] ?? "t")
    }
  }
  return { functions, objects }
}

/** The literal first argument of the call whose `(` ends at `at`: its text, `null` when the argument is not a literal, `undefined` for `t()`. */
function firstArgument(source: string, at: number): string | null | undefined {
  let i = at
  while (/\s/.test(source[i] ?? "")) i++
  const quote = source[i]
  if (quote === ")") return undefined
  if (quote !== '"' && quote !== "'" && quote !== "`") return null
  let end = i + 1
  while (end < source.length && source[end] !== quote) {
    if (source[end] === "\\" || (quote === "`" && source[end] === "$" && source[end + 1] === "{")) return null
    end++
  }
  if (end >= source.length) return null
  let after = end + 1
  while (/\s/.test(source[after] ?? "")) after++
  return source[after] === "," || source[after] === ")" ? source.slice(i + 1, end) : null
}

/**
 * The `t("<literal>")`, `t.rich("<literal>")` and `` t(`<no ${}>`) `` calls of one file, under the names a `useI18n()` result was bound to.
 * With `withDynamic`, `t.dynamic("<literal>")` is a key and `t.dynamic(x)` a dynamic call too.
 */
export function readKeys(source: string, withDynamic = true): KeyRead {
  const keys = new Set<string>()
  const positions = new Map<string, number>()
  let dynamic = false
  let at: number | undefined
  const { functions, objects } = boundNames(source)
  const member = withDynamic ? "(?:\\.\\s*(?:rich|dynamic)\\s*)?\\(" : "(?:\\.\\s*rich\\s*)?\\("
  const patterns = [
    new RegExp(INLINE_OBJECT + member, "g"),
    ...[...functions].map((name) => new RegExp("(?<![\\w$.])" + escape(name) + "\\s*" + member, "g")),
    ...[...objects].map((name) => new RegExp("(?<![\\w$.])" + escape(name) + "\\s*\\.\\s*t\\s*" + member, "g")),
  ]
  for (const pattern of patterns) {
    for (const found of source.matchAll(pattern)) {
      const argument = firstArgument(source, found.index + found[0].length)
      if (argument === undefined) continue
      if (argument === null) {
        dynamic = true
        at = at === undefined ? found.index : Math.min(at, found.index)
      } else {
        keys.add(argument)
        positions.set(argument, Math.min(positions.get(argument) ?? found.index, found.index))
      }
    }
  }
  return { keys, dynamic, positions, ...(at === undefined ? {} : { at }) }
}

function importsOf(source: string, file: string, dynamic = false): string[] {
  const loader = SCRIPT_LOADERS[file.slice(file.lastIndexOf("."))]
  if (loader) {
    let transpiler = transpilers.get(loader)
    if (!transpiler) transpilers.set(loader, (transpiler = new Bun.Transpiler({ loader })))
    try {
      return transpiler
        .scan(source)
        .imports.filter((entry) => entry.kind === "import-statement" || (dynamic && entry.kind === "dynamic-import"))
        .map((entry) => entry.path)
    } catch {
      // A file the scanner cannot parse is read by its import lines instead.
    }
  }
  return [...source.matchAll(IMPORT_TEXT), ...(dynamic ? source.matchAll(DYNAMIC_IMPORT_TEXT) : [])].map(
    (found) => found[2]!,
  )
}

export interface SplitReader {
  /** The keys of `entries` and of the files they import statically, and the files among them with a key that is not a literal. */
  read(entries: string[]): Promise<{ keys: Set<string>; dynamic: string[] }>
}

/** Reads each file once; only files under `roots` (the app and its layers, not `node_modules`) are followed, and with `dynamic` the targets of `import()` too. */
export function createSplitReader(roots: string[], { dynamic = false }: { dynamic?: boolean } = {}): SplitReader {
  const files = new Map<string, Promise<{ read: KeyRead; imports: string[] } | undefined>>()
  const inside = (file: string) =>
    !file.includes(sep + "node_modules" + sep) && roots.some((root) => file.startsWith(root + sep)) && SOURCE.test(file)
  const resolve = (specifier: string, from: string): string | undefined => {
    if (!/^[./#]/.test(specifier)) return undefined
    try {
      return Bun.resolveSync(specifier, dirname(from))
    } catch {
      return undefined
    }
  }
  const load = (file: string) => {
    let held = files.get(file)
    if (!held) {
      held = readFile(file, "utf8").then(
        (source) => ({
          read: readKeys(source),
          imports: importsOf(source, file, dynamic).flatMap((specifier) => resolve(specifier, file) ?? []),
        }),
        () => undefined,
      )
      files.set(file, held)
    }
    return held
  }
  return {
    async read(entries) {
      const keys = new Set<string>()
      const dynamic: string[] = []
      const seen = new Set<string>()
      const queue = [...entries]
      for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
        if (seen.has(file)) continue
        seen.add(file)
        const loaded = await load(file)
        if (!loaded) continue
        for (const key of loaded.read.keys) keys.add(key)
        if (loaded.read.dynamic) dynamic.push(file)
        queue.push(...loaded.imports.filter((next) => !seen.has(next) && inside(next)))
      }
      return { keys, dynamic }
    },
  }
}

export interface SplitKeys {
  keys: Set<string>
  /** The files whose route ships the whole catalog. */
  dynamic: string[]
}

export interface SplitPlan {
  shared: SplitKeys
  /** Route base name → keys of its page chain and boundaries, those of `shared` left out. */
  routes: Map<string, SplitKeys>
}

function flatten(
  records: RouteRecord[],
  ancestors: RouteRecord[] = [],
): Array<{ record: RouteRecord; chain: RouteRecord[] }> {
  return records.flatMap((record) => [
    { record, chain: [...ancestors, record] },
    ...flatten(record.children, [...ancestors, record]),
  ])
}

const slotFiles = (record: RouteRecord): string[] =>
  Object.values(record.slots ?? {}).flatMap((slot) => [
    ...(slot.default ? [slot.default] : []),
    ...flatten(slot.routes).map((entry) => entry.record.file),
  ])

const filesOf = (chain: RouteRecord[]): string[] =>
  chain.flatMap((record) => [
    record.file,
    ...[record.error, record.template, record.notFound, record.outletNotFound, record.pending].filter(
      (file): file is string => file !== undefined,
    ),
    ...slotFiles(record),
  ])

/** The `app/error.<ext>` of the app or the first layer that has one. */
function errorFile(hamur: HamurContext): string | undefined {
  for (const { srcDir } of [hamur.options, ...hamur.options.layers]) {
    for (const extension of hamur.adapter.extensions)
      if (existsSync(join(srcDir, "error" + extension))) return join(srcDir, "error" + extension)
  }
  return undefined
}

/** What each route, and the layouts, `app/app.*` and `app/error.*`, read from the catalogs. */
export async function planSplit(hamur: HamurContext): Promise<SplitPlan> {
  const { options } = hamur
  const roots = [options.rootDir, ...options.layers.map((layer) => layer.rootDir)]
  const reader = createSplitReader(roots)
  const error = errorFile(hamur)
  const sharedFiles = [
    ...hamur.layouts.map((layout) => layout.file),
    ...(hamur.appRoot ? [hamur.appRoot] : []),
    ...(hamur.notFound ? [hamur.notFound] : []),
    ...(error ? [error] : []),
  ]
  const shared = await reader.read(sharedFiles)
  const routes = new Map<string, SplitKeys>()
  for (const { record, chain } of flatten(hamur.routes)) {
    const base = baseOf(record.name)
    if (routes.has(base)) continue
    const own = await reader.read(filesOf(chain))
    routes.set(base, { keys: new Set([...own.keys].filter((key) => !shared.keys.has(key))), dynamic: own.dynamic })
  }
  return { shared, routes }
}

/** The base names of the island pages: every route whose chain has `meta.hydrate: "islands"`, under `experimental.islands`. */
export function islandPages(hamur: HamurContext): string[] {
  if (!hamur.options.experimental.islands) return []
  const pages = flatten(hamur.routes)
    .filter(({ chain }) => chain.some((record) => record.hydrate === "islands"))
    .map(({ record }) => baseOf(record.name))
  return [...new Set(pages)]
}

/**
 * What an island page reads from the catalogs in the browser: the files of `app/islands/` of the app and its layers, the app
 * plugins that run in the browser, and what they import, with `import()` or statically.
 */
export function planIslands(hamur: HamurContext): Promise<SplitKeys> {
  const { options } = hamur
  const reader = createSplitReader([options.rootDir, ...options.layers.map((layer) => layer.rootDir)], {
    dynamic: true,
  })
  const plugins = (hamur.plugins ?? []).filter((plugin) => plugin.mode !== "server")
  return reader.read([...(hamur.islands ?? []).map((island) => island.file), ...plugins.map((plugin) => plugin.src)])
}

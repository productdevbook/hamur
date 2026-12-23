import type { BunPlugin } from "bun"
import { rm } from "node:fs/promises"
import { isAbsolute, join, resolve } from "node:path"
import { ISLANDS_START_CHUNK } from "../app/island-keys.ts"
import type { HamurContext } from "./context.ts"
import { isInside } from "../dev/watch.ts"
import { COMPONENT_CHUNKS } from "./markdown-pages.ts"
import { flattenRoutes } from "./module-parts.ts"
import { metafilePath, realPath } from "./paths.ts"
import { mask, parseImports } from "./source-scan.ts"
import { scriptLoader } from "./transform-chain.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"

type Metafile = Bun.BuildMetafile
type OnLoad = Parameters<Bun.PluginBuilder["onLoad"]>
type LoadResult = Awaited<ReturnType<OnLoad[1]>>

/** Below this many chunks a start keeps the build Bun made: a core would save few requests and cost a second bundle. */
const FEWEST_CHUNKS = 12

/** What a load may gain in compressed bytes: the names more chunks pass to each other, not more code. */
const MOST_GROWTH = 1 + 1 / 128

/** An entry point that names what the cores take from outside the app, so an edit of the app's own code leaves the chunk of the libraries as it was. */
export const CORE_LIBRARIES = "#hamur/core-libraries"

const PAGE_ENTRY = "#hamur/client-entry"
const APP_MODULES = "#hamur/app-modules"
const ISLANDS_ENTRY = "#hamur/islands"
/** What the client entry loads before the app's root runs. */
const BEFORE_ROOT = [
  "#hamur/plugins",
  "#hamur/middleware",
  "#hamur/transport",
  "#hamur/search-codec",
  "#hamur/reroute",
  "#hamur/params",
  "#hamur/router-options",
]
/** The modules only a hydrated document's start loads, where the search for what an island page can load ends. */
const PAGE_ONLY = [
  PAGE_ENTRY,
  APP_MODULES,
  "#hamur/routes",
  "#hamur/layouts",
  "#hamur/app-root",
  "#hamur/route-chunks",
].map(virtualInput)
const SCRIPT_LOADERS = ["js", "jsx", "ts", "tsx"]
const NAMESPACED = /^[a-z][\w+.-]+:/i

function virtualInput(id: string): string {
  return `${VIRTUAL_NAMESPACE}:${id}`
}

const inputOf = (path: string, namespace: string): string =>
  namespace === "file" ? realPath(path) : `${namespace}:${path}`

/** What the plugins of one client build returned for each module, so a second bundle runs no transform again. */
export interface LoadRecord {
  results: Map<string, LoadResult>
  /** The final code of each module a plugin gave, by its input. */
  codes: Map<string, { contents: string; loader: string }>
  /** The inputs a hook was asked for, and those one gave a result for. */
  crossed: Set<string>
  answered: Set<string>
}

export const createLoadRecord = (): LoadRecord => ({
  results: new Map(),
  codes: new Map(),
  crossed: new Set(),
  answered: new Set(),
})

/** `plugins` that write what each `onLoad` returns to `record`, or, with `added`, answer from it with the import `added` gives a module. */
export function recordedPlugins(
  plugins: readonly BunPlugin[],
  record: LoadRecord,
  added?: ReadonlyMap<string, string>,
): BunPlugin[] {
  let callbacks = 0
  const unanswered = async (path: string, id: string): Promise<LoadResult> => {
    const loader = scriptLoader(path)
    return loader && { contents: withImport(await Bun.file(path).text(), id), loader }
  }
  const replayed = (result: LoadResult, args: Bun.OnLoadArgs): LoadResult | Promise<LoadResult> => {
    const input = inputOf(args.path, args.namespace)
    const id = added?.get(input)
    if (!id) return result
    if (!result) return args.namespace === "file" && !record.answered.has(input) ? unanswered(args.path, id) : result
    if (!("contents" in result) || typeof result.contents !== "string") return result
    return { ...result, contents: withImport(result.contents, id) }
  }
  const recorded = plugins.map((plugin): BunPlugin => ({
    ...plugin,
    setup(build) {
      return plugin.setup(
        new Proxy(build, {
          get(target, key) {
            const value = Reflect.get(target, key) as unknown
            if (key !== "onLoad") return typeof value === "function" ? value.bind(target) : value
            return (constraints: OnLoad[0], callback: OnLoad[1]) => {
              const at = callbacks++
              return target.onLoad(constraints, async (args) => {
                const slot = `${at}\0${args.namespace}\0${args.path}\0${args.loader}`
                if (added && record.results.has(slot)) return replayed(record.results.get(slot), args)
                const result = await callback(args)
                if (added) return result
                const input = inputOf(args.path, args.namespace)
                record.results.set(slot, result)
                record.crossed.add(input)
                if (result) record.answered.add(input)
                if (result && "contents" in result && typeof result.contents === "string")
                  record.codes.set(input, {
                    contents: result.contents,
                    loader: result.loader ?? args.loader,
                  })
                return result
              })
            }
          },
        }),
      )
    },
  }))
  const uncrossed = [...(added?.keys() ?? [])].filter((input) => !record.crossed.has(input) && isAbsolute(input))
  if (!added || !uncrossed.length) return recorded
  return [
    ...recorded,
    {
      name: "hamur-core-chunk",
      setup(build) {
        const filter = new RegExp(
          `^(?:${uncrossed.map((path) => path.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")).join("|")})$`,
        )
        build.onLoad({ filter, namespace: "file" }, ({ path }) => unanswered(path, added.get(inputOf(path, "file"))!))
      },
    },
  ]
}

/** After the code, so a directive stays first; before an inline source map, which must stay last. */
function withImport(code: string, id: string): string {
  const map = code.lastIndexOf("\n//# sourceMappingURL=")
  const line = `\nimport ${JSON.stringify(id)};`
  return map === -1 ? `${code}${line}\n` : `${code.slice(0, map)}${line}${code.slice(map)}`
}

const BLOCK_HEAD = /(?:^|[^\w$.])(?:if|for|while|switch|catch|with)\s*(?:await\s*)?$/
const SCOPE_TOKEN = /=>\s*\{?|[()[\]{},;]|(?<![\w$.])await(?![\w$])/g

/** Whether `code`, JavaScript as `Bun.Transpiler` prints it, has a top-level `await`. */
export function awaitsAtTopLevel(code: string): boolean {
  if (!/\bawait\b/.test(code)) return false
  const masked = mask(code, { jsx: false })
  // Each open bracket with where it starts and whether it opens a function body; `=>` stands for an arrow's bodiless expression.
  const open: Array<{ token: string; at: number; body: boolean }> = []
  const endArrows = () => {
    while (open.at(-1)?.token === "=>") open.pop()
  }
  let head = -1
  for (const match of masked.matchAll(SCOPE_TOKEN)) {
    const at = match.index
    const token = match[0]
    if (token.startsWith("=>")) open.push({ token: token.endsWith("{") ? "{" : "=>", at, body: true })
    else if (token === "await") {
      if (!open.some(({ body }) => body)) return true
    } else if (token === "," || token === ";") endArrows()
    else if (token === "{") {
      const called = masked.slice(0, at).trimEnd().endsWith(")")
      open.push({ token, at, body: called && !BLOCK_HEAD.test(masked.slice(Math.max(0, head - 40), head)) })
    } else if (token === "(" || token === "[") open.push({ token, at, body: false })
    else {
      endArrows()
      const closed = open.pop()
      if (token === ")") head = closed?.at ?? 0
    }
  }
  return false
}

/** A module's imports as the build kept them: TypeScript's types and unused names are gone. */
function plainScript({ contents, loader }: { contents: string; loader: string }): string {
  return new Bun.Transpiler({ loader: loader as Bun.JavaScriptLoader, trimUnusedImports: true }).transformSync(contents)
}

/** What a module exports: a name of its own by the local that holds it, one it passes on by the import it comes from; `all` lists its `export *`. */
interface ExportTable {
  names: Map<string, { local: string } | { specifier: string; name: string }>
  all: string[]
}

const EXPORT_LIST = /(?<![\w$.])export\s*\{([^}]*)\}(?:\s*from\s*(["']))?/g
const EXPORT_ALL = /(?<![\w$.])export\s*\*\s*(?:as\s+([\w$]+)\s+)?from\s*(["'])/g

function exportTable(script: string): ExportTable {
  const masked = mask(script, { jsx: false })
  const names: ExportTable["names"] = new Map()
  const all: string[] = []
  const specifierAt = (quote: number) => script.slice(quote + 1, masked.indexOf(masked[quote]!, quote + 1))
  const imported = new Map(
    parseImports(script, masked).flatMap(({ specifier, bindings }) =>
      bindings.map(({ local, imported: name }) => [local, { specifier, name }] as const),
    ),
  )
  for (const name of new Bun.Transpiler({ loader: "js" }).scan(script).exports) names.set(name, { local: name })
  for (const match of masked.matchAll(EXPORT_LIST)) {
    const specifier = match[2] === undefined ? undefined : specifierAt(match.index + match[0].length - 1)
    for (const item of match[1]!.split(",")) {
      const [local, name = local] = item.trim().split(/\s+as\s+/)
      if (local)
        names.set(name!, specifier === undefined ? (imported.get(local) ?? { local }) : { specifier, name: local })
    }
  }
  for (const match of masked.matchAll(EXPORT_ALL)) {
    const specifier = specifierAt(match.index + match[0].length - 1)
    if (match[1] === undefined) all.push(specifier)
    else names.set(match[1], { specifier, name: "*" })
  }
  return { names, all }
}

/** The build's modules and chunks, read from its metafile. */
class BuildGraph {
  readonly #inputs: Metafile["inputs"]
  readonly #outputs: Metafile["outputs"]
  readonly #record: LoadRecord
  readonly #keys = new Map<string, string>()
  readonly #chunks = new Map<string, string>()
  readonly #static = new Map<string, Array<{ to: string; specifier: string | undefined }>>()
  readonly #dynamic = new Map<string, string[]>()
  readonly #scripts = new Map<string, string | undefined>()
  readonly #exports = new Map<string, ExportTable>()
  readonly #texts = new Map<string, Promise<string>>()
  readonly #sizes = new Map<string, Promise<number>>()
  readonly #outdir: string
  /** The modules that bring a stylesheet, themselves or through others, by `import()` too as Bun counts it: a page's CSS must not follow an added import. */
  readonly styled: ReadonlySet<string>

  constructor(metafile: Metafile, record: LoadRecord, outdir: string) {
    this.#outdir = outdir
    this.#inputs = metafile.inputs
    this.#outputs = metafile.outputs
    this.#record = record
    const scripts = Object.entries(metafile.outputs).filter(([path]) => path.endsWith(".js"))
    for (const [path, { inputs }] of scripts)
      for (const [input, { bytesInOutput }] of Object.entries(inputs)) if (bytesInOutput) this.#chunks.set(input, path)
    // An entry point that only passes others' exports on has a chunk and no bytes in it.
    for (const [path, { entryPoint }] of scripts)
      if (entryPoint && !this.#chunks.has(entryPoint)) this.#chunks.set(entryPoint, path)
    const styles = Object.entries(metafile.outputs).flatMap(([path, output]) =>
      path.endsWith(".css") ? Object.keys(output.inputs) : [],
    )
    this.styled = this.importersOf(styles, true)
  }

  /** The metafile's name of a file or `#hamur/` module. */
  key(path: string): string | undefined {
    if (path.startsWith("#hamur/")) return this.has(virtualInput(path)) ? virtualInput(path) : undefined
    if (!this.#keys.size) for (const input of Object.keys(this.#inputs)) this.#keys.set(this.path(input), input)
    return this.#keys.get(realPath(path))
  }

  has = (input: string): boolean => Object.hasOwn(this.#inputs, input)
  isScript = (input: string): boolean => this.#inputs[input]?.format === "esm"

  /** A file's real path; a module of a namespace keeps its name. */
  path(input: string): string {
    return NAMESPACED.test(input) && !isAbsolute(input) ? input : realPath(metafilePath(input))
  }

  imports(input: string): Array<{ to: string; specifier: string | undefined }> {
    let found = this.#static.get(input)
    if (!found)
      this.#static.set(
        input,
        (found = (this.#inputs[input]?.imports ?? []).flatMap(({ kind, path, original }) =>
          (kind === "import-statement" || kind === "require-call") && this.has(path)
            ? { to: path, specifier: original }
            : [],
        )),
      )
    return found
  }

  lazyImports(input: string): string[] {
    let found = this.#dynamic.get(input)
    if (!found)
      this.#dynamic.set(
        input,
        (found = (this.#inputs[input]?.imports ?? []).flatMap((entry) => {
          if (entry.kind !== "dynamic-import") return []
          const to = (entry as { entryPoint?: string }).entryPoint ?? entry.path
          return this.has(to) ? [to] : []
        })),
      )
    return found
  }

  /** Every `import()` target of the build. */
  lazyTargets(): Set<string> {
    return new Set(Object.keys(this.#inputs).flatMap((input) => this.lazyImports(input)))
  }

  closure(roots: Iterable<string>, lazy = false, stop: readonly string[] = []): Set<string> {
    const seen = new Set(roots)
    for (const input of seen) {
      if (stop.includes(input)) continue
      for (const { to } of this.imports(input)) seen.add(to)
      if (lazy) for (const to of this.lazyImports(input)) seen.add(to)
    }
    return seen
  }

  importersOf(targets: Iterable<string>, lazy = false): Set<string> {
    const importers = new Map<string, string[]>()
    for (const input of Object.keys(this.#inputs))
      for (const entry of this.#inputs[input]!.imports) {
        const { kind } = entry
        const path = (entry as { entryPoint?: string }).entryPoint ?? entry.path
        if (kind === "dynamic-import" && !lazy) continue
        const list = importers.get(path)
        if (list) list.push(input)
        else importers.set(path, [input])
      }
    const seen = new Set(targets)
    for (const input of seen) for (const importer of importers.get(input) ?? []) seen.add(importer)
    return seen
  }

  chunkOf = (input: string): string | undefined => this.#chunks.get(input)

  /** The chunks a load of `roots` brings with their static imports. */
  chunks(roots: Iterable<string>): Set<string> {
    const seen = new Set([...roots].flatMap((input) => this.#chunks.get(input) ?? []))
    for (const path of seen)
      for (const { path: to, kind } of this.#outputs[path]?.imports ?? [])
        if (kind === "import-statement" && to.endsWith(".js") && this.#outputs[to]) seen.add(to)
    return seen
  }

  /** What the chunks weigh over the wire. */
  async bytes(chunks: Iterable<string>): Promise<number> {
    const sizes = await Promise.all(
      [...chunks].map((chunk) => {
        let size = this.#sizes.get(chunk)
        if (!size) this.#sizes.set(chunk, (size = this.#text(chunk).then((text) => Bun.gzipSync(text).length)))
        return size
      }),
    )
    return sizes.reduce((sum, size) => sum + size, 0)
  }

  async #exportsOf(input: string): Promise<ExportTable> {
    let table = this.#exports.get(input)
    if (!table) {
      const script = await this.script(input)
      this.#exports.set(input, (table = script === undefined ? { names: new Map(), all: [] } : exportTable(script)))
    }
    return table
  }

  #text(chunk: string): Promise<string> {
    let text = this.#texts.get(chunk)
    if (!text) this.#texts.set(chunk, (text = Bun.file(join(this.#outdir, chunk)).text()))
    return text
  }

  /**
   * The module that defines export `name` of a module, when the bundle kept it: its chunk, whose names the build does not shorten, holds the local. A module
   * may import a name only for code the bundle dropped, and a use of it elsewhere would bring that code back.
   */
  async kept(input: string, name: string, seen = new Set<string>()): Promise<string | undefined> {
    const at = `${input}\0${name}`
    if (seen.has(at)) return undefined
    seen.add(at)
    const { names, all } = await this.#exportsOf(input)
    if (name === "*") {
      if (all.length || !names.size) return undefined
      for (const other of names.keys()) if (!(await this.kept(input, other, seen))) return undefined
      return input
    }
    const found = names.get(name)
    const next = (specifier: string) => this.imports(input).find((entry) => entry.specifier === specifier)?.to
    if (!found) {
      for (const specifier of all) {
        const to = next(specifier)
        const holder = to && (await this.kept(to, name, seen))
        if (holder) return holder
      }
      return undefined
    }
    if ("specifier" in found) {
      const to = next(found.specifier)
      return to === undefined ? undefined : this.kept(to, found.name, seen)
    }
    const chunk = this.chunkOf(input)
    if (chunk === undefined) return undefined
    if (name === "default") return input
    const local = new RegExp(`(?<![\\w$])${found.local.replaceAll("$", "\\$")}\\d*(?![\\w$])`)
    return local.test(await this.#text(chunk)) ? input : undefined
  }

  /** The module whose namespace export `name` is, as in `export * as Menu from "./parts.ts"`. */
  async namespaceBehind(input: string, name: string): Promise<string | undefined> {
    if (name === "*") return input
    const found = (await this.#exportsOf(input)).names.get(name)
    if (!found || !("specifier" in found)) return undefined
    const to = this.imports(input).find(({ specifier }) => specifier === found.specifier)?.to
    return to === undefined ? undefined : this.namespaceBehind(to, found.name)
  }

  async exportNames(input: string): Promise<string[]> {
    return [...(await this.#exportsOf(input)).names.keys()]
  }

  /** The plain JavaScript of a module; `undefined` for one that is no script. */
  async script(input: string): Promise<string | undefined> {
    if (this.#scripts.has(input)) return this.#scripts.get(input)
    const path = this.path(input)
    const file = !NAMESPACED.test(path) || isAbsolute(path)
    let code = this.#record.codes.get(path)
    if (!code && file) {
      const loader = scriptLoader(path)
      if (loader) code = { contents: await Bun.file(path).text(), loader }
    }
    const script = code && SCRIPT_LOADERS.includes(code.loader) ? plainScript(code) : undefined
    this.#scripts.set(input, script)
    return script
  }
}

/** The names `script` reads from its namespace import `local`; `undefined` when it uses the namespace itself. */
export function namespaceReads(script: string, local: string): string[] | undefined {
  const names = new Set<string>()
  const uses = new RegExp(
    `(?<![\\w$.]|\\*\\s*as\\s+)${local.replaceAll("$", "\\$")}(?![\\w$])(?:\\s*\\.\\s*([\\w$]+))?`,
    "g",
  )
  for (const [, name] of mask(script, { jsx: false }).matchAll(uses)) {
    if (name === undefined) return undefined
    names.add(name)
  }
  return [...names]
}

/** What some starts have always loaded and run before any other module: each module with the names they take, `*` for its namespace. */
interface Core {
  id: string
  imports: Map<string, Set<string>>
}

class CorePlanner {
  readonly #graph: BuildGraph
  readonly #awaiting: ReadonlySet<string>
  readonly #waiting: ReadonlySet<string>

  constructor(graph: BuildGraph, awaiting: ReadonlySet<string>) {
    this.#graph = graph
    this.#awaiting = awaiting
    this.#waiting = graph.importersOf(awaiting)
  }

  /**
   * The imports of `entries`, in the order they run, without the entries: they are the start. A module that brings a stylesheet or
   * waits for a top-level `await` gives its own imports instead, and none after the first such `await` is taken, as a module loaded
   * during it would run them early. A module `passes` accepts gives its own imports too.
   */
  async core(id: string, entries: readonly string[], passes?: (input: string) => boolean): Promise<Core> {
    const graph = this.#graph
    const imports: Core["imports"] = new Map()
    const seen = new Set<string>()
    const held = new Set<string>()
    let stopped = false
    /** Whether the bundle kept `name`; one name keeps a module, so the core repeats no other of it. */
    const take = async (from: string, name: string): Promise<boolean> => {
      const holder = await graph.kept(from, name)
      if (!holder) return false
      if (held.has(holder)) return true
      held.add(holder)
      const names = imports.get(from) ?? new Set<string>()
      imports.set(from, names.add(name))
      return true
    }
    const visit = async (input: string): Promise<void> => {
      if (seen.has(input)) return
      seen.add(input)
      const script = await graph.script(input)
      const statements = script === undefined ? [] : parseImports(script, mask(script, { jsx: false }))
      for (const { to, specifier } of graph.imports(input)) {
        if (stopped) return
        const importable = !NAMESPACED.test(to) || isAbsolute(to) || to.startsWith(`${VIRTUAL_NAMESPACE}:`)
        if (graph.styled.has(to) || this.#waiting.has(to) || !importable || passes?.(to)) {
          await visit(to)
          if (this.#awaiting.has(to)) stopped = true
          continue
        }
        const names = imports.get(to) ?? new Set<string>()
        imports.set(to, names)
        for (const statement of statements) {
          if (statement.specifier !== specifier) continue
          for (const { kind, imported, local } of statement.bindings) {
            const taken = kind === "namespace" ? (namespaceReads(script!, local) ?? ["*"]) : [imported]
            for (const name of taken) {
              if (names.has(name) || (await take(to, name))) continue
              // The bundle dropped some of the namespace, so its other members are named one by one.
              const behind = await graph.namespaceBehind(to, name)
              if (behind) for (const member of await graph.exportNames(behind)) await take(behind, member)
            }
          }
        }
      }
    }
    for (const entry of entries) await visit(entry)
    return { id, imports }
  }

  source({ imports }: Core): string {
    const lines: string[] = []
    const used: string[] = []
    for (const [input, names] of imports) {
      const from = JSON.stringify(
        input.startsWith(`${VIRTUAL_NAMESPACE}:`) ? input.slice(VIRTUAL_NAMESPACE.length + 1) : this.#graph.path(input),
      )
      const local = () => {
        used.push(`_${used.length}`)
        return used.at(-1)!
      }
      const named = [...names].filter((name) => name !== "*").map((name) => `${name} as ${local()}`)
      if (named.length) lines.push(`import { ${named.join(", ")} } from ${from};`)
      if (names.has("*")) lines.push(`import * as ${local()} from ${from};`)
      if (!names.size) lines.push(`import ${from};`)
    }
    // Bun drops an import of a side-effect-free package unless its names are used, and an unused name is not worth an argument.
    if (used.length) lines.push("const keep = (..._) => {};", `keep(${used.join(", ")});`)
    return `${lines.join("\n")}\n`
  }
}

/** The entry points of the client build the core reads: `islands` as `islandChunkEntries` lists them. */
export interface CoreEntries {
  entrypoints: readonly string[]
  islands: ReadonlyArray<{ key: string; file: string }>
  outdir: string
}

export interface CorePlan {
  /** Each core module's source by its `#hamur/core-*` id. */
  modules: Map<string, string>
  /** The core module each target imports, by `LoadRecord`'s input. */
  added: Map<string, string>
  /** Whether the bundle with the cores gives some page fewer files than the one without, and no page or island more. */
  improves(metafile: Metafile): Promise<boolean>
}

/**
 * Bun puts two modules in one chunk when the same entry points and `import()` targets reach both, and it does not know what a start
 * has loaded before a target, so a module every page needs is cut by which pages also name it. A core module holds the imports a start
 * always runs first; each target only that start loads imports it, which loads nothing more and gives all its modules one chunk.
 * An island page starts without them, so what an island can load gets no core and stays as Bun cut it. `undefined` when a hydrated
 * page's start loads too few chunks to gain.
 */
export async function planCores(
  hamur: HamurContext,
  metafile: Metafile,
  record: LoadRecord,
  { entrypoints, islands, outdir }: CoreEntries,
): Promise<CorePlan | undefined> {
  const graph = new BuildGraph(metafile, record, outdir)
  const keyOf = (path: string) => graph.key(path)
  const keysOf = (paths: readonly string[]) => paths.flatMap((path) => keyOf(path) ?? [])
  const entry = entrypoints.includes(PAGE_ENTRY) ? keyOf(PAGE_ENTRY) : undefined
  if (!entry) return undefined
  const modules = keyOf(APP_MODULES)
  const root = hamur.appRoot ? keyOf(hamur.appRoot) : undefined
  const pageStart = [entry, ...(modules ? [modules] : []), ...(root ? [root] : [])]
  if (graph.chunks(pageStart).size < FEWEST_CHUNKS) return undefined

  const awaiting = new Set<string>()
  await Promise.all(
    [...graph.closure(pageStart)].map(async (input) => {
      if (input === entry) return
      const script = await graph.script(input)
      if (script !== undefined && awaitsAtTopLevel(script)) awaiting.add(input)
    }),
  )
  const planner = new CorePlanner(graph, awaiting)
  const whole = await planner.core("#hamur/core-page", pageStart)
  const beforeRoot = await planner.core("#hamur/core-modules", pageStart.slice(0, modules ? 2 : 1))
  const beforeModules = await planner.core("#hamur/core-entry", [entry])
  const early = graph.closure(keysOf(BEFORE_ROOT), true, PAGE_ONLY)
  /** The cores a target may import, the fullest first; the first whose modules do not import the target is taken. */
  const coresOf = (input: string): Core[] => {
    if (input === entry) return []
    // A client plugin runs before the root and after the plugins listed before it, so it may bring neither forward.
    if (input === modules || early.has(input)) return [beforeModules]
    return input === root ? [beforeRoot, beforeModules] : [whole, beforeRoot, beforeModules]
  }

  const runtime = entrypoints.includes(ISLANDS_ENTRY) ? keyOf(ISLANDS_ENTRY) : undefined
  // Without an island page every document is a hydrated one, so its islands load after the page's start.
  const inPages = islands.flatMap(({ key, file }) =>
    key === ISLANDS_START_CHUNK ? [] : [resolve(hamur.options.rootDir, file)],
  )
  const pageEntries = new Set([
    ...[PAGE_ENTRY, APP_MODULES, "#hamur/route-chunks"],
    ...(runtime ? [] : [COMPONENT_CHUNKS, ...inPages]),
  ])
  const points = entrypoints.map((path) => (path.startsWith("#hamur/") ? path : resolve(hamur.options.rootDir, path)))
  const others = keysOf(points.filter((path) => !pageEntries.has(path)))
  // An island, a registration or a component the server styles loads without the page's start, and so does all they import.
  const elsewhere = graph.closure(others, true, PAGE_ONLY)
  const planned = [beforeModules, beforeRoot, whole]
  const held = new Map(planned.map((core) => [core, graph.closure(core.imports.keys())]))
  const added = new Map<string, string>()
  for (const input of new Set([...graph.lazyTargets(), ...keysOf(points)])) {
    if (elsewhere.has(input) || !graph.isScript(input) || !graph.imports(input).length) continue
    const core = coresOf(input).find((candidate) => !held.get(candidate)!.has(input))
    if (core?.imports.size) added.set(graph.path(input), core.id)
  }
  if (!added.size) return undefined
  const used = new Set(added.values())
  const cores = planned.filter(({ id }) => used.has(id))
  const roots = [hamur.options.rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)].map(realPath)
  const own = (input: string) => {
    const path = graph.path(input)
    return !isAbsolute(path) || (!/[\\/]node_modules[\\/]/.test(path) && roots.some((dir) => isInside(path, dir)))
  }
  const outside = await planner.core(CORE_LIBRARIES, pageStart, own)
  const islandInputs = new Set(keysOf((hamur.islands ?? []).map(({ file }) => file)))
  const besideIslands = others.filter((input) => !islandInputs.has(input))
  const loads = [
    ...flattenRoutes(hamur.routes).flatMap((route) => (route.islands ? [] : [[...pageStart, ...keysOf([route.file])]])),
    ...(runtime ? others.map((input) => [runtime, input]) : []),
    ...(runtime ? [...islandInputs].map((input) => [...besideIslands, input]) : []),
  ]
  return {
    async improves(after) {
      const cored = new BuildGraph(after, record, outdir)
      let fewer = false
      for (const load of loads) {
        const [without, withCore] = [graph.chunks(load), cored.chunks(load)]
        if (withCore.size > without.size) return false
        fewer ||= withCore.size < without.size
        if ((await cored.bytes(withCore)) > (await graph.bytes(without)) * MOST_GROWTH) return false
      }
      return fewer
    },
    modules: new Map([...cores, outside].map((core) => [core.id, planner.source(core)])),
    added,
  }
}

/** Deletes the chunk of `CORE_LIBRARIES` itself, which nothing loads. */
export async function dropLibrariesEntry(output: Bun.BuildOutput, outdir: string): Promise<void> {
  const outputs = output.metafile!.outputs
  for (const [path, { entryPoint }] of Object.entries(outputs)) {
    if (entryPoint !== virtualInput(CORE_LIBRARIES) || !path.endsWith(".js")) continue
    delete outputs[path]
    const file = join(outdir, path.replace(/^\.\//, ""))
    output.outputs = output.outputs.filter((artifact) => artifact.path !== file && artifact.path !== `${file}.map`)
    await Promise.all([rm(file, { force: true }), rm(`${file}.map`, { force: true })])
  }
}

function outputFiles(output: Bun.BuildOutput, outdir: string): Set<string> {
  return new Set([
    ...output.outputs.map(({ path }) => path),
    ...Object.keys(output.metafile?.outputs ?? {}).map((path) => join(outdir, path.replace(/^\.\//, ""))),
  ])
}

/** Deletes the files of a bundle that `kept`, the one taken instead, does not have too. */
export async function dropOutputs(output: Bun.BuildOutput, kept: Bun.BuildOutput, outdir: string): Promise<void> {
  const files = outputFiles(output, outdir).difference(outputFiles(kept, outdir))
  await Promise.all([...files].map((file) => rm(file, { force: true })))
}

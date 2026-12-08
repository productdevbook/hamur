import { mkdir, rename, stat, writeFile } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, resolve } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { realPath } from "../build/paths.ts"
import { runBuild } from "../build/shared.ts"
import { VIRTUAL_NAMESPACE, virtualName } from "../build/vfs.ts"
import { buildLogger } from "../log/index.ts"
import { decodeInlineMap, splitInlineMap } from "../shared/sourcemap.ts"

type Inputs = Bun.BuildMetafile["inputs"]
type Import = Inputs[string]["imports"][number]

/**
 * What a module of the last whole server build is in the unit store: `unit`, a file of its own that every importer
 * imports by its name; `runtime`, a CommonJS or JSON file that Bun loads by its path when the server runs; `inline`, a
 * module of another namespace (an asset, a query) or a file that is not a module of its own (a dropped stylesheet),
 * bundled into each unit that imports it.
 */
export type UnitKind = "unit" | "runtime" | "inline"

const VIRTUAL = `${VIRTUAL_NAMESPACE}:`
const NAMESPACED = /^[a-z][\w-]*:/i
const DRIVE = /^[a-z]:[\\/]/i
const BATCH = 256
const WRITES = 32
/** The file of the whole build's entry, the one a generation's process imports. */
export const ENTRY_UNIT = "index.mjs"

const isFileKey = (key: string) => !NAMESPACED.test(key) || DRIVE.test(key)

export function unitKind(key: string, input: Inputs[string] | undefined): UnitKind {
  if (key.startsWith(VIRTUAL)) return "unit"
  if (!isFileKey(key)) return "inline"
  if (input?.format === "cjs" || input?.format === "json") return "runtime"
  return input?.format === "esm" ? "unit" : "inline"
}

/** The file name of a module's unit: the same for every build of the module, so a unit's importers never change with it. */
export function unitName(key: string, entry: string): string {
  if (key === entry) return ENTRY_UNIT
  const path = key.slice(key.startsWith(VIRTUAL) ? VIRTUAL.length : 0).split("?")[0]!
  const stem =
    basename(path)
      .replace(/\.[^.]*$/, "")
      .replace(/[^\w.-]/g, "_")
      .slice(0, 40) || "module"
  return `${stem}-${Bun.hash(key).toString(36)}.mjs`
}

const targetOf = (entry: Import) => entry.entryPoint ?? entry.path

/** A module's imports as written, in an order of their own: equal for two builds of the module that import the same. */
export const importSignature = (imports: readonly Import[]) =>
  imports
    .map((entry) => `${entry.kind}\0${entry.original ?? entry.path}`)
    .sort()
    .join("\n")

/** `inputs` of a build that ran in `cwd`, with every file named by its absolute path: the runner changes its directory once. */
export function absoluteInputs(inputs: Inputs, cwd: string): Inputs {
  const absolute = (key: string) => (isFileKey(key) ? resolve(cwd, key) : key)
  const out: Inputs = {}
  for (const [key, input] of Object.entries(inputs))
    out[absolute(key)] = {
      ...input,
      imports: input.imports.map((entry) => ({
        ...entry,
        ...(entry.external ? {} : { path: absolute(entry.path) }),
        ...(entry.entryPoint === undefined ? {} : { entryPoint: absolute(entry.entryPoint) }),
      })),
    }
  return out
}

/** Each module's importers in the graph; with `lazy`, only those that import it without a dynamic import. */
export function importersOf(inputs: Inputs, lazy = true): Map<string, string[]> {
  const importers = new Map<string, string[]>()
  for (const [key, input] of Object.entries(inputs))
    for (const entry of input.imports) {
      const target = targetOf(entry)
      if (!(target in inputs) || (!lazy && entry.kind === "dynamic-import")) continue
      const list = importers.get(target)
      if (list) list.push(key)
      else importers.set(target, [key])
    }
  return importers
}

/**
 * The modules a dynamic import loads that hold the modules `keys` without one, such as the pages that render an edited
 * component; `undefined` when `entry` holds one of them without a dynamic import, so every request runs it.
 */
export function lazyRoots(
  inputs: Inputs,
  importers: Map<string, string[]>,
  eager: Map<string, string[]>,
  entry: string,
  keys: Iterable<string>,
): Set<string> | undefined {
  const roots = new Set<string>()
  const seen = new Set<string>()
  const queue = [...keys]
  while (queue.length) {
    const key = queue.pop()!
    if (seen.has(key)) continue
    seen.add(key)
    if (key === entry) return undefined
    const holders = eager.get(key) ?? []
    if ((importers.get(key)?.length ?? 0) > holders.length) roots.add(key)
    queue.push(...holders)
  }
  return roots
}

/**
 * The units an edit of the modules `keys` builds again: each one that is a unit, and each unit that bundles one that is
 * not. A module loaded when the server runs needs none: the new process reads it.
 */
export function unitsTouched(inputs: Inputs, importers: Map<string, string[]>, keys: Iterable<string>): Set<string> {
  const units = new Set<string>()
  const seen = new Set<string>()
  const queue = [...keys]
  while (queue.length) {
    const key = queue.pop()!
    if (seen.has(key)) continue
    seen.add(key)
    const kind = unitKind(key, inputs[key])
    if (kind === "unit") units.add(key)
    else if (kind === "inline") queue.push(...(importers.get(key) ?? []))
  }
  return units
}

/** The files each unit is built from: its own and those of the modules it bundles. */
export function unitSources(inputs: Inputs, key: string): string[] {
  const files: string[] = []
  const seen = new Set<string>()
  const queue = [key]
  while (queue.length) {
    const at = queue.pop()!
    if (seen.has(at)) continue
    seen.add(at)
    if (isFileKey(at)) files.push(at)
    for (const entry of inputs[at]?.imports ?? []) {
      const target = targetOf(entry)
      if (target in inputs && unitKind(target, inputs[target]) === "inline") queue.push(target)
    }
  }
  return files
}

interface Built {
  code: string
  map: string | undefined
  exports: string[]
}

interface UnitRecord {
  exports: string[]
  imports: string
  format: string | undefined
  /** Each file the unit was built from, with the stamp it had before the build read it. */
  sources: Array<[string, string]>
}

export interface UnitStore {
  /** Takes the graph of a whole build run in the current directory, and builds in the background each unit the store lacks or holds from other files. */
  adopt(inputs: Inputs): void
  /** Forgets the graph after a whole build that failed: until the next one serves, every edit builds the whole graph. */
  drop(): void
  /**
   * The files of the modules a dynamic import loads that hold the saved `files`: a request that loads none of them answers
   * as before the edit. `undefined` when one of the files is not in the graph or every request runs it.
   */
  lazyRoots(files: string[]): Set<string> | undefined
  /**
   * Builds again the units the saved `files` reach, with every virtual module, and writes them to the store. Returns the
   * entry to run, or `undefined` when only a whole build serves the edit: a file the last whole build did not load, an
   * import added or removed, an export removed, a module's format changed, or a store not complete. Throws the build
   * error of a file that does not compile; the next patch builds that file's units again with its own.
   */
  patch(files: string[]): Promise<string | undefined>
}

const stampOf = (file: string) =>
  stat(file).then(
    (info) => `${info.ino}:${info.mtimeMs}:${info.size}`,
    () => "",
  )

/**
 * `hamur dev`'s unit store in `dir`: a file per module of the server graph, built with the whole build's plugins, each
 * import resolved from that build's graph. `config` gives the whole build's config; its output options are replaced.
 * Each background batch waits for `quiet`, since the plugins run on the thread that also serves the client bundler.
 */
export function createUnitStore(
  hamur: HamurContext,
  dir: string,
  entrySpecifier: string,
  config: () => Bun.BuildConfig,
  appPath: (file: string) => string,
  quiet: () => Promise<void> = async () => {},
): UnitStore {
  const root = realPath(hamur.options.rootDir)
  const entry = `${VIRTUAL}${entrySpecifier}`
  let inputs: Inputs | undefined
  let importers = new Map<string, string[]>()
  let eager = new Map<string, string[]>()
  /** A saved file's own module and the modules of other namespaces made from it, by the file as the watcher names it. */
  let modulesOf = new Map<string, string[]>()
  const records = new Map<string, UnitRecord>()
  let version = 0
  /** The store holds every unit of the graph: the background build of this graph has ended. */
  let ready = false
  let disabled = false
  /** Units of a patch that failed, so a later one never serves them as they were before it. */
  const failed = new Set<string>()
  let turn: Promise<unknown> = Promise.resolve()
  /** Each importer's imports by kind and specifier, then by specifier alone; filled as a build asks. */
  let lookup = new Map<string, Map<string, Import>>()

  function importOf(graph: Inputs, from: string, specifier: string, kind: string): Import | undefined {
    let byWritten = lookup.get(from)
    if (!byWritten) {
      byWritten = new Map()
      for (const candidate of graph[from]?.imports ?? []) {
        const written = candidate.original ?? candidate.path
        if (!byWritten.has(`${candidate.kind}\0${written}`)) byWritten.set(`${candidate.kind}\0${written}`, candidate)
        if (!byWritten.has(written)) byWritten.set(written, candidate)
      }
      lookup.set(from, byWritten)
    }
    return byWritten.get(`${kind}\0${specifier}`) ?? byWritten.get(specifier)
  }

  const keyOfImporter = (importer: string): string | undefined =>
    virtualName(importer) ?? (isAbsolute(importer) ? importer : undefined)
  const specifierOf = (key: string) => (key.startsWith(VIRTUAL) ? key.slice(VIRTUAL.length) : key)

  /** The module of the graph an import the graph does not list leads to, such as one a package's unused export names. */
  function unlisted(graph: Inputs, specifier: string, importer: string): string | undefined {
    if (`${VIRTUAL}${specifier}` in graph) return `${VIRTUAL}${specifier}`
    if (!isAbsolute(importer)) return undefined
    try {
      const target = Bun.resolveSync(specifier, dirname(importer))
      return target in graph ? target : undefined
    } catch {
      return undefined
    }
  }

  /** Resolves each import as the whole build did; one that leads out of the graph is bundled in. */
  function unitPlugin(graph: Inputs): Bun.BunPlugin {
    const link = (target: string | undefined, attributes = false) => {
      if (target === undefined) return undefined
      const kind = unitKind(target, graph[target])
      if (kind === "runtime") return { path: target, external: true }
      if (kind === "unit" && !attributes) return { path: `./${unitName(target, entry)}`, external: true }
      return undefined
    }
    return {
      name: "hamur-dev-units",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
          if (args.kind === "entry-point-build" || args.kind === "entry-point-run") return undefined
          const from = keyOfImporter(args.importer)
          const found = from === undefined ? undefined : importOf(graph, from, args.path, args.kind)
          if (!found) return link(unlisted(graph, args.path, args.importer))
          if (found.external && found.entryPoint === undefined) return { path: found.path, external: true }
          return link(targetOf(found), !!found.with)
        })
      },
    }
  }

  async function build(graph: Inputs, keys: string[]): Promise<{ built: Map<string, Built>; inputs: Inputs }> {
    const base = config()
    const output = await runBuild(
      {
        ...base,
        entrypoints: keys.map(specifierOf),
        outdir: undefined,
        splitting: false,
        naming: { entry: "[dir]/[name]-[hash].[ext]" },
        sourcemap: "inline",
        metafile: true,
        plugins: [unitPlugin(graph), ...(base.plugins ?? [])],
      },
      "server",
      hamur,
    )
    const cwd = process.cwd()
    const metafile = output.metafile!
    const built = new Map<string, Built>()
    for (const artifact of output.outputs) {
      if (artifact.kind !== "entry-point") continue
      const meta = metafile.outputs[artifact.path] ?? metafile.outputs[artifact.path.replace(/^\.\//, "")]
      if (meta?.entryPoint === undefined) continue
      const { code, encoded } = splitInlineMap(await artifact.text())
      const map = encoded === undefined ? undefined : decodeInlineMap(encoded)
      if (map) map.sources = map.sources.map((source) => (isFileKey(source) ? resolve(cwd, source) : source))
      const key = isFileKey(meta.entryPoint) ? resolve(cwd, meta.entryPoint) : meta.entryPoint
      built.set(key, { code, map: map && JSON.stringify(map), exports: meta.exports })
    }
    return { built, inputs: absoluteInputs(metafile.inputs, cwd) }
  }

  async function write(built: Map<string, Built>): Promise<void> {
    await mkdir(dir, { recursive: true })
    const files: Array<[string, string]> = []
    for (const [key, unit] of built) {
      const name = unitName(key, entry)
      if (unit.map === undefined) files.push([name, unit.code])
      else files.push([name, `${unit.code}\n//# sourceMappingURL=${name}.map\n`], [`${name}.map`, unit.map])
    }
    let next = 0
    // A generation that serves may load a unit for the first time while another is written: each file appears whole.
    await Promise.all(
      Array.from({ length: WRITES }, async () => {
        while (next < files.length) {
          const [name, text] = files[next++]!
          const temporary = join(dir, `.${name}.tmp`)
          await writeFile(temporary, text)
          await rename(temporary, join(dir, name))
        }
      }),
    )
  }

  const sourceStamps = (graph: Inputs, key: string) =>
    Promise.all(
      unitSources(graph, key).map(async (source): Promise<[string, string]> => [source, await stampOf(source)]),
    )

  async function current(graph: Inputs, key: string): Promise<boolean> {
    const known = records.get(key)
    if (!known || key.startsWith(VIRTUAL)) return false
    const input = graph[key]!
    if (known.format !== input.format || known.imports !== importSignature(input.imports)) return false
    const files = unitSources(graph, key)
    if (files.length !== known.sources.length || files.some((file, index) => known.sources[index]![0] !== file))
      return false
    const stamps = await Promise.all(files.map(stampOf))
    return stamps.every((stamp, index) => stamp === known.sources[index]![1])
  }

  async function store(graph: Inputs, keys: string[]): Promise<void> {
    const sources = new Map(await Promise.all(keys.map(async (key) => [key, await sourceStamps(graph, key)] as const)))
    const result = await build(graph, keys)
    await write(result.built)
    for (const [key, unit] of result.built) {
      const input = graph[key]!
      records.set(key, {
        exports: unit.exports,
        imports: importSignature(input.imports),
        format: input.format,
        sources: sources.get(key) ?? [],
      })
    }
  }

  async function sync(graph: Inputs, at: number): Promise<boolean> {
    const units = Object.keys(graph).filter((key) => unitKind(key, graph[key]) === "unit")
    const stale: string[] = []
    for (let start = 0; start < units.length; start += BATCH) {
      await quiet()
      if (at !== version) return false
      const batch = units.slice(start, start + BATCH)
      const fresh = await Promise.all(batch.map((key) => current(graph, key)))
      stale.push(...batch.filter((_, index) => !fresh[index]))
    }
    // The entry goes last, so the store's index.mjs exists only once every unit it imports does.
    stale.sort((a, b) => Number(a === entry) - Number(b === entry))
    for (let start = 0; start < stale.length; start += BATCH) {
      await quiet()
      if (at !== version) return false
      await store(graph, stale.slice(start, start + BATCH))
    }
    return at === version
  }

  async function patch(files: string[]): Promise<string | undefined> {
    const graph = inputs
    if (!graph || disabled || !ready) return undefined
    const keys: string[] = [...failed]
    for (const file of files) {
      const modules = modulesOf.get(file)
      if (!modules) return undefined
      keys.push(...modules)
    }
    const units = unitsTouched(graph, importers, keys)
    for (const key of Object.keys(graph)) if (key.startsWith(VIRTUAL)) units.add(key)
    const keysBuilt = [...units]
    const sources = new Map(
      await Promise.all(keysBuilt.map(async (key) => [key, await sourceStamps(graph, key)] as const)),
    )
    let result: Awaited<ReturnType<typeof build>>
    try {
      result = await build(graph, keysBuilt)
    } catch (error) {
      for (const key of units) if (!key.startsWith(VIRTUAL)) failed.add(key)
      throw error
    }
    for (const [key, input] of Object.entries(result.inputs)) {
      const before = graph[key]
      if (
        before &&
        (before.format !== input.format || importSignature(input.imports) !== importSignature(before.imports))
      )
        return undefined
    }
    for (const [key, unit] of result.built) {
      const known = records.get(key)
      if (!known || known.exports.some((name) => !unit.exports.includes(name))) return undefined
    }
    if (graph !== inputs) return undefined
    await write(result.built)
    for (const [key, unit] of result.built)
      records.set(key, { ...records.get(key)!, exports: unit.exports, sources: sources.get(key) ?? [] })
    failed.clear()
    return join(dir, ENTRY_UNIT)
  }

  return {
    drop() {
      inputs = undefined
      ready = false
      version++
    },
    adopt(relativeInputs) {
      const graph = absoluteInputs(relativeInputs, process.cwd())
      inputs = graph
      lookup = new Map()
      failed.clear()
      importers = importersOf(graph)
      eager = importersOf(graph, false)
      modulesOf = new Map()
      for (const key of Object.keys(graph)) {
        if (key.startsWith(VIRTUAL)) continue
        const path = isFileKey(key) ? key : resolve(root, key.slice(key.indexOf(":") + 1).split("?")[0]!)
        const file = appPath(path)
        const list = modulesOf.get(file)
        if (list) list.push(key)
        else modulesOf.set(file, [key])
      }
      const at = ++version
      ready = false
      if (disabled) return
      void sync(graph, at).then(
        (done) => (ready = done && at === version),
        (error: unknown) => {
          disabled = true
          buildLogger("hamur").debug(
            `Each edit rebuilds the whole server bundle: the unit store failed (${error instanceof Error ? error.message : String(error)})`,
          )
        },
      )
    },
    lazyRoots(files) {
      const graph = inputs
      if (!graph) return undefined
      const keys: string[] = []
      for (const file of files) {
        const modules = modulesOf.get(file)
        if (!modules) return undefined
        keys.push(...modules)
      }
      const roots = lazyRoots(graph, importers, eager, entry, keys)
      if (!roots) return undefined
      const found = new Set<string>()
      for (const key of roots) {
        if (!isFileKey(key)) return undefined
        found.add(appPath(key))
      }
      return found
    },
    patch(files) {
      const next = turn.then(() => patch(files))
      turn = next.catch(() => {})
      return next
    },
  }
}

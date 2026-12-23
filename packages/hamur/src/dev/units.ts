import { copyFile, link, mkdir, readdir, rename, rm, stat } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { realPath } from "../build/paths.ts"
import { runBuild } from "../build/shared.ts"
import { mask, parseImports } from "../build/source-scan.ts"
import { VIRTUAL_NAMESPACE } from "../build/vfs.ts"
import { buildLogger } from "../log/index.ts"
import { decodeInlineMap, splitInlineMap } from "../shared/sourcemap.ts"

type Inputs = Bun.BuildMetafile["inputs"]
type Import = Inputs[string]["imports"][number]

/**
 * What a module of the last whole server build is in the unit store: `unit`, a file of its own that every importer
 * imports by its name, ESM or, for a CommonJS module, CommonJS; `runtime`, a JSON file that Bun loads by its path when
 * the server runs; `inline`, a module of another namespace (an asset, a query) or a file that is not a module of its own
 * (a dropped stylesheet), bundled into each unit that imports it.
 */
export type UnitKind = "unit" | "runtime" | "inline"

const VIRTUAL = `${VIRTUAL_NAMESPACE}:`
const NAMESPACED = /^[a-z][\w-]*:/i
const DRIVE = /^[a-z]:[\\/]/i
const BATCH = 256
const WRITES = 32
/** The folder of the files a unit build emits besides its units, in the store and in each copy of it. */
const ASSETS = "assets"
/** The folder of the store's copies, one per generation that runs units. */
const COPIES = ".generations"
/** Copies made once the store is full, so that the next patches link only the files they wrote. */
const SPARE_COPIES = 2
/** The start of the debug line that says why an edit is served by a build of the whole server. */
export const WHOLE_BUILD = "The whole server is built for this edit"
/** The file of the whole build's entry, the one a generation's process imports. */
export const ENTRY_UNIT = "index.mjs"

const isFileKey = (key: string) => !NAMESPACED.test(key) || DRIVE.test(key)

export function unitKind(key: string, input: Inputs[string] | undefined): UnitKind {
  if (key.startsWith(VIRTUAL)) return "unit"
  if (!isFileKey(key)) return "inline"
  if (input?.format === "json") return "runtime"
  return input?.format === "esm" || input?.format === "cjs" ? "unit" : "inline"
}

/**
 * The file name of a module's unit: the same for every build of the module, so a unit's importers never change with it.
 * A CommonJS module's unit is a `.cjs` file.
 */
export function unitName(key: string, entry: string, format?: string): string {
  if (key === entry) return ENTRY_UNIT
  const path = key.slice(key.startsWith(VIRTUAL) ? VIRTUAL.length : 0).split("?")[0]!
  const stem =
    basename(path)
      .replace(/\.[^.]*$/, "")
      .replace(/[^\w.-]/g, "_")
      .slice(0, 40) || "module"
  return `${stem}-${Bun.hash(key).toString(36)}.${format === "cjs" ? "cjs" : "mjs"}`
}

const targetOf = (entry: Import) => entry.entryPoint ?? entry.path

/** A module's imports as written, in an order of their own: equal for two builds of the module that import the same. */
export const importSignature = (imports: readonly Import[]) =>
  imports
    .map((entry) => `${entry.kind}\0${entry.original ?? entry.path}`)
    .sort()
    .join("\n")

/**
 * How a unit links each import of its own module and of the modules it bundles: the import as written, the module it
 * leads to and that module's format and kind. A unit with the same sources links to other files once this changes, as
 * when a file next to a folder's `index.ts` takes its imports or an import's target turns from CommonJS to ESM.
 */
export function linkSignature(inputs: Inputs, key: string): string {
  const lines: string[] = []
  const seen = new Set<string>()
  const queue = [key]
  while (queue.length) {
    const at = queue.pop()!
    if (seen.has(at)) continue
    seen.add(at)
    for (const entry of inputs[at]?.imports ?? []) {
      const target = targetOf(entry)
      const input = inputs[target]
      const kind = input === undefined ? "outside" : unitKind(target, input)
      lines.push(`${at}\0${entry.kind}\0${entry.original ?? entry.path}\0${target}\0${input?.format ?? ""}\0${kind}`)
      if (kind === "inline") queue.push(target)
    }
  }
  return lines.sort().join("\n")
}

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

const DOCUMENT_COMPONENTS = `${VIRTUAL}#hamur/markdown-components`

/** Each module's importers in the graph; without `lazy`, only those that hold it without a dynamic import, and the list of document components, whose files any page with a renderer may load. */
export function importersOf(inputs: Inputs, lazy = true): Map<string, string[]> {
  const importers = new Map<string, string[]>()
  for (const [key, input] of Object.entries(inputs))
    for (const entry of input.imports) {
      const target = targetOf(entry)
      if (!(target in inputs) || (!lazy && entry.kind === "dynamic-import" && key !== DOCUMENT_COMPONENTS)) continue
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
  format: string | undefined
}

/** A copy of the store, made of links, that one generation runs. */
interface Copy {
  dir: string
  /** The folder of the generation that runs it: the copy is free once that folder is gone. */
  owner: string | undefined
  /** The store's files written since the copy was last brought up to date; `undefined` for every file. */
  stale: Set<string> | undefined
}

interface UnitRecord {
  exports: string[]
  /** See `linkSignature`. */
  links: string
  format: string | undefined
  /** Each file the unit was built from, with the stamp it had before the build read it. */
  sources: Array<[string, string]>
}

export interface UnitStore {
  /** Whether the store is full enough to try an incremental build. */
  ready(): boolean
  /** Takes the graph of a whole build run in the current directory, and builds in the background each unit the store lacks or holds from other files. */
  adopt(inputs: Inputs): void
  /** Forgets the graph after a whole build that failed: until the next one serves, every edit builds the whole graph. */
  drop(): void
  /** Forgets the graph for good and resolves once nothing writes to the store's folder any more. */
  close(): Promise<void>
  /**
   * The files of the modules a dynamic import loads that hold the saved `files`: a request that loads none of them answers
   * as before the edit. `undefined` when one of the files is not in the graph or every request runs it.
   */
  lazyRoots(files: string[]): Set<string> | undefined
  /**
   * Builds again the units the saved `files` reach, with every virtual module, writes them to the store, and returns the
   * entry of a copy of the store for the generation whose folder is `owner`: a generation that still serves keeps loading
   * its own units, and the copy is used again once `owner` is removed. `undefined` when only a whole build serves the
   * edit: a file the last whole build did not load, an import or its bindings changed, an export removed, a module's format
   * changed, a unit that could not be written, or a store not complete. Throws the build error of a file that does not
   * compile; the next patch builds that file's units again with its own.
   */
  patch(files: string[], owner: string): Promise<string | undefined>
}

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  )

/** Runs `work` on every item, `WRITES` at a time. */
async function each<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  await Promise.all(
    Array.from({ length: WRITES }, async () => {
      while (next < items.length) await work(items[next++]!)
    }),
  )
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
  /** The units built from a file in the build folder, which a plugin may write again from a saved file as a build starts. */
  let generated: string[] = []
  const buildDirs = [...new Set([hamur.options.buildDir, realPath(hamur.options.buildDir)])].map((path) => path + sep)
  const records = new Map<string, UnitRecord>()
  let version = 0
  /** The store holds every unit of the graph: the background build of this graph has ended. */
  let ready = false
  let disabled = false
  let closed = false
  /** Units of a patch that failed, so a later one never serves them as they were before it. */
  const failed = new Set<string>()
  let turn: Promise<unknown> = Promise.resolve()
  const copies: Copy[] = []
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

  /** An importer's key in the graph and the folder its imports resolve from; `undefined` for a module of another namespace. */
  const importerOf = ({ importer, namespace, resolveDir }: Bun.OnResolveArgs) => {
    if (namespace === VIRTUAL_NAMESPACE) return { key: `${VIRTUAL}${importer}`, dir: resolveDir }
    return isAbsolute(importer) ? { key: importer, dir: dirname(importer) } : undefined
  }
  const specifierOf = (key: string) => (key.startsWith(VIRTUAL) ? key.slice(VIRTUAL.length) : key)

  /** The module of the graph an import the graph does not list leads to, such as one a package's unused export names. */
  function unlisted(graph: Inputs, specifier: string, dir: string | undefined): string | undefined {
    if (`${VIRTUAL}${specifier}` in graph) return `${VIRTUAL}${specifier}`
    if (!dir) return undefined
    try {
      const target = Bun.resolveSync(specifier, dir)
      return target in graph ? target : undefined
    } catch {
      return undefined
    }
  }

  /** Resolves each import as the whole build did; one that leads out of the graph is bundled in. */
  function unitPlugin(graph: Inputs): Bun.BunPlugin {
    const linked = (target: string | undefined, attributes = false) => {
      if (target === undefined) return undefined
      const kind = unitKind(target, graph[target])
      if (kind === "runtime") return { path: target, external: true }
      if (kind === "unit" && !attributes)
        return { path: `./${unitName(target, entry, graph[target]?.format)}`, external: true }
      return undefined
    }
    return {
      name: "hamur-dev-units",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
          if (args.kind === "entry-point-build" || args.kind === "entry-point-run") return undefined
          const from = importerOf(args)
          const found = from && importOf(graph, from.key, args.path, args.kind)
          // Bun's metafile names an import that tree shaking dropped as external; a unit keeps every export, so it needs the import.
          if (!found || (found.external && found.entryPoint === undefined))
            return linked(unlisted(graph, args.path, from?.dir))
          return linked(targetOf(found), !!found.with)
        })
      },
    }
  }

  /** Runs `work` after every store write and patch before it: the store has one writer at a time. */
  function exclusive<T>(work: () => Promise<T>): Promise<T> {
    const next = turn.then(work)
    turn = next.catch(() => {})
    return next
  }

  async function buildGroup(graph: Inputs, keys: string[], format: "esm" | "cjs") {
    const base = config()
    const output = await runBuild(
      {
        ...base,
        entrypoints: keys.map(specifierOf),
        outdir: undefined,
        format,
        splitting: false,
        naming: { entry: "[dir]/[name]-[hash].[ext]", asset: `${ASSETS}/[name]-[hash].[ext]` },
        // As in the whole build, where every chunk sits next to the `assets` folder: a unit sits at the root of the store.
        publicPath: "./",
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
    const assets = new Map<string, Blob>()
    for (const artifact of output.outputs) {
      if (artifact.kind === "asset") {
        assets.set(artifact.path.replace(/^\.\//, ""), artifact)
        continue
      }
      if (artifact.kind !== "entry-point") continue
      const meta = metafile.outputs[artifact.path] ?? metafile.outputs[artifact.path.replace(/^\.\//, "")]
      if (meta?.entryPoint === undefined) continue
      const { code, encoded } = splitInlineMap(await artifact.text())
      const map = encoded === undefined ? undefined : decodeInlineMap(encoded)
      if (map) map.sources = map.sources.map((source) => (isFileKey(source) ? resolve(cwd, source) : source))
      const key = isFileKey(meta.entryPoint) ? resolve(cwd, meta.entryPoint) : meta.entryPoint
      built.set(key, { code, map: map && JSON.stringify(map), exports: meta.exports, format })
    }
    return { built, assets, inputs: absoluteInputs(metafile.inputs, cwd) }
  }

  /** Builds the units of `keys`: the CommonJS ones in a CommonJS build, so that `define` and the plugins reach them too. */
  async function build(graph: Inputs, keys: string[]) {
    const built = new Map<string, Built>()
    const assets = new Map<string, Blob>()
    const inputs: Inputs = {}
    const cjs = keys.filter((key) => graph[key]?.format === "cjs")
    const esm = keys.filter((key) => graph[key]?.format !== "cjs")
    for (const [format, group] of [
      ["esm", esm],
      ["cjs", cjs],
    ] as const) {
      if (!group.length) continue
      const result = await buildGroup(graph, group, format)
      for (const [key, unit] of result.built) built.set(key, unit)
      for (const [path, asset] of result.assets) assets.set(path, asset)
      Object.assign(inputs, result.inputs)
    }
    return { built, assets, inputs }
  }

  let temporaries = 0
  /** Writes `text` to `path` through a file of its own name, so that the file appears whole; tries twice. */
  async function put(path: string, text: string | Blob): Promise<boolean> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const temporary = join(dirname(path), `.${basename(path)}.${++temporaries}.tmp`)
      try {
        await Bun.write(temporary, text)
        await rename(temporary, path)
        return true
      } catch {}
    }
    return false
  }

  const unitText = (name: string, unit: Built) =>
    unit.map === undefined ? unit.code : `${unit.code}\n//# sourceMappingURL=${name}.map\n`

  /** Writes the units and the files they emitted; returns the units, by key, that could not be written. */
  async function write(built: Map<string, Built>, assets: Map<string, Blob>): Promise<Set<string>> {
    await mkdir(join(dir, ASSETS), { recursive: true })
    const files: Array<[string | undefined, string, string | Blob]> = []
    for (const [path, asset] of assets) files.push([undefined, path, asset])
    for (const [key, unit] of built) {
      const name = unitName(key, entry, unit.format)
      files.push([key, name, unitText(name, unit)])
      if (unit.map !== undefined) files.push([key, `${name}.map`, unit.map])
    }
    const unwritten = new Set<string>()
    let assetsLost = false
    await each(files, async ([key, name, text]) => {
      for (const copy of copies) copy.stale?.add(name)
      if (await put(join(dir, name), text)) return
      if (key === undefined) assetsLost = true
      else unwritten.add(key)
    })
    return assetsLost ? new Set(built.keys()) : unwritten
  }

  /** Links into `copy`, which no generation runs, each file of the store written since its last refresh, or every one. */
  async function refresh(copy: Copy): Promise<void> {
    let names = copy.stale && [...copy.stale]
    if (!names) {
      await rm(copy.dir, { recursive: true, force: true })
      names = [
        ...(await readdir(dir)).filter((name) => !name.startsWith(".") && name !== ASSETS),
        ...(await readdir(join(dir, ASSETS))).filter((name) => !name.startsWith(".")).map((name) => join(ASSETS, name)),
      ]
    }
    await mkdir(join(copy.dir, ASSETS), { recursive: true })
    await each(names, async (name) => {
      const from = join(dir, name)
      const to = join(copy.dir, name)
      await rm(to, { force: true })
      await link(from, to).catch(() => copyFile(from, to))
    })
    copy.stale = new Set()
  }

  /** A copy of the store as it is now that no generation runs; a new one when every copy is taken. */
  async function freeCopy(): Promise<Copy> {
    let copy: Copy | undefined
    for (const candidate of copies)
      if (candidate.owner === undefined || !(await exists(candidate.owner))) {
        copy = candidate
        break
      }
    if (!copy)
      copies.push((copy = { dir: join(dir, COPIES, String(copies.length)), owner: undefined, stale: undefined }))
    copy.owner = undefined
    await refresh(copy)
    return copy
  }

  const sourceStamps = (graph: Inputs, key: string) =>
    Promise.all(
      unitSources(graph, key).map(async (source): Promise<[string, string]> => [source, await stampOf(source)]),
    )

  async function current(graph: Inputs, key: string): Promise<boolean> {
    const known = records.get(key)
    if (!known || key.startsWith(VIRTUAL)) return false
    const input = graph[key]!
    if (known.format !== input.format || known.links !== linkSignature(graph, key)) return false
    const files = unitSources(graph, key)
    if (files.length !== known.sources.length || files.some((file, index) => known.sources[index]![0] !== file))
      return false
    const stamps = await Promise.all(files.map(stampOf))
    return stamps.every((stamp, index) => stamp === known.sources[index]![1])
  }

  /** Builds and writes the units of `keys` for the graph of `at`, unless a newer graph came first; returns those not written. */
  async function store(graph: Inputs, keys: string[], at: number): Promise<string[]> {
    if (at !== version) return []
    const sources = new Map(await Promise.all(keys.map(async (key) => [key, await sourceStamps(graph, key)] as const)))
    const result = await build(graph, keys)
    if (at !== version) return []
    const unwritten = await write(result.built, result.assets)
    for (const [key, unit] of result.built) {
      if (unwritten.has(key)) {
        records.delete(key)
        continue
      }
      records.set(key, {
        exports: unit.exports,
        links: linkSignature(graph, key),
        format: graph[key]!.format,
        sources: sources.get(key) ?? [],
      })
    }
    return [...unwritten]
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
    let missing: string[] = []
    for (let start = 0; start < stale.length; start += BATCH) {
      await quiet()
      if (at !== version) return false
      const batch = stale.slice(start, start + BATCH)
      missing.push(...(await exclusive(() => store(graph, batch, at))))
    }
    if (missing.length && at === version) {
      await quiet()
      const again = missing
      missing = await exclusive(() => store(graph, again, at))
    }
    return at === version && !missing.length
  }

  /** Makes the copies a full store starts with, each once the client bundler is quiet; a patch that comes first waits for one. */
  async function spare(): Promise<void> {
    for (let made = true; made;) {
      await quiet()
      made = await exclusive(async () => {
        if (closed || copies.length >= SPARE_COPIES) return false
        const copy: Copy = { dir: join(dir, COPIES, String(copies.length)), owner: undefined, stale: undefined }
        copies.push(copy)
        await refresh(copy).catch(() => {})
        return true
      })
    }
  }

  // Bun leaves cross-unit imports external. Compare the imports actually emitted, since a
  // body edit can start using a previously unused name without changing the source imports.
  const scanner = new Bun.Transpiler({ loader: "js" })
  function bindings(code: string, masked?: string) {
    const edges = scanner.scanImports(code).filter((edge) => edge.kind === "import-statement")
    if (!edges.length) return []
    const statements = parseImports(code, masked ?? mask(code, { jsx: false }))
    if (statements.length !== edges.length || statements.some((s, i) => s.specifier !== edges[i]!.path)) return
    return statements
  }

  // Bun ends an ESM unit with the list of local bindings it exports. An alias of an
  // import can forward a missing name. Leave it, export * and unfamiliar output to Bun.
  function localExports(code: string): Set<string> | undefined {
    const masked = mask(code, { jsx: false })
    const list = /(?:^|\n)export \{([^{}]*)\};\s*$/.exec(masked)?.[1]
    if (!list) return
    const imports = bindings(code, masked)
    if (!imports) return
    const imported = new Set(imports.flatMap((s) => s.bindings.map((b) => b.local)))
    const local = new Set<string>()
    for (const part of list.split(",")) {
      const match = /^([\w$]+)(?: as ([\w$]+))?$/.exec(part.trim())
      if (!match) return
      if (!imported.has(match[1]!)) local.add(match[2] ?? match[1]!)
    }
    return local
  }

  async function linkedBindings(graph: Inputs, built: Map<string, Built>, key: string, unit: Built): Promise<boolean> {
    const name = unitName(key, entry, unit.format)
    const previous = await Bun.file(join(dir, name)).text()
    if (previous === unitText(name, unit)) return true
    const before = bindings(previous)
    const next = bindings(unit.code)
    if (!before || !next || before.length !== next.length) return false
    for (const [index, statement] of next.entries()) {
      const old = before[index]!
      const { specifier, start, end, bindings: names } = statement
      if (previous.slice(old.start, old.end) === unit.code.slice(start, end)) continue
      if (old.specifier !== specifier || graph[key]?.format !== "esm") return false
      if ([...old.bindings, ...names].some((binding) => binding.kind === "namespace")) return false
      const edge = graph[key]!.imports.find((item) => {
        if (item.kind !== "import-statement" || item.external) return false
        const target = targetOf(item)
        return graph[target]?.format === "esm" && specifier === `./${unitName(target, entry, "esm")}`
      })
      if (!edge) return false
      const target = targetOf(edge)
      const patch = built.get(target)
      const current = patch ?? records.get(target)
      if (!current || names.some(({ imported }) => !current.exports.includes(imported))) return false
      if (graph[target]!.imports.some((item) => item.kind === "import-statement")) {
        const code = patch?.code ?? (await Bun.file(join(dir, specifier)).text())
        const local = localExports(code)
        if (!local || names.some(({ imported }) => !local.has(imported))) return false
      }
    }
    return true
  }

  /** Logs why the whole server is built for an edit, for `--log-level debug`. */
  function whole(reason: string): undefined {
    buildLogger("hamur").debug(`${WHOLE_BUILD}: ${reason}`)
    return undefined
  }

  async function patch(files: string[], owner: string): Promise<string | undefined> {
    const graph = inputs
    if (!graph) return whole("no server build serves")
    if (disabled) return whole("the unit store is off")
    if (!ready) return whole("the unit store is not full yet")
    const keys: string[] = [...failed]
    for (const file of files) {
      const modules = modulesOf.get(file)
      if (!modules) return whole(`${file} is not in the last server build`)
      keys.push(...modules)
    }
    const units = unitsTouched(graph, importers, keys)
    for (const key of Object.keys(graph)) if (key.startsWith(VIRTUAL)) units.add(key)
    const sources = new Map<string, Array<[string, string]>>()
    const built = async (keys: string[]) => {
      await Promise.all(keys.map(async (key) => sources.set(key, await sourceStamps(graph, key))))
      try {
        return await build(graph, keys)
      } catch (error) {
        for (const key of keys) if (!key.startsWith(VIRTUAL)) failed.add(key)
        throw error
      }
    }
    const result = await built([...units])
    // As the build started, a plugin may have written a module in the build folder again from a saved file (a Markdown page).
    const late: string[] = []
    for (const key of generated) if (!units.has(key) && !(await current(graph, key))) late.push(key)
    if (late.length) {
      const more = await built(late)
      for (const [key, unit] of more.built) result.built.set(key, unit)
      for (const [path, asset] of more.assets) result.assets.set(path, asset)
      Object.assign(result.inputs, more.inputs)
    }
    for (const [key, input] of Object.entries(result.inputs)) {
      const before = graph[key]
      if (before && before.format !== input.format) return whole(`the format of ${key} changed`)
      if (before && importSignature(input.imports) !== importSignature(before.imports))
        return whole(`the imports of ${key} changed`)
    }
    for (const [key, unit] of result.built) {
      const known = records.get(key)
      if (!known) return whole(`the unit store holds no unit of ${key}`)
      const removed = known.exports.find((name) => !unit.exports.includes(name))
      if (removed !== undefined) return whole(`${key} no longer exports ${removed}`)
    }
    let relink: string | undefined
    await each([...result.built], async ([key, unit]) => {
      if (!relink && !(await linkedBindings(graph, result.built, key, unit).catch(() => false))) relink = key
    })
    if (relink) return whole(`the imports of ${relink} need linking`)
    if (graph !== inputs) return whole("a newer server build came first")
    const unwritten = await write(result.built, result.assets)
    for (const [key, unit] of result.built) {
      if (unwritten.has(key)) records.delete(key)
      else records.set(key, { ...records.get(key)!, exports: unit.exports, sources: sources.get(key) ?? [] })
    }
    // The store lacks these units now, so the whole build that serves the edit is followed by a fill that writes them.
    if (unwritten.size) return whole(`${[...unwritten].join(", ")} could not be written`)
    failed.clear()
    try {
      const copy = await freeCopy()
      await mkdir(owner, { recursive: true })
      copy.owner = owner
      return join(copy.dir, ENTRY_UNIT)
    } catch (error) {
      return whole(
        `no copy of the unit store could be made (${error instanceof Error ? error.message : String(error)})`,
      )
    }
  }

  function drop(): void {
    inputs = undefined
    ready = false
    version++
  }

  return {
    ready: () => ready,
    drop,
    async close() {
      closed = true
      drop()
      await turn
    },
    adopt(relativeInputs) {
      if (closed) return
      const graph = absoluteInputs(relativeInputs, process.cwd())
      inputs = graph
      lookup = new Map()
      failed.clear()
      importers = importersOf(graph)
      eager = importersOf(graph, false)
      generated = [
        ...unitsTouched(
          graph,
          importers,
          Object.keys(graph).filter((key) => isFileKey(key) && buildDirs.some((path) => key.startsWith(path))),
        ),
      ]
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
        (done) => {
          ready = done && at === version
          if (ready) void spare()
        },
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
    patch: (files, owner) => exclusive(() => patch(files, owner)),
  }
}

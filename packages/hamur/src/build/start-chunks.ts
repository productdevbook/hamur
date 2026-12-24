import { readFile, rm, writeFile } from "node:fs/promises"
import { isAbsolute, join } from "node:path"
import { SourceTextModule } from "node:vm"
import { isInside } from "../dev/watch.ts"
import { buildLogger } from "../log/index.ts"
import { withInlineMap, type SourceMapV3 } from "../shared/sourcemap.ts"
import { publicPath } from "./asset-name.ts"
import { withoutTrailer } from "./chunks.ts"
import type { HamurContext } from "./context.ts"
import { APP_MODULES_INPUT, CLIENT_ENTRY_INPUT, ROUTE_CHUNKS_INPUT } from "./manifest.ts"
import { metafilePath, realPath } from "./paths.ts"

type Outputs = Bun.BuildMetafile["outputs"]

export interface JoinedStart {
  metafile: Bun.BuildMetafile
  /** The file that holds each joined chunk, by the paths of the metafile. */
  joined: ReadonlyMap<string, string>
}

export interface StartGraph {
  /** The app's folders: code in them is its own, all other code its packages'. */
  ownDirs: readonly string[]
  /** The app root's file. */
  root?: string | undefined
  /** Files that are entry points and yet load only after a page's start. */
  afterStart?: readonly string[]
}

const NAMESPACE = "hamur-start"
const PACKAGES_APART = 32 * 1024
const NAMESPACED = /^[a-z][\w+.-]+:/i

const linksOf = (outputs: Outputs, path: string, kinds: readonly string[]): string[] =>
  outputs[path]!.imports.flatMap((entry) => (kinds.includes(entry.kind) && outputs[entry.path] ? [entry.path] : []))

/** The chunks a load of `roots` runs, in the order it runs them. */
export function runOrder(outputs: Outputs, roots: readonly string[]): string[] {
  const seen = new Set<string>()
  const order: string[] = []
  const visit = (path: string) => {
    if (seen.has(path)) return
    seen.add(path)
    linksOf(outputs, path, ["import-statement"]).forEach(visit)
    order.push(path)
  }
  roots.forEach(visit)
  return order
}

/** Every chunk that `roots` load now or later, up to `stops`. */
function reachable(outputs: Outputs, roots: readonly string[], stops: ReadonlySet<string>): Set<string> {
  const seen = new Set(roots)
  for (const path of seen)
    for (const to of linksOf(outputs, path, ["import-statement", "dynamic-import"])) if (!stops.has(to)) seen.add(to)
  return seen
}

/**
 * Whether each chunk of `order` goes with the app's own code, so an edit of the app leaves the files of its packages as they were.
 * Packages of fewer than `PACKAGES_APART` bytes in a row are not worth a file and go with the app's code beside them.
 */
function withApp(outputs: Outputs, order: readonly string[], ownDirs: readonly string[]): boolean[] {
  const own = (input: string) => {
    if (NAMESPACED.test(input) && !isAbsolute(input)) return true
    const path = realPath(metafilePath(input))
    return !/[\\/]node_modules[\\/]/.test(path) && ownDirs.some((dir) => isInside(path, realPath(dir)))
  }
  const sizes = order.map((path) => {
    let app = 0
    let packages = 0
    for (const [input, { bytesInOutput }] of Object.entries(outputs[path]!.inputs))
      if (own(input)) app += bytesInOutput
      else packages += bytesInOutput
    return { app: app > packages, bytes: app + packages }
  })
  const marks: boolean[] = []
  while (marks.length < sizes.length) {
    const next = sizes.findIndex(({ app }, at) => at >= marks.length && app)
    const stretch = sizes.slice(marks.length, next === -1 ? undefined : next)
    const small = stretch.reduce((sum, { bytes }) => sum + bytes, 0) < PACKAGES_APART
    marks.push(...stretch.map(() => small))
    if (next !== -1) marks.push(true)
  }
  return marks
}

/** The chunks a page's document, plugins and root load, in the order they run, and `stages`, the three that load them. */
function startOrder(outputs: Outputs, root: string | undefined) {
  const fileOf = (input: string) => (input.startsWith("hamur-virtual:") ? input : realPath(metafilePath(input)))
  const points = new Map(
    Object.entries(outputs).flatMap(([path, { entryPoint }]) =>
      entryPoint && path.endsWith(".js") ? [[fileOf(entryPoint), path] as const] : [],
    ),
  )
  const pointsOf = (files: readonly string[]) => files.flatMap((file) => points.get(fileOf(file)) ?? [])
  const start = pointsOf([CLIENT_ENTRY_INPUT, APP_MODULES_INPUT])
  const stages = start.length === 2 ? [...start, ...pointsOf(root ? [root] : [])] : []
  return { stages, order: runOrder(outputs, stages), pointsOf }
}

/**
 * The runs of chunks that every start of a page loads one after the other. As one file each, every load runs the same chunks in the
 * same order as before: a chunk that anything loads without the rest of its run, such as an island, is not in that run.
 */
export function startRuns(outputs: Outputs, { ownDirs, root, afterStart = [] }: StartGraph): string[][] {
  const { stages, order, pointsOf } = startOrder(outputs, root)
  const [entry, modules] = stages
  if (!entry || !modules) return []
  const scripts = Object.keys(outputs).filter((path) => path.endsWith(".js"))
  const lazy = new Set(scripts.flatMap((path) => linksOf(outputs, path, ["dynamic-import"])))
  const ofPages = new Set([...stages, ...pointsOf([ROUTE_CHUNKS_INPUT, ...afterStart])])
  const alone = scripts.filter((path) => outputs[path]!.entryPoint && !lazy.has(path) && !ofPages.has(path))
  const beforeRoot = new Set(runOrder(outputs, [entry, modules]))
  const kinds = new Map(order.map((path) => [path, beforeRoot.has(path) ? "before" : "root"]))
  const mark = (loads: Iterable<string>, kind: string, of: (path: string) => boolean) => {
    for (const load of loads)
      if (outputs[load]!.entryPoint)
        for (const path of runOrder(outputs, [load]))
          if (kinds.has(path) && of(path)) kinds.set(path, `${kinds.get(path)} ${kind}${load}`)
  }
  mark(reachable(outputs, alone, new Set(stages)), "alone:", () => true)
  // A plugin may load these with import() before the root, when what the entry and the plugins import has already run.
  mark(reachable(outputs, [modules], new Set(stages)), "early:", (path) => !beforeRoot.has(path))

  const ofEntry = new Set(runOrder(outputs, [entry]))
  const app = withApp(outputs, order, ownDirs)
  const runs: string[][] = []
  let last: string | undefined
  for (const [at, path] of order.entries()) {
    // An entry point keeps its file: an import() or the document names it.
    const kind = outputs[path]!.entryPoint ? undefined : `${ofEntry.has(path)} ${app[at]} ${kinds.get(path)}`
    if (kind !== undefined) {
      if (kind === last) runs.at(-1)!.push(path)
      else runs.push([path])
    }
    last = kind
  }
  return runs.filter((run) => run.length > 1)
}

/** One file with the code of `run`, Bun's own output for each chunk, under the names the other chunks import. */
async function joinRun(
  run: readonly string[],
  chunks: ReadonlyMap<string, string>,
  { base, outdir, minify, maps }: { base: string; outdir: string; minify: Bun.BuildConfig["minify"]; maps: boolean },
): Promise<{ code: string; map?: string }> {
  const parser = new Bun.Transpiler({ loader: "js" })
  const owner = new Map<string, string>()
  const lines = run.map((path) => {
    const names = parser.scan(chunks.get(path)!).exports
    for (const name of names) {
      if (owner.has(name)) throw new Error(`${owner.get(name)} and ${path} both export ${name}`)
      owner.set(name, path)
    }
    return `${names.length ? `export {${names.join()}} from` : "import"} ${JSON.stringify(`${base}${path.slice(2)}`)};`
  })
  const inRun = new Set(run)
  const output = await Bun.build({
    entrypoints: [NAMESPACE],
    target: "browser",
    format: "esm",
    ...(minify === undefined ? {} : { minify }),
    sourcemap: maps ? "external" : "none",
    inputSourcemaps: maps,
    plugins: [
      {
        name: NAMESPACE,
        setup(build) {
          build.onResolve({ filter: /.*/ }, ({ path, importer }) => {
            if (!importer) return { path, namespace: NAMESPACE }
            const chunk = path.startsWith(base) ? `./${path.slice(base.length)}` : path
            return inRun.has(chunk) ? { path: chunk, namespace: NAMESPACE } : { path, external: true }
          })
          build.onLoad({ filter: /.*/, namespace: NAMESPACE }, async ({ path }) => {
            if (path === NAMESPACE) return { contents: lines.join("\n"), loader: "js" }
            const code = chunks.get(path)!
            if (!maps) return { contents: code, loader: "js" }
            const map = JSON.parse(await readFile(join(outdir, `${path}.map`), "utf8")) as SourceMapV3
            return { contents: withInlineMap(code, map), loader: "js" }
          })
        },
      },
    ],
  })
  const map = output.outputs.find(({ kind }) => kind === "sourcemap")
  return { code: await output.outputs[0]!.text(), ...(map ? { map: await map.text() } : {}) }
}

function joinedMetafile(metafile: Bun.BuildMetafile, runs: ReadonlyMap<string, readonly string[]>): JoinedStart {
  const joined = new Map([...runs].flatMap(([file, run]) => run.map((path) => [path, file] as const)))
  const importsFrom = (paths: readonly string[], file?: string) => {
    const seen = new Set<string>()
    return paths
      .flatMap((path) => metafile.outputs[path]!.imports)
      .map((entry) => ({ ...entry, path: joined.get(entry.path) ?? entry.path }))
      .filter(({ kind, path }) => path !== file && !seen.has(`${kind} ${path}`) && seen.add(`${kind} ${path}`))
  }
  const outputs: Outputs = {}
  for (const [path, output] of Object.entries(metafile.outputs))
    if (!joined.has(path)) outputs[path] = { ...output, imports: importsFrom([path]) }
  for (const [file, run] of runs)
    outputs[file] = {
      bytes: run.reduce((sum, path) => sum + metafile.outputs[path]!.bytes, 0),
      inputs: Object.assign({}, ...run.map((path) => metafile.outputs[path]!.inputs)),
      imports: importsFrom(run, file),
      exports: [],
    }
  return { metafile: { ...metafile, outputs }, joined }
}

/**
 * Joins the chunks a page's start always loads into a few files. Bun gives a shared module a chunk for each set of pages that reach
 * it, though the start has loaded them all before any page. Only Bun's finished files are read and written, so what the app's code
 * and plugins do is settled; without a join they stay as they are, and the debug log says why.
 */
export async function joinStart(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  { outdir, minify, maps, ...graph }: StartGraph & { outdir: string; minify: Bun.BuildConfig["minify"]; maps: boolean },
): Promise<JoinedStart> {
  const log = buildLogger("hamur")
  const plain: JoinedStart = { metafile, joined: new Map() }
  try {
    let runs = startRuns(metafile.outputs, graph)
    if (!runs.length) {
      log.debug("start chunks not joined: no two of them always load together")
      return plain
    }
    const { order } = startOrder(metafile.outputs, graph.root)
    const chunks = new Map(
      await Promise.all(
        order.map(async (path) => [path, withoutTrailer(await readFile(join(outdir, path), "utf8"))] as const),
      ),
    )
    // What a chunk waits for at its top level may import a chunk that runs after it, and would then wait for the whole file.
    const waiting = order.findIndex(
      (path) =>
        metafile.outputs[path]!.entryPoint !== CLIENT_ENTRY_INPUT &&
        new SourceTextModule(chunks.get(path)!).hasTopLevelAwait(),
    )
    if (waiting !== -1) {
      runs = runs.filter((run) => order.indexOf(run.at(-1)!) < waiting)
      const inputs = Object.keys(metafile.outputs[order[waiting]!]!.inputs).join(", ")
      log.debug(`start chunks not joined from ${order[waiting]} on: it has a top-level await (${inputs})`)
    }
    const base = publicPath(hamur)
    const files = await Promise.all(runs.map((run) => joinRun(run, chunks, { base, outdir, minify, maps })))
    const named = new Map(runs.map((run, at) => [`./start-${at}.js`, run]))
    const result = joinedMetafile(metafile, named)
    await Promise.all(
      files.flatMap(({ code, map }, at) => [
        writeFile(join(outdir, `start-${at}.js`), code),
        ...(map === undefined ? [] : [writeFile(join(outdir, `start-${at}.js.map`), map)]),
      ]),
    )
    await Promise.all(
      [...result.joined.keys()].flatMap((path) => [
        rm(join(outdir, path), { force: true }),
        rm(join(outdir, `${path}.map`), { force: true }),
      ]),
    )
    return result
  } catch (error) {
    log.debug(`start chunks not joined: ${error instanceof Error ? error.message : String(error)}`)
    return plain
  }
}

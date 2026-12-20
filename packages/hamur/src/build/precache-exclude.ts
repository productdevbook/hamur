import { existsSync } from "node:fs"
import { readdir, readFile } from "node:fs/promises"
import { isAbsolute, join, relative, sep } from "node:path"
import { slashPath } from "../shared/slash-path.ts"
import type { HamurContext } from "./context.ts"
import { COMPONENT_CHUNKS_INPUT } from "./manifest.ts"
import { metafilePath, namespaceFile, realPath } from "./paths.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"

/** What `serviceWorker.exclude` takes from the client build. */
export interface PrecacheExclusion {
  /** The files below `app.buildAssetsDir` that the service worker's `immutable` leaves out, relative to it. */
  files: string[]
  /** The positions of the globs that match a source file of the client build. */
  matched: number[]
}

/** The files below `dir`, relative to it with `/`, sorted; none when it does not exist. */
export async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => slashPath(relative(dir, join(entry.parentPath, entry.name))))
    .toSorted()
}

/** The positions of the `serviceWorker.exclude` globs that match a path relative to the root. */
export function excludeMatcher(hamur: HamurContext): (path: string) => number[] {
  const globs = hamur.options.serviceWorker.exclude.map((pattern) => new Bun.Glob(pattern))
  return (path) => globs.flatMap((glob, index) => (glob.match(path) ? [index] : []))
}

/** The real path of the source file a metafile input is read from; `undefined` for a generated module. */
function sourceFile(rootDir: string, input: string): string | undefined {
  const path = input.split("?")[0]!
  const namespace = isAbsolute(path) ? undefined : /^[\w-]+:/.exec(path)?.[0]
  if (namespace === undefined) return realPath(metafilePath(path))
  const file = namespaceFile(rootDir, path.slice(namespace.length))
  return existsSync(file) ? realPath(file) : undefined
}

const CODE = /\.(?:js|css)$/
const nameOf = (output: string): string => output.replace(/^\.\//, "")

/**
 * The client files the app reaches only through modules `serviceWorker.exclude` matches; `undefined` without the key. The walk starts at
 * `entrypoints` and does not take an `import()` into a chunk that holds a matched module and no other module of the app. A static
 * import is always taken, since the chunk that has it cannot run without the other. Run once every file in `outdir` has its name.
 */
export async function precacheExclusion(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  entrypoints: readonly string[],
  outdir: string,
): Promise<PrecacheExclusion | undefined> {
  const { options } = hamur
  if (!options.serviceWorker.exclude.length) return undefined
  const { inputs, outputs } = metafile
  const root = realPath(options.rootDir)
  const roots = [options.rootDir, ...options.layers.map((layer) => layer.rootDir)].map((dir) => realPath(dir) + sep)
  const generated = realPath(options.buildDir) + sep
  const match = excludeMatcher(hamur)
  const matched = new Set<number>()
  const modules = new Map<string, "matched" | "app">()
  for (const input of Object.keys(inputs)) {
    const file = sourceFile(options.rootDir, input)
    if (file === undefined) continue
    const globs = match(slashPath(relative(root, file)))
    for (const index of globs) matched.add(index)
    if (globs.length) modules.set(input, "matched")
    else if (
      roots.some((dir) => file.startsWith(dir)) &&
      !file.startsWith(generated) &&
      !file.split(sep).includes("node_modules")
    )
      modules.set(input, "app")
  }

  const js = Object.keys(outputs).filter((path) => path.endsWith(".js"))
  const byEntry = new Map<string, string>()
  for (const path of js) {
    const { entryPoint } = outputs[path]!
    if (entryPoint !== undefined) byEntry.set(entryPoint, path)
  }
  const isExcluded = (path: string): boolean => {
    const { entryPoint, inputs: held } = outputs[path]!
    if (entryPoint?.startsWith(`${VIRTUAL_NAMESPACE}:`)) return false
    const kinds = [
      ...(entryPoint === undefined ? [] : [entryPoint]),
      ...Object.keys(held).filter((input) => held[input]!.bytesInOutput > 0),
    ].map((input) => modules.get(input))
    return kinds.includes("matched") && !kinds.includes("app")
  }
  /** The modules `input` loads with `import()`, each the entry point of its own output. */
  const loads = (input: string): string[] =>
    (inputs[input]?.imports ?? []).flatMap(({ entryPoint }) => entryPoint ?? [])
  const given = new Set(
    entrypoints.map((entry) =>
      entry.startsWith("#hamur/") ? `${VIRTUAL_NAMESPACE}:${entry}` : realPath(metafilePath(entry)),
    ),
  )
  const loaded = new Set(Object.keys(inputs).flatMap(loads))
  const starts = [
    ...[...byEntry.keys()].filter(
      (input) => given.has(input) || given.has(realPath(metafilePath(input))) || !loaded.has(input),
    ),
    // the output that loads the components of run-time documents is deleted before the chunks have their names
    ...loads(COMPONENT_CHUNKS_INPUT),
  ]
  const kept = new Set<string>()
  const queue: string[] = []
  const load = (input: string) => {
    const path = byEntry.get(input)
    if (path !== undefined && !isExcluded(path)) queue.push(path)
  }
  starts.forEach(load)
  for (const path of queue) {
    if (kept.has(path)) continue
    kept.add(path)
    for (const { path: to, kind } of outputs[path]!.imports)
      if (kind !== "dynamic-import" && to.endsWith(".js") && outputs[to]) queue.push(to)
    for (const input of Object.keys(outputs[path]!.inputs)) loads(input).forEach(load)
  }

  const namesOf = (path: string): string[] => {
    const { cssBundle } = outputs[path]!
    return [nameOf(path), ...(cssBundle === undefined ? [] : [nameOf(cssBundle)])]
  }
  const keptNames = new Set([...kept].flatMap(namesOf))
  const left = new Set(
    js
      .filter((path) => !kept.has(path))
      .flatMap(namesOf)
      .filter((name) => !keptNames.has(name)),
  )
  await followAssets(
    outdir,
    new Set(
      Object.keys(outputs)
        .filter((path) => CODE.test(path))
        .map(nameOf),
    ),
    left,
  )
  return { files: [...left].toSorted(), matched: [...matched].toSorted((a, b) => a - b) }
}

/** Adds to `left` each asset and worker that a file of `left` names and no other script or stylesheet does; `chunks` are the chunks and their CSS. */
async function followAssets(outdir: string, chunks: ReadonlySet<string>, left: Set<string>): Promise<void> {
  const files = (await listFiles(outdir)).filter((name) => !name.endsWith(".map"))
  const read = (name: string) => readFile(join(outdir, name), "utf8")
  let added = [...left]
  while (added.length) {
    const texts = await Promise.all(added.filter((name) => files.includes(name)).map(read))
    let named = files.filter(
      (name) => !chunks.has(name) && !left.has(name) && texts.some((text) => text.includes(name)),
    )
    for (const other of files) {
      if (!named.length) return
      if (!CODE.test(other) || left.has(other)) continue
      const text = await read(other)
      named = named.filter((name) => name === other || !text.includes(name))
    }
    for (const name of named) left.add(name)
    added = named.filter((name) => CODE.test(name))
  }
}

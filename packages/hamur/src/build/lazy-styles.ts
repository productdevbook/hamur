import { readFile, rm, writeFile } from "node:fs/promises"
import { join, relative, resolve } from "node:path"
import type { LazyChunk } from "../runtime/lazy-styles.ts"
import type { Manifest } from "./context.ts"
import { fileHash } from "./assets.ts"
import { APP_MODULES_INPUT, CLIENT_ENTRY_INPUT, cssRecords } from "./manifest.ts"
import { metafilePath, realPath, realPathOf } from "./paths.ts"
import { cutSheet } from "./css-pieces.ts"

type Inputs = Bun.BuildMetafile["inputs"]
type Outputs = Bun.BuildMetafile["outputs"]

/** An `import()` a page can reach: its id, and the entry point of the chunk it loads. */
interface LazyImport {
  id: string
  target: string
}

/** How the client build's CSS is divided, by the entry point of each chunk as the metafile names it. */
export interface LazyStyles {
  /** The names of the CSS files of each chunk an app's `import()` loads, in cascade order. */
  parts: Map<string, string[]>
  /** The stylesheets each of those CSS files is made of. */
  files: Map<string, readonly string[]>
  /** The `import()`s each chunk reaches through static imports whose chunk, or one it loads, has CSS. */
  imports: Map<string, LazyImport[]>
  /** The stylesheets of each chunk's own CSS file. */
  own: Map<string, ReadonlySet<string>>
  /** By chunk: the names of the CSS files of everything its `import()`s reach that its own CSS file does not hold, in the order Bun's one file of both has them. */
  later: Map<string, string[]>
  /** By real path of the importing module: the specifiers of those `import()`s and the id of each. */
  marks: Map<string, Map<string, string>>
}

const isVirtual = (input: string) => input.startsWith("hamur-virtual:")

/** Of `lists`, the parts to write: stylesheets that stand together, in one order, in every list of `lists`, `held` and `later` that has one of them. */
export function stylePartsOf(
  lists: readonly (readonly string[])[],
  held: Iterable<ReadonlySet<string>>,
  later: Iterable<readonly string[]> = [],
): string[][][] {
  const holders = new Map<string, number[]>()
  for (const list of lists) for (const file of list) holders.set(file, [])
  let holder = 0
  const note = (files: Iterable<string>) => {
    for (const file of files) holders.get(file)?.push(holder)
    holder++
  }
  lists.forEach(note)
  for (const files of held) note(files)
  const keys = new Map([...holders].map(([file, ids]) => [file, ids.join(",")]))
  const next = new Map<string, string | undefined>()
  for (const list of [...lists, ...later])
    list.forEach((file, at) => {
      const follower = list[at + 1]
      next.set(file, next.has(file) && next.get(file) !== follower ? undefined : follower)
    })
  return lists.map((list) => {
    const parts: string[][] = []
    list.forEach((file, at) => {
      const before = list[at - 1]
      if (before !== undefined && next.get(before) === file && keys.get(before) === keys.get(file))
        parts.at(-1)!.push(file)
      else parts.push([file])
    })
    return parts
  })
}

/**
 * `Manifest.lazyStyles`: for each CSS key what its chunk loads with `import()`, and the CSS files each of those chunks links. `held` lists only
 * the stylesheets a document can link beside such a file.
 */
export function lazyStylesOf(
  manifest: Manifest,
  styles: LazyStyles,
  { outputs }: Bun.BuildMetafile,
  publicPath: string,
): Manifest["lazyStyles"] {
  const urlOf = (path: string) => `${publicPath}${path.replace(/^\.\//, "")}`
  const pointOf = new Map(
    Object.entries(outputs).flatMap(([path, { entryPoint }]) =>
      path.endsWith(".js") && entryPoint !== undefined ? [[urlOf(path), entryPoint] as const] : [],
    ),
  )
  const chunks: LazyChunk[] = []
  const at = new Map<string, number>()
  const marks: Record<string, number> = {}
  const list = (point: string): string[] =>
    (styles.imports.get(point) ?? []).map(({ id, target }) => {
      marks[id] = add(target)
      return id
    })
  const add = (target: string): number => {
    const known = at.get(target)
    if (known !== undefined) return known
    const chunk: LazyChunk = { css: (styles.parts.get(target) ?? []).map(urlOf) }
    at.set(target, chunks.length)
    chunks.push(chunk)
    const loads = list(target)
    if (loads.length) chunk.loads = loads
    return at.get(target)!
  }
  const keys: Record<string, string[]> = {}
  for (const [key, { js }] of Object.entries(cssRecords(manifest))) {
    const point = js[0] === undefined ? undefined : pointOf.get(js[0])
    const loads = point === undefined ? [] : list(point)
    if (loads.length) keys[key] = loads
  }
  if (!Object.keys(keys).length) return undefined
  const order = Object.fromEntries(
    Object.entries(cssRecords(manifest)).flatMap(([key, { js }]) => {
      const names = styles.later.get(pointOf.get(js[0] ?? "") ?? "")
      return names?.length ? [[key, names.map(urlOf)] as const] : []
    }),
  )
  const held = new Map<string, Set<string>>()
  for (const { entryPoint, cssBundle } of Object.values(outputs)) {
    const own = entryPoint === undefined || cssBundle === undefined ? undefined : styles.own.get(entryPoint)
    if (!own) continue
    for (const [name, files] of styles.files)
      if (files.every((file) => own.has(file))) {
        const by = held.get(urlOf(name)) ?? new Set<string>()
        held.set(urlOf(name), by.add(urlOf(cssBundle!)))
      }
  }
  return { keys, marks, chunks, order, held: [...held].map(([css, by]) => ({ css, by: [...by].sort() })) }
}

interface ReachedModules {
  files: Set<string>
  imports: Array<{ importer: string; specifier: string; target: string }>
}

/** What `start` reaches through static imports; an `import()` a generated module writes counts as one, as it loads what the framework renders. */
function reachStatic(inputs: Inputs, start: string): ReachedModules {
  const files = new Set([start])
  const imports: ReachedModules["imports"] = []
  for (const importer of files)
    for (const { path, kind, original, entryPoint } of inputs[importer]?.imports ?? []) {
      if (kind !== "dynamic-import") {
        if (inputs[path]) files.add(path)
      } else if (entryPoint !== undefined) {
        if (isVirtual(importer)) files.add(entryPoint)
        else imports.push({ importer, specifier: original ?? path, target: entryPoint })
      }
    }
  return { files, imports }
}

export interface LazyStylesOptions {
  rootDir: string
  /** `build.hashSalt`. */
  salt: string
  /** Real paths of the entry points whose CSS file keeps what they load with `import()`: islands, server-only and document components. */
  whole: ReadonlySet<string>
  /** The `entrypoints` of the client build. */
  entrypoints: readonly string[]
}

/**
 * Takes the CSS of what a page, a layout, the root or the app modules load with `import()` out of their CSS files, and writes that of
 * each such chunk to files of its own. The CSS file of a chunk of `whole` keeps everything it reaches, and so does each one that cannot be cut.
 * Runs before the CSS files get their names.
 */
export async function splitLazyStyles(
  { inputs, outputs }: Bun.BuildMetafile,
  outdir: string,
  { rootDir, salt, whole, entrypoints }: LazyStylesOptions,
): Promise<LazyStyles | undefined> {
  const root = realPath(rootDir)
  const chunks = new Map(
    Object.entries(outputs).flatMap(([path, output]) =>
      path.endsWith(".js") && output.entryPoint !== undefined && output.entryPoint !== CLIENT_ENTRY_INPUT
        ? [[output.entryPoint, output] as const]
        : [],
    ),
  )
  const real = (point: string) => (isVirtual(point) ? point : realPath(metafilePath(point)))
  const loaded = new Set([
    ...entrypoints.filter((entry) => !entry.startsWith("#")).map((entry) => realPath(resolve(rootDir, entry))),
    ...Object.entries(inputs).flatMap(([input, { imports }]) =>
      isVirtual(input) ? imports.flatMap(({ entryPoint }) => (entryPoint === undefined ? [] : real(entryPoint))) : [],
    ),
  ])
  const isWhole = (point: string) => (isVirtual(point) ? point !== APP_MODULES_INPUT : whole.has(real(point)))
  const reached = new Map([...chunks.keys()].map((point) => [point, reachStatic(inputs, point)]))
  const sheetOf = (point: string) => {
    const bundle = chunks.get(point)?.cssBundle
    return bundle === undefined ? undefined : outputs[bundle]
  }

  const targets = new Set([...reached.values()].flatMap(({ imports }) => imports.map(({ target }) => target)))
  const styled = new Set([...targets].filter((target) => sheetOf(target)))
  if (!styled.size) return undefined

  const texts = new Map<string, Map<string, string> | undefined>()
  const cut = async (bundle: string) => {
    if (!texts.has(bundle)) texts.set(bundle, cutSheet(await readFile(join(outdir, bundle)), outputs[bundle]!.inputs))
    return texts.get(bundle)
  }
  const everything = (start: string) => {
    const files = new Set<string>()
    const points = new Set([start])
    for (const point of points) {
      const { files: own, imports } = reached.get(point) ?? reachStatic(inputs, point)
      for (const file of own) files.add(file)
      for (const { target } of imports) points.add(target)
    }
    return { files, points }
  }
  // A stylesheet no import explains, as one that `composes` names, stays where Bun put it.
  const staticSheets = (point: string): string[] => {
    const listed = Object.keys(sheetOf(point)?.inputs ?? {})
    const { files, imports } = reached.get(point)!
    if (!imports.length) return listed
    const all = everything(point).files
    return listed.filter((file) => files.has(file) || !all.has(file))
  }

  const pieces = new Map<string, string>()
  const inputOf = new Map<string, Outputs[string]["inputs"][string]>()
  const uncut = new Set<string>()
  const lists = new Map<string, string[]>()
  for (const target of styled) {
    const text = await cut(chunks.get(target)!.cssBundle!)
    const list = staticSheets(target)
    if (!text || list.some((file) => (pieces.get(file) ?? text.get(file)) !== text.get(file))) {
      uncut.add(target)
      continue
    }
    for (const file of list) {
      pieces.set(file, text.get(file)!)
      inputOf.set(file, sheetOf(target)!.inputs[file]!)
    }
    lists.set(
      target,
      list.filter((file) => pieces.get(file) !== ""),
    )
  }

  const own = new Map<string, ReadonlySet<string>>()
  const tails = new Map<string, string[]>()
  const written: Array<[path: string, text: string]> = []
  const replaced = new Set<string>()
  const byText = new Map<string, string>()
  for (const [point, output] of chunks) {
    const bundle = output.cssBundle
    if (bundle === undefined) continue
    const listed = Object.keys(outputs[bundle]!.inputs)
    if (targets.has(point) && !loaded.has(real(point)) && !isWhole(point)) continue
    const text = isWhole(point) || !reached.get(point)!.imports.length ? undefined : await cut(bundle)
    if (!text) {
      own.set(point, new Set(listed))
      continue
    }
    const kept = new Set(staticSheets(point))
    for (const target of everything(point).points)
      if (uncut.has(target)) for (const file of Object.keys(sheetOf(target)!.inputs)) kept.add(file)
    // A stylesheet of an import() that one of the page's own follows stays in front of that one.
    const end = listed.findLastIndex((file) => kept.has(file)) + 1
    const list = listed.slice(0, end)
    own.set(point, new Set(list))
    if (end === listed.length) continue
    tails.set(
      point,
      listed.slice(end).filter((file) => pieces.get(file) !== ""),
    )
    replaced.add(bundle)
    const css = list.map((file) => text.get(file)!).join("\n")
    if (!css.trim()) {
      delete output.cssBundle
      continue
    }
    let path = byText.get(css)
    if (path === undefined) {
      byText.set(css, (path = `./lazy-cut-${byText.size}.css`))
      written.push([path, css])
      outputs[path] = {
        bytes: Buffer.byteLength(css),
        inputs: Object.fromEntries(list.map((file) => [file, outputs[bundle]!.inputs[file]!])),
        imports: [],
        exports: [],
      }
    }
    output.cssBundle = path
  }

  const parts = new Map<string, string[]>()
  const files = new Map<string, readonly string[]>()
  const addPart = (
    css: string,
    list: readonly string[],
    sheet: (file: string) => Outputs[string]["inputs"][string],
  ) => {
    const name = `${fileHash(css, salt)}.css`
    if (!files.has(name)) {
      files.set(name, list)
      written.push([`./${name}`, css])
      outputs[`./${name}`] = {
        bytes: Buffer.byteLength(css),
        inputs: Object.fromEntries(list.map((file) => [file, sheet(file)])),
        imports: [],
        exports: [],
      }
    }
    return name
  }
  const partOf = new Map<string, string>()
  const planned = stylePartsOf([...lists.values()], own.values(), tails.values())
  for (const [at, target] of [...lists.keys()].entries())
    parts.set(
      target,
      planned[at]!.map((list) => {
        // The last line break keeps its name from being that of a page's own file with the same rules: one link cannot stand at both places.
        const name = addPart(`${list.map((file) => pieces.get(file)!).join("\n")}\n`, list, (file) =>
          inputOf.get(file)!,
        )
        for (const file of list) partOf.set(file, name)
        return name
      }),
    )
  const later = new Map(
    [...tails].map(([point, list]) => [point, [...new Set(list.flatMap((file) => partOf.get(file) ?? []))]]),
  )
  for (const target of uncut) {
    const bundle = chunks.get(target)!.cssBundle!
    const { inputs: sheet } = outputs[bundle]!
    const text = await readFile(join(outdir, bundle), "utf8")
    parts.set(target, [addPart(text, Object.keys(sheet), (file) => sheet[file]!)])
  }
  for (const target of targets) {
    const output = chunks.get(target)
    if (!output?.cssBundle || own.has(target)) continue
    replaced.add(output.cssBundle)
    delete output.cssBundle
  }

  const named = new Set([...chunks.values()].flatMap(({ cssBundle }) => cssBundle ?? []))
  await Promise.all(
    [...replaced]
      .filter((path) => !named.has(path) && !written.some(([other]) => other === path))
      .flatMap((path) => {
        delete outputs[path]
        return [rm(join(outdir, path), { force: true }), rm(join(outdir, `${path}.map`), { force: true })]
      }),
  )
  await Promise.all(written.map(([path, css]) => writeFile(join(outdir, path), css)))

  const useful = new Set([...parts].flatMap(([target, names]) => (names.length ? target : [])))
  for (let more = true; more;) {
    more = false
    for (const target of targets)
      if (!useful.has(target) && reached.get(target)?.imports.some((found) => useful.has(found.target))) {
        useful.add(target)
        more = true
      }
  }
  const marks = new Map<string, Map<string, string>>()
  const imports = new Map<string, LazyImport[]>()
  for (const [point, found] of reached) {
    if (isWhole(point)) continue
    const list = new Map<string, LazyImport>()
    for (const { importer, specifier, target } of found.imports) {
      if (!useful.has(target)) continue
      const file = realPathOf(metafilePath(importer))
      const id = fileHash(`${relative(root, file).split("\\").join("/")}\0${specifier}`, "")
      list.set(id, { id, target })
      const held = marks.get(file)
      if (held) held.set(specifier, id)
      else marks.set(file, new Map([[specifier, id]]))
    }
    if (list.size) imports.set(point, [...list.values()])
  }
  return { parts, files, imports, own, later, marks }
}

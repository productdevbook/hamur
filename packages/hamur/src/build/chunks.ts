import { createHash } from "node:crypto"
import { readFile, rm, writeFile } from "node:fs/promises"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { composeMappings, shiftMappings, type ColumnShift } from "../shared/sourcemap.ts"
import type { HamurContext } from "./context.ts"
import { asyncDataDir } from "./async-data-handlers.ts"
import { CLIENT_ENTRY_INPUT } from "./manifest.ts"
import { fileHash } from "./assets.ts"
import { realPath } from "./paths.ts"
import { publicPath } from "./shared.ts"
import { islandChunkEntries } from "./islands.ts"
import { appGlobal, chunkPrefix, DEFAULT_APP_ID, globalReference } from "../shared/app-id.ts"

export const entrySpecifier = (appId: string): string => `${chunkPrefix(appId)}entry`
export const CHUNK_GRAPH_PLACEHOLDER = "__HAMUR_CHUNK_GRAPH__"
export const DYNAMIC_IMPORTS_PLACEHOLDER = "__HAMUR_DYNAMIC_IMPORTS__"
export const MODULE_PRELOAD_ERROR = "build:client:config set modulePreload; Hamur preloads client chunks itself."

export interface Edit {
  start: number
  end: number
  text: string
}

export interface ImportTarget {
  specifier: string
}

export interface StableChunks {
  metafile: Bun.BuildMetafile
  importMap: Record<string, string>
}

export const WORKER_PLACEHOLDER = /(["'`])__HAMUR_WORKER_([0-9a-f]{8})__\1/g

const sha = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 8)

const IMPORT_LITERAL = /(\bfrom\s*|\bimport\s*|\bimport\s*\(\s*)(["'`])([^"'`\\\n]*)\2(\s*\))?/g

/** The edits that turn each import of another client JS file's URL into its chunk specifier; a dynamic one goes through the app's `__<appId>_import`. */
export function importEdits(code: string, targets: Map<string, ImportTarget>, appId = DEFAULT_APP_ID): Edit[] {
  const importer = globalReference(appGlobal("_import", appId))
  const edits: Edit[] = []
  for (const found of code.matchAll(IMPORT_LITERAL)) {
    const [whole, keyword, quote, url, close] = found as unknown as [string, string, string, string, string | undefined]
    const target = targets.get(url)
    if (!target) continue
    const literal = JSON.stringify(target.specifier)
    const dynamic = keyword.includes("(")
    if (dynamic && close !== undefined) {
      edits.push({
        start: found.index,
        end: found.index + whole.length,
        text: `${importer}(import(${literal}),${literal})`,
      })
    } else {
      const start = found.index + keyword.length
      edits.push({ start, end: start + quote.length * 2 + url.length, text: literal })
    }
  }
  return edits
}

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
    return relative(root, realPath(resolve(process.cwd(), input)))
      .split("\\")
      .join("/")
  })
  return sha(kind + paths.sort().join("\n"))
}

/** Each specifier and the specifiers of its static closure, dependencies first, without the entry and itself. */
export function chunkGraph(
  outputs: Bun.BuildMetafile["outputs"],
  specifiers: Map<string, string>,
  entry: string,
): Record<string, string[]> {
  const graph: Record<string, string[]> = {}
  for (const path of [...specifiers.keys()].sort((a, b) => (specifiers.get(a)! < specifiers.get(b)! ? -1 : 1))) {
    const seen = new Set<string>([path, entry])
    const order: string[] = []
    const visit = (from: string) => {
      for (const dependency of outputs[from]?.imports ?? []) {
        if (dependency.kind !== "import-statement" || seen.has(dependency.path) || !specifiers.has(dependency.path))
          continue
        seen.add(dependency.path)
        visit(dependency.path)
        order.push(specifiers.get(dependency.path)!)
      }
    }
    visit(path)
    if (order.length) graph[specifiers.get(path)!] = order
  }
  return graph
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
    realPath(resolve(process.cwd(), outputs[path]!.entryPoint!)) === appRoot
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
    if (!TRAILER_LINES.some((line) => code.startsWith(line, start + 1))) break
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

interface SourceMapFile {
  file?: string
  sources: string[]
  sourcesContent?: Array<string | null>
  names?: string[]
  mappings: string
  debugId?: string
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
  const hinted = new Set<string>()
  const visit = (path: string) => {
    if (hinted.has(path)) return
    hinted.add(path)
    for (const dependency of outputs[path]?.imports ?? [])
      if (dependency.kind === "import-statement" && js.includes(dependency.path)) visit(dependency.path)
  }
  for (const path of js) {
    const point = outputs[path]!.entryPoint
    if (
      path === entry ||
      (point !== undefined &&
        !point.startsWith("hamur-virtual:") &&
        wanted.has(realPath(resolve(process.cwd(), point))))
    )
      visit(path)
  }
  return hinted
}

// Bun picks minified names from character counts over the whole build, so one page edit renamed exports of unchanged shared chunks.
async function minifyFile(
  file: string,
  code: string,
  minify: Minify,
  maps: boolean,
): Promise<{ code: string; map?: SourceMapFile }> {
  await writeFile(file, code)
  const result = await Bun.build({
    entrypoints: [file],
    minify,
    external: ["*"],
    format: "esm",
    target: "browser",
    sourcemap: maps ? "external" : "none",
    throw: false,
  })
  const output = result.outputs.find((artifact) => artifact.kind === "entry-point")
  if (!result.success || !output)
    throw new Error(`The client chunk ${file} did not minify:\n${result.logs.map(String).join("\n")}`)
  const map = result.outputs.find((artifact) => artifact.kind === "sourcemap")
  return { code: await output.text(), ...(map ? { map: JSON.parse(await map.text()) as SourceMapFile } : {}) }
}

interface ChunkFile {
  path: string
  renamed: string
  text: string
  map?: SourceMapFile
}

/**
 * Rewrites the client build in `outdir` so that each JS file imports the others through chunk specifiers
 * and is named after its own rewritten text; returns the updated metafile and the import map.
 */
export async function stableChunks(
  hamur: HamurContext,
  output: Bun.BuildOutput,
  { outdir, sourcemap, minify, workers = new Map(), compileHintFiles }: ChunkOptions,
): Promise<StableChunks> {
  const { rootDir } = hamur.options
  const base = publicPath(hamur)
  const salt = hamur.options.build.hashSalt
  const outputs = output.metafile!.outputs
  const name = (path: string) => path.replace(/^\.\//, "")
  const js = Object.keys(outputs).filter((path) => path.endsWith(".js"))

  const specifiers = new Map<string, string>()
  const owners = new Map<string, string>()
  const islands = new Map(islandChunkEntries(hamur).map((island) => [realPath(island.file), island.key]))
  let entry: string | undefined
  for (const path of js) {
    const point = outputs[path]!.entryPoint
    if (point === CLIENT_ENTRY_INPUT) {
      entry = path
      specifiers.set(path, entrySpecifier(hamur.options.appId))
      continue
    }
    const island =
      point === undefined || point.startsWith("hamur-virtual:")
        ? undefined
        : islands.get(realPath(resolve(process.cwd(), point)))
    const inputs = Object.keys(outputs[path]!.inputs)
    // A module both imported by the entry and loaded with import() gets a chunk of its own that only re-exports it, with no inputs.
    const key =
      island ??
      (inputs.length || point === undefined ? chunkKey(inputs, rootDir) : chunkKey([point], rootDir, "re-export\n"))
    const other = owners.get(key)
    if (other) throw new Error(`Two client chunks share the key ${key}: ${name(other)}, ${name(path)}`)
    owners.set(key, path)
    specifiers.set(path, `${chunkPrefix(hamur.options.appId)}${key}`)
  }
  if (!entry) throw new Error("The client build produced no output for #hamur/client-entry.")

  const codes = new Map<string, string>()
  for (const path of js) codes.set(path, await readFile(join(outdir, name(path)), "utf8"))
  const byURL = new Map(js.map((path) => [`${base}${name(path)}`, path]))
  // Bun makes every import() target an entry point of its own output, so the import()s are read from each chunk's text, as the rewrite reads them.
  // An extracted async-data handler is fetched only when it runs, so it is never prefetched.
  const handlers = `${realPath(asyncDataDir(hamur))}${sep}`
  const handler = (path: string) =>
    outputs[path]?.entryPoint !== undefined &&
    realPath(resolve(process.cwd(), outputs[path]!.entryPoint!)).startsWith(handlers)
  const written = new Map(
    js.map((path) => [
      path,
      dynamicImportURLs(codes.get(path)!)
        .flatMap((url) => byURL.get(url) ?? [])
        .filter((target) => !handler(target)),
    ]),
  )
  const graph = chunkGraph(outputs, specifiers, entry)
  const dynamic = dynamicImports(
    outputs,
    written,
    specifiers,
    entry,
    hamur.appRoot ? realPath(resolve(process.cwd(), hamur.appRoot)) : undefined,
  )
  const targets = new Map<string, ImportTarget>()
  for (const [path, specifier] of specifiers) targets.set(`${base}${name(path)}`, { specifier })

  const graphLiteral = new RegExp(`(["'\`])${CHUNK_GRAPH_PLACEHOLDER}\\1`, "g")
  const dynamicLiteral = new RegExp(`(["'\`])${DYNAMIC_IMPORTS_PLACEHOLDER}\\1`, "g")
  const perFile = minifiesIdentifiers(minify)
  const hinted = compileHintFiles ? compileHintChunks(outputs, js, entry, compileHintFiles) : new Set<string>()
  let placeholders = 0
  let dynamicPlaceholders = 0
  const files: ChunkFile[] = []
  const bodies = new Map<string, string>()
  for (const path of js) {
    const file = join(outdir, name(path))
    const code = codes.get(path)!
    const edits = importEdits(code, targets, hamur.options.appId)
    for (const found of code.matchAll(graphLiteral)) {
      placeholders++
      edits.push({ start: found.index, end: found.index + found[0].length, text: JSON.stringify(graph) })
    }
    for (const found of code.matchAll(dynamicLiteral)) {
      dynamicPlaceholders++
      edits.push({ start: found.index, end: found.index + found[0].length, text: JSON.stringify(dynamic) })
    }
    for (const found of code.matchAll(WORKER_PLACEHOLDER)) {
      const url = workers.get(found[2]!)
      if (url === undefined)
        throw new Error(
          `The client chunk ${name(path)} holds the placeholder of a worker that was not built (${found[2]}).`,
        )
      edits.push({ start: found.index, end: found.index + found[0].length, text: JSON.stringify(url) })
    }
    let body = withoutTrailer(applyEdits(code, edits))
    let map = await readFile(`${file}.map`, "utf8").then(
      (text) => JSON.parse(text) as SourceMapFile,
      () => undefined,
    )
    if (map) map.mappings = shiftMappings(map.mappings, editShifts(code, edits))
    if (perFile) {
      const minified = await minifyFile(file, body, minify, map !== undefined)
      body = withoutTrailer(minified.code)
      if (map && minified.map)
        map = {
          ...map,
          names: minified.map.names ?? [],
          mappings: composeMappings(minified.map.mappings, map.mappings),
        }
    }
    if (hinted.has(path)) {
      body = `${COMPILE_HINT}\n${body}`
      if (map) map.mappings = `;${map.mappings}`
    }
    const hashed = `${fileHash(body, salt)}.js`
    // Two files of one text are two modules, each with its own state; one URL would make them one.
    const renamed = bodies.get(hashed) === body ? `${fileHash(`${body}\0${specifiers.get(path)}`, salt)}.js` : hashed
    bodies.set(hashed, body)
    let text = body
    if (map) {
      const debugId = createHash("sha256").update(body).digest("hex").slice(0, 32).toUpperCase()
      map = { ...map, debugId, ...(map.file !== undefined ? { file: renamed } : {}) }
      text = `${body.replace(/\n*$/, "\n")}\n//# debugId=${debugId}\n${sourcemap === "linked" ? `//# sourceMappingURL=${base}${renamed}.map\n` : ""}`
    }
    files.push({ path, renamed, text, ...(map ? { map } : {}) })
  }
  if (placeholders !== 1 || dynamicPlaceholders !== 1)
    throw new Error("The client build lost the chunk graph placeholder.")

  const seen = new Map<string, string>()
  for (const file of files) {
    const other = seen.get(file.renamed)
    if (other) throw new Error(`Two client chunks share the name ${file.renamed}: ${name(other)}, ${name(file.path)}`)
    seen.set(file.renamed, file.path)
  }

  await Promise.all(
    files.flatMap((file) => [
      rm(join(outdir, name(file.path)), { force: true }),
      rm(join(outdir, `${name(file.path)}.map`), { force: true }),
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

  const importMap: Record<string, string> = {
    [entrySpecifier(hamur.options.appId)]: `${base}${name(renames.get(entry)!)}`,
  }
  for (const [path, specifier] of [...specifiers].sort(([, a], [, b]) => (a < b ? -1 : 1))) {
    if (path !== entry) importMap[specifier] = `${base}${name(renames.get(path)!)}`
  }
  return { metafile: { ...output.metafile!, outputs: updated }, importMap }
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

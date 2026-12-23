import { createHash } from "node:crypto"
import { readFile, stat } from "node:fs/promises"
import { isAbsolute, join, relative } from "node:path"
import type { SriAlgorithm } from "../config/types.ts"
import type { Layout, RouteRecord } from "../scan/types.ts"
import type { Manifest } from "./context.ts"
import { metafilePath, realPath } from "./paths.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"

// Bun reports metafile input paths relative to the process cwd, not to the `root` option.
export const CLIENT_ENTRY_INPUT = "hamur-virtual:#hamur/client-entry"
export const APP_MODULES_INPUT = "hamur-virtual:#hamur/app-modules"
export const ROUTE_CHUNKS_INPUT = "hamur-virtual:#hamur/route-chunks"
export const COMPONENT_CHUNKS_INPUT = "hamur-virtual:#hamur/component-chunks"
export const ISLANDS_INPUT = "hamur-virtual:#hamur/islands"
const MARKDOWN_COMPONENTS_INPUT = "hamur-virtual:#hamur/markdown-components"
const ERROR_PAGE_INPUT = "hamur-virtual:#hamur/error-page"

/** The error of a client build with no output for the virtual module `input`, and each entry point Bun reported. */
export function noVirtualOutput(metafile: Bun.BuildMetafile, input: string): string {
  const id = input.slice(VIRTUAL_NAMESPACE.length + 1)
  const reported = Object.values(metafile.outputs).flatMap(({ entryPoint }) => entryPoint ?? [])
  return `The client build produced no output for ${id}: no output has the entry point ${input}; Bun reported the entry points ${reported.length ? reported.join(", ") : "(none)"}.`
}

export interface ManifestOptions {
  metafile: Bun.BuildMetafile
  routes: RouteRecord[]
  layouts?: Layout[]
  root?: string
  /** `app/pages/_not-found.<ext>`. */
  notFound?: string
  publicPath: string
  /** A build for the CSS only; there is no client entry and no script is listed. */
  stylesOnly?: boolean
  /** The manifest of the style entries (`stylesOnly`) of a build without a client entry: the app modules, the routes and the layouts are read from it. */
  styles?: Manifest
  /** The file the client build imports for a route's page, when it is not `route.file`. */
  pageFile?: (route: RouteRecord) => string
  /** The island files, entries of the build beside `#hamur/islands`. */
  islands?: Array<{ key: string; file: string }>
  /** The libraries whose islands read the islands' app (`islandAppLibraries`). */
  islandAppLibraries?: string[]
  /** The modules of server-only components and server islands whose stylesheets the endpoints answer, and of the components a document links them for, entries of the build with no code. */
  serverStyles?: Array<{ kind: "component" | "island" | "document"; name: string; file: string }>
  /** The component files documents name, whose chunks exist when the build read their list. */
  documentComponents?: Array<{ name: string; file: string }>
  /** The registration script, a file entry of the build beside the client entry. */
  registration?: string
  /** The app plugin files that run in the browser before the app mounts. */
  plugins?: string[]
  /** Every chunk specifier and the URL of its file; `chunks` lists files in specifier order, so a renamed file keeps its position. */
  chunkURLs?: Record<string, string>
  /** The keys of the chunks with an `import()` that the chunk graph answers. */
  asking?: ReadonlySet<string>
  /** The library of a metafile input that is an island reference (`.hamur/islands/<library>/…`); `undefined` for any other input. */
  reference?: (input: string) => string | undefined
  /** Called with each key of `foreignIslands` and the libraries of the island references its chunks reach. */
  onForeign?: (key: string, libraries: string[]) => void
}

/** Every record, with the pages and intercepting routes of each slot. */
function flatten(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [
    route,
    ...flatten(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...flatten(slot.routes), ...flatten(slot.intercepts)]),
  ])
}

export function createManifest({
  metafile,
  routes,
  layouts = [],
  root,
  notFound,
  publicPath,
  stylesOnly = false,
  styles,
  pageFile = (route) => route.file,
  islands = [],
  islandAppLibraries = [],
  serverStyles = [],
  documentComponents = [],
  registration,
  plugins = [],
  chunkURLs = {},
  asking = new Set(),
  reference,
  onForeign,
}: ManifestOptions): Manifest {
  const outputs = metafile.outputs
  const url = (output: string) => `${publicPath}${output.replace(/^\.\//, "")}`
  const byEntry = new Map<string, string>()
  for (const [path, output] of Object.entries(outputs)) {
    if (!output.entryPoint || !path.endsWith(".js")) continue
    byEntry.set(
      output.entryPoint.startsWith("hamur-virtual:") ? output.entryPoint : realPath(metafilePath(output.entryPoint)),
      path,
    )
  }

  const entry = stylesOnly || styles ? "" : byEntry.get(CLIENT_ENTRY_INPUT)
  if (entry === undefined) throw new Error(noVirtualOutput(metafile, CLIENT_ENTRY_INPUT))

  const named = new Set<string>()
  const assets = (chunk: string) => {
    const own = stylesOnly || chunk === entry ? [] : [chunk]
    for (const path of own) named.add(path)
    const bundle = outputs[chunk]!.cssBundle
    return { js: own.map(url), css: bundle ? [url(bundle)] : [] }
  }

  const appChunk = byEntry.get(APP_MODULES_INPUT)
  if (!appChunk && !styles) throw new Error(noVirtualOutput(metafile, APP_MODULES_INPUT))
  const app = styles?.app ?? assets(appChunk!)
  for (const { path, kind } of entry ? outputs[entry]!.imports : [])
    if (kind === "import-statement" && path.endsWith(".js") && !named.has(path)) {
      named.add(path)
      app.js.push(url(path))
    }
  const manifest: Manifest = {
    publicPath,
    entry: entry && url(entry),
    css: app.css,
    app,
    routes: {},
    layouts: {},
    ...styles,
  }

  for (const route of flatten(routes)) {
    const chunk = byEntry.get(realPath(pageFile(route)))
    if (!chunk) throw new Error(`The client build produced no chunk for route "${route.name}" (${route.file}).`)
    manifest.routes[route.name] = assets(chunk)
    for (const [name, slot] of Object.entries(route.slots ?? {})) {
      if (!slot.default) continue
      const fallback = byEntry.get(realPath(slot.default))
      if (!fallback)
        throw new Error(
          `The client build produced no chunk for the default of slot @${name} of "${route.name}" (${slot.default}).`,
        )
      manifest.routes[`${route.name}@${name}:default`] = assets(fallback)
    }
    const covering = [
      ["templates", route.template, "route template"],
      ["boundaries", route.error, "route boundary"],
      ["notFound", route.notFound, "not-found component"],
      ["outletNotFound", route.outletNotFound, "outlet's not-found component"],
      ["pending", route.pending, "pending component"],
    ] as const
    for (const [key, file, kind] of covering) {
      if (!file) continue
      const component = byEntry.get(realPath(file))
      if (!component)
        throw new Error(`The client build produced no chunk for the ${kind} of "${route.name}" (${file}).`)
      ;(manifest[key] ??= {})[route.name] = assets(component)
    }
    if (route.folderConfig?.length) {
      const js = new Set<string>()
      for (const file of route.folderConfig) {
        const chunk = byEntry.get(realPath(file))
        if (!chunk)
          throw new Error(`The client build produced no chunk for the folder config of "${route.name}" (${file}).`)
        for (const path of assets(chunk).js) js.add(path)
      }
      ;(manifest.folderConfig ??= {})[route.name] = { js: [...js], css: [] }
    }
  }
  if (notFound) {
    const chunk = byEntry.get(realPath(notFound))
    if (!chunk) throw new Error(`The client build produced no chunk for the root not-found component (${notFound}).`)
    ;(manifest.notFound ??= {})[":not-found"] = assets(chunk)
  }
  for (const layout of layouts) {
    const chunk = byEntry.get(realPath(layout.file))
    if (!chunk) throw new Error(`The client build produced no chunk for layout "${layout.name}" (${layout.file}).`)
    manifest.layouts![layout.name] = assets(chunk)
  }
  const pluginJs = new Set<string>()
  for (const file of plugins) {
    const chunk = byEntry.get(realPath(file))
    if (chunk) for (const path of assets(chunk).js) pluginJs.add(path)
  }
  if (pluginJs.size) manifest.plugins = { js: [...pluginJs], css: [] }
  if (root) {
    const chunk = byEntry.get(realPath(root))
    if (!chunk) throw new Error(`The client build produced no chunk for the app root (${root}).`)
    manifest.root = assets(chunk)
  }
  const runtime = islands.length ? byEntry.get(ISLANDS_INPUT) : undefined
  if (islands.length) {
    const chunks: Record<string, { js: string[]; css: string[] }> = {}
    for (const island of islands) {
      const chunk = byEntry.get(realPath(island.file))
      if (!chunk) throw new Error(`The client build produced no chunk for the island ${island.key} (${island.file}).`)
      chunks[island.key] = assets(chunk)
    }
    if (runtime) named.add(runtime)
    manifest.islands = {
      ...(runtime ? { runtime: url(runtime) } : {}),
      js: [],
      chunks,
      appLibraries: islandAppLibraries,
    }
  }
  const documents: NonNullable<Manifest["documentComponents"]> = {}
  const documentChunks: string[] = []
  if (metafile.inputs[MARKDOWN_COMPONENTS_INPUT])
    for (const { name, file } of documentComponents) {
      const chunk = byEntry.get(realPath(file))
      if (!chunk) continue
      documents[name] = assets(chunk)
      documentChunks.push(chunk)
    }
  if (serverStyles.length) {
    const found: NonNullable<Manifest["serverStyles"]> = { components: {}, islands: {} }
    for (const { kind, name, file } of serverStyles) {
      const chunk = byEntry.get(realPath(file))
      const described = kind === "document" ? "Markdown component" : `server ${kind}`
      if (!chunk)
        throw new Error(`The client build produced no chunk for the stylesheets of the ${described} ${name} (${file}).`)
      const bundle = outputs[chunk]!.cssBundle
      if (bundle && kind === "document") {
        if (!Object.hasOwn(documents, name)) documents[name] = { js: [], css: [url(bundle)] }
      } else if (bundle) (kind === "component" ? found.components : found.islands)[name] = [url(bundle)]
    }
    if (Object.keys(found.components).length || Object.keys(found.islands).length) manifest.serverStyles = found
  }
  if (documentComponents.length || Object.keys(documents).length) manifest.documentComponents = documents
  if (registration) {
    const chunk = byEntry.get(realPath(registration))
    if (!chunk)
      throw new Error(
        `The client build produced no chunk for the service worker registration script (${registration}).`,
      )
    named.add(chunk)
    manifest.registerSW = url(chunk)
  }
  if (reference) {
    const components = [
      ...flatten(routes).flatMap((route) => [
        pageFile(route),
        route.template,
        route.error,
        route.notFound,
        route.outletNotFound,
        route.pending,
        ...Object.values(route.slots ?? {}).map((slot) => slot.default),
      ]),
      ...layouts.map((layout) => layout.file),
      root,
      notFound,
      ...islands.map((island) => island.file),
    ].flatMap((file) => (file === undefined ? [] : (byEntry.get(realPath(file)) ?? [])))
    const generated = new Set(
      [...byEntry].flatMap(([input, chunk]) => (input.startsWith("hamur-virtual:") ? [chunk] : [])),
    )
    // A dynamic import of a page or a layout is a navigation's, not this chunk's render; a generated module is held by what it serves.
    // The list loads its components by their chunk keys, which no import of the metafile shows.
    const listed = (path: string) =>
      (outputs[path]?.inputs[MARKDOWN_COMPONENTS_INPUT]?.bytesInOutput ?? 0) > 0 ? documentChunks : []
    const librariesOf = reachedValues(outputs, reference, new Set(components), generated, listed)
    const found = new Map<string, Set<string>>()
    const add = (key: string, file: string | undefined) => {
      const chunk = file === undefined ? undefined : byEntry.get(realPath(file))
      const libraries = chunk ? librariesOf(chunk) : []
      if (!libraries.length) return
      const held = found.get(key) ?? new Set<string>()
      for (const library of libraries) held.add(library)
      found.set(key, held)
    }
    // A slot's pages and intercepting routes render inside the page that owns the slot, so they are held under its name.
    const visit = (list: RouteRecord[], owner?: string) => {
      for (const route of list) {
        const key = owner ?? route.name
        for (const file of [pageFile(route), route.template, route.error, route.pending]) add(key, file)
        // A route's not-found component renders only on a miss or a failure below it.
        for (const file of [route.notFound, route.outletNotFound]) add(`${key}:not-found`, file)
        for (const slot of Object.values(route.slots ?? {})) {
          add(key, slot.default)
          visit(slot.routes, key)
          visit(slot.intercepts, key)
        }
        visit(route.children, owner)
      }
    }
    visit(routes)
    for (const layout of layouts) add(`layout:${layout.name}`, layout.file)
    add(":not-found", notFound)
    // What every page may render: the app root, the plugins and the app modules, which hold the error page.
    for (const file of [root, ...plugins]) add("root", file)
    for (const chunk of [appChunk, byEntry.get(ERROR_PAGE_INPUT)]) {
      const libraries = chunk ? librariesOf(chunk) : []
      if (libraries.length) found.set("root", new Set([...(found.get("root") ?? []), ...libraries]))
    }
    for (const [key, libraries] of found) onForeign?.(key, [...libraries].sort())
    if (found.size) manifest.foreignIslands = [...found.keys()]
  }
  if (!stylesOnly) manifest.chunks = chunkTable(outputs, named, entry, url, chunkURLs, asking)
  return manifest
}

/** The values `of` gives the inputs of a chunk and of the chunks it imports, statically or dynamically (those of `listed` too) but for a chunk of `stops`, never through one of `walls`, sorted, each once. */
function reachedValues(
  outputs: Bun.BuildMetafile["outputs"],
  of: (input: string) => string | undefined,
  stops: ReadonlySet<string>,
  walls: ReadonlySet<string>,
  listed: (chunk: string) => readonly string[],
): (chunk: string) => string[] {
  const own = new Map<string, string[]>()
  const ownValues = (path: string) => {
    let values = own.get(path)
    if (values === undefined)
      own.set(path, (values = Object.keys(outputs[path]?.inputs ?? {}).flatMap((input) => of(input) ?? [])))
    return values
  }
  return (chunk) => {
    const found = new Set<string>()
    const seen = new Set([chunk])
    const queue = [chunk]
    for (let at = 0; at < queue.length; at++) {
      for (const value of ownValues(queue[at]!)) found.add(value)
      const loads = listed(queue[at]!).map((path) => ({ path, kind: "dynamic-import" as const }))
      for (const dependency of [...(outputs[queue[at]!]?.imports ?? []), ...loads])
        if (
          !seen.has(dependency.path) &&
          !walls.has(dependency.path) &&
          (dependency.kind === "import-statement" ||
            (dependency.kind === "dynamic-import" && !stops.has(dependency.path)))
        ) {
          seen.add(dependency.path)
          queue.push(dependency.path)
        }
    }
    return [...found].sort()
  }
}

const CHUNK_MARK = "-chunk/"

/** Every file in `named` and every file they reach through static imports but `entry`, in chunk specifier order, with the chunk key of each and the positions of each one's direct static imports. */
function chunkTable(
  outputs: Bun.BuildMetafile["outputs"],
  named: Set<string>,
  entry: string,
  url: (path: string) => string,
  chunkURLs: Record<string, string>,
  asking: ReadonlySet<string>,
): NonNullable<Manifest["chunks"]> {
  const reached = new Set<string>()
  const queue = [...named]
  for (const path of queue) reached.add(path)
  for (let at = 0; at < queue.length; at++)
    for (const dependency of outputs[queue[at]!]?.imports ?? [])
      if (dependency.kind === "import-statement" && dependency.path !== entry && !reached.has(dependency.path)) {
        reached.add(dependency.path)
        queue.push(dependency.path)
      }
  const specifiers = new Map(Object.entries(chunkURLs).map(([specifier, at]) => [at, specifier]))
  const order = new Map([...reached].map((path) => [path, specifiers.get(url(path)) ?? url(path)]))
  const paths = [...reached].sort((a, b) =>
    order.get(a)! < order.get(b)! ? -1 : order.get(a)! > order.get(b)! ? 1 : 0,
  )
  const position = new Map(paths.map((path, at) => [path, at]))
  const keys = paths.map((path) => {
    const specifier = specifiers.get(url(path))
    return specifier === undefined ? "" : specifier.slice(specifier.indexOf(CHUNK_MARK) + CHUNK_MARK.length)
  })
  const loading = keys.flatMap((key, at) => (key && asking.has(key) ? [at] : []))
  return {
    urls: paths.map(url),
    keys,
    ...(loading.length ? { loads: loading } : {}),
    imports: paths.map((path) => {
      const edges = new Set<number>()
      for (const dependency of outputs[path]?.imports ?? []) {
        const to = dependency.kind === "import-statement" ? position.get(dependency.path) : undefined
        if (to !== undefined) edges.add(to)
      }
      return [...edges]
    }),
  }
}

/** The chunk specifier of each file the client build emitted a chunk for, by the file's real path. */
export function chunkSpecifiers(
  metafile: Bun.BuildMetafile,
  chunkURLs: Record<string, string>,
  publicPath: string,
): Map<string, string> {
  const byURL = new Map(Object.entries(chunkURLs).map(([specifier, url]) => [url, specifier]))
  const specifiers = new Map<string, string>()
  for (const [path, output] of Object.entries(metafile.outputs)) {
    if (!output.entryPoint || output.entryPoint.startsWith("hamur-virtual:") || !path.endsWith(".js")) continue
    const specifier = byURL.get(`${publicPath}${path.replace(/^\.\//, "")}`)
    if (specifier) specifiers.set(realPath(metafilePath(output.entryPoint)), specifier)
  }
  return specifiers
}

/** The chunk specifiers of the files `#hamur/client-entry` imports statically, and of theirs, dependencies first and each once, the entry left out. */
export function entryImports(
  metafile: Bun.BuildMetafile,
  chunkURLs: Record<string, string>,
  publicPath: string,
): string[] {
  const outputs = metafile.outputs
  const entry = Object.keys(outputs).find(
    (path) => path.endsWith(".js") && outputs[path]!.entryPoint === CLIENT_ENTRY_INPUT,
  )
  if (entry === undefined) return []
  const byURL = new Map(Object.entries(chunkURLs).map(([specifier, url]) => [url, specifier]))
  const out: string[] = []
  const seen = new Set<string>([entry])
  const visit = (path: string) => {
    for (const dependency of outputs[path]?.imports ?? []) {
      if (dependency.kind !== "import-statement" || seen.has(dependency.path)) continue
      seen.add(dependency.path)
      visit(dependency.path)
      const specifier = byURL.get(`${publicPath}${dependency.path.replace(/^\.\//, "")}`)
      if (specifier) out.push(specifier)
    }
  }
  visit(entry)
  return out
}

/** The `integrity` value of each JS and CSS file of the client build and of the chunk graph's file by URL, hashed from the file in `outdir` after every rename and rewrite. */
export async function clientIntegrity(
  metafile: Bun.BuildMetafile,
  outdir: string,
  publicPath: string,
  algorithm: SriAlgorithm,
): Promise<Record<string, string>> {
  const integrity: Record<string, string> = {}
  for (const path of Object.keys(metafile.outputs).sort()) {
    if (!/\.(?:js|css|json)$/.test(path)) continue
    const name = path.replace(/^\.\//, "")
    integrity[`${publicPath}${name}`] = `${algorithm}-${createHash(algorithm)
      .update(await readFile(join(outdir, name)))
      .digest("base64")}`
  }
  return integrity
}

/** The text of each stylesheet the manifest lists whose file in `outdir` is at most `limit` bytes, by URL; the server writes it into the document, so it needs no disk read. */
export async function inlineStyleTexts(
  manifest: Manifest,
  outdir: string,
  publicPath: string,
  limit: number,
): Promise<Record<string, string>> {
  const urls = new Set(manifest.css)
  const walk = (value: unknown) => {
    if (typeof value !== "object" || value === null) return
    for (const [key, child] of Object.entries(value)) {
      if (key === "css" && Array.isArray(child)) for (const url of child) urls.add(url)
      else if (key !== "importMap" && key !== "integrity" && key !== "routeManifest") walk(child)
    }
  }
  walk(manifest)
  const texts: Record<string, string> = {}
  for (const url of [...urls].sort()) {
    if (!url.startsWith(publicPath)) continue
    const file = join(outdir, url.slice(publicPath.length))
    const size = await stat(file).then(
      (info) => info.size,
      () => -1,
    )
    if (size < 0 || size > limit) continue
    texts[url] = (await readFile(file, "utf8")).trimEnd()
  }
  return texts
}

/** `sheet` ends with the rules of `tail`: linking `tail` right after it changes no rule. */
const endsWithSheet = (sheet: string, tail: string): boolean =>
  sheet.endsWith(tail) && /(^|\})$/.test(sheet.slice(0, sheet.length - tail.length).trimEnd())

/**
 * Unlinks the app root's stylesheet, or each layout's when the root links none of its own, where the app stylesheet already
 * ends with it: `app/error.<ext>` and the app modules' plugins put their CSS there, so a file they share would be linked twice.
 */
export async function unlinkRepeatedStyles(manifest: Manifest, outdir: string, publicPath: string): Promise<void> {
  const [sheet] = manifest.css
  if (!sheet) return
  const text = (url: string) => readFile(join(outdir, url.slice(publicPath.length)), "utf8")
  let app: string | undefined
  /** Whether `record` links nothing of its own after the app stylesheet. */
  const unlink = async (record: { css: string[] }): Promise<boolean> => {
    const [url] = record.css
    if (!url || url === sheet) return true
    app ??= await text(sheet)
    if (!endsWithSheet(app, await text(url))) return false
    record.css = []
    return true
  }
  if (manifest.root && !(await unlink(manifest.root))) return
  for (const layout of Object.values(manifest.layouts ?? {})) await unlink(layout)
}

/** For each stylesheet of an island the stylesheets of the root, a layout or a route that hold all its rules: the same inputs, each with as many bytes, as an `@import` with a condition wraps them. */
export function heldStyles(
  manifest: Manifest,
  { outputs }: Bun.BuildMetafile,
  publicPath: string,
): NonNullable<Manifest["islands"]>["held"] {
  const inputsOf = (url: string) => outputs[`./${url.slice(publicPath.length)}`]?.inputs
  const pages = new Set(
    [manifest.root, ...Object.values(manifest.layouts ?? {}), ...Object.values(manifest.routes)].flatMap(
      (record) => record?.css ?? [],
    ),
  )
  const held: Array<{ css: string; by: string[] }> = []
  for (const url of new Set(Object.values(manifest.islands?.chunks ?? {}).flatMap(({ css }) => css))) {
    const own = Object.entries(inputsOf(url) ?? {})
    if (!own.length) continue
    const by = [...pages].filter((page) => {
      const inputs = page === url ? undefined : inputsOf(page)
      return inputs && own.every(([input, { bytesInOutput }]) => inputs[input]?.bytesInOutput === bytesInOutput)
    })
    if (by.length) held.push({ css: url, by })
  }
  return held.length ? held : undefined
}

/** The CSS key of the app modules, the root, each layout, route, route component and document component that has CSS, and the URL of its file: the chunk graph's `styles` and `css`. */
export function cssKeys(manifest: Manifest): Record<string, string> {
  const imports: Record<string, string> = {}
  const add = (key: string, css: string[] | undefined) => {
    if (css?.[0]) imports[key] = css[0]
  }
  add("app", manifest.app?.css)
  add("root", manifest.root?.css)
  for (const [key, chunk] of Object.entries(manifest.islands?.chunks ?? {})) add(key, chunk.css)
  for (const [name, layout] of Object.entries(manifest.layouts ?? {})) add(`layout/${name}`, layout.css)
  for (const [name, route] of Object.entries(manifest.routes)) add(`route/${name}`, route.css)
  for (const [name, boundary] of Object.entries(manifest.boundaries ?? {})) add(`error/${name}`, boundary.css)
  for (const [name, template] of Object.entries(manifest.templates ?? {})) add(`template/${name}`, template.css)
  for (const [name, component] of Object.entries(manifest.notFound ?? {})) add(`not-found/${name}`, component.css)
  for (const [name, component] of Object.entries(manifest.outletNotFound ?? {}))
    add(`outlet-not-found/${name}`, component.css)
  for (const [name, component] of Object.entries(manifest.pending ?? {})) add(`pending/${name}`, component.css)
  for (const [name, component] of Object.entries(manifest.documentComponents ?? {}))
    add(`component/${name}`, component.css)
  return imports
}

/** The error for a `.css` input that `#hamur/client-entry` reaches through static imports, or `undefined`. */
export function entryCssError(
  metafile: Bun.BuildMetafile,
  rootDir: string,
): { dependency: string; importer: string } | undefined {
  const inputs = metafile.inputs
  const shown = (input: string) => {
    if (/^[\w-]+:/.test(input) && !isAbsolute(input)) return input
    const path = metafilePath(input)
    const inRoot = relative(rootDir, path)
    return inRoot.startsWith("..") || isAbsolute(inRoot) ? path : inRoot.split("\\").join("/")
  }
  const seen = new Set<string>([CLIENT_ENTRY_INPUT])
  const queue = [CLIENT_ENTRY_INPUT]
  for (let at = 0; at < queue.length; at++) {
    const importer = queue[at]!
    for (const dependency of inputs[importer]?.imports ?? []) {
      if (dependency.kind !== "import-statement" || dependency.external || seen.has(dependency.path)) continue
      if (dependency.path.endsWith(".css")) {
        return { dependency: shown(dependency.path), importer: shown(importer) }
      }
      seen.add(dependency.path)
      queue.push(dependency.path)
    }
  }
  return undefined
}

import { observeLazyImport } from "../app/lazy-chunk.ts"
import { createSheet, placeSheet, sheetLoad, stylesheet } from "../app/stylesheets.ts"
import { cspNonce, setAssetAttributes, type CrossOrigin } from "../shared/csp.ts"
import { appGlobal, chunkPrefix, graphPart, scopedApp } from "../shared/app-id.ts"
import { tableURL } from "./chunk-table.ts"
import { type PlacedStyle, placeStyles } from "./lazy-styles.ts"
import type { StartFunction } from "./start-trigger.ts"

declare global {
  var __hamur_preload: ((specifier: string, withRoot?: boolean, from?: string) => void) | undefined
  var __hamur_import: ((specifier: string, from?: string, styled?: 1) => Promise<unknown>) | undefined
  var __hamur_prefetch: (() => void) | undefined
  var __hamur_render: ((names: string[]) => void) | undefined
}

interface ImportMap {
  imports: Record<string, string>
  integrity: Record<string, string>
}

let map: ImportMap | undefined

/** The document's import map; apps sharing a page each write one, merged as the browser merges them, the first to name a key winning. */
function importMap(): ImportMap {
  if (map) return map
  const selector = 'script[type="importmap"]'
  const scripts = scopedApp() ? Array.from(document.querySelectorAll(selector)) : [document.querySelector(selector)]
  map = { imports: {}, integrity: {} }
  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script?.textContent ?? "{}") as Partial<ImportMap>
      map = { imports: { ...parsed.imports, ...map.imports }, integrity: { ...parsed.integrity, ...map.integrity } }
    } catch {
      continue
    }
  }
  return map
}

/** Where the chunk graph's files are: `parts` is the folder of its part files, `undefined` when it is one file, `folder` the one every chunk and CSS file is in. */
interface GraphPlace {
  url: string
  parts: string | undefined
  folder: string
  query: string
}

/** A chunk some loaded part lists: its file, the keys it imports with a static import, and whether its `import()`s are in a part of its own. */
interface GraphChunk {
  file: string
  imports: string[]
  parted: boolean
}

/** The reads of one file of the chunk graph. */
interface GraphRead {
  attempts: number
  graph?: ChunkGraph
  loading?: Promise<ChunkGraph> | undefined
  failure?: unknown
}

type Load = (specifier: string) => Promise<unknown>

/** The part with the routes, the CSS and the render imports, and the name of the graph's one file. */
const ENTRY = "entry"

let source:
  { specifier: string; load: Load; credentials: RequestCredentials; crossOrigin: CrossOrigin | false } | undefined
let place: GraphPlace | undefined
let reads = new Map<string, GraphRead>()
let chunks = new Map<string, GraphChunk>()
/** By key: the keys the chunk imports with `import()` that an idle page prefetches. */
let lazy = new Map<string, string[]>()
/** By key: the keys of the chunks its render imports are in. */
let renders = new Map<string, string[]>()
/** By key: the names of the CSS files the chunk links when an `import()` loads it. */
let sheets = new Map<string, string[]>()
/** The names of those of the chunks this document imported. */
let imported = new Set<string>()
let walkStatic: ((specifier: string) => void) | undefined

/** The chunk graph's file at `url`, read with `fetch` and the `integrity` the import map lists for it; any failure rejects with the chunk graph's error. */
async function readGraph(url: string, credentials: RequestCredentials): Promise<ChunkGraph> {
  const integrity = integrityOf(url)
  let reason: unknown
  try {
    const response = await fetch(url, { mode: "cors", credentials, ...(integrity ? { integrity } : {}) })
    if (response.ok) return (await response.json()) as ChunkGraph
    reason = response.status
  } catch (error) {
    reason = error instanceof Error ? error.message : error
  }
  throw new Error(`[hamur] The chunk graph ${url} did not load: ${reason}`)
}

function graphPlace(): GraphPlace {
  if (place) return place
  const { specifier } = source!
  const url = (typeof document === "undefined" ? undefined : importMap().imports[specifier]) ?? specifier
  const mark = url.indexOf("?")
  const query = mark < 0 ? "" : url.slice(mark)
  const path = mark < 0 ? url : url.slice(0, mark)
  const parted = path.endsWith(`/${ENTRY}.json`)
  place = {
    url,
    parts: parted ? path.slice(0, path.lastIndexOf("/") + 1) : undefined,
    folder: path.replace(parted ? /[^/]+\/[^/]+\/[^/]*$/ : /[^/]*$/, ""),
    query,
  }
  return place
}

function readOf(part: string): GraphRead {
  let read = reads.get(part)
  if (!read) reads.set(part, (read = { attempts: 0 }))
  return read
}

/**
 * The chunk graph's file `part`, read at the first call, which takes the start trigger's read of the entry's when it made one; a failed
 * read rejects every waiting call, and the next call reads it again, the entry's `GRAPH_ATTEMPTS` times in all.
 */
function loadPart(part: string): Promise<ChunkGraph> {
  const read = readOf(part)
  if (read.graph) return Promise.resolve(read.graph)
  if (read.loading) return read.loading
  if (part === ENTRY && read.attempts >= GRAPH_ATTEMPTS) return Promise.reject(read.failure)
  read.attempts++
  const { credentials } = source!
  const { url: entryURL, parts, query } = graphPlace()
  const url = part === ENTRY ? entryURL : `${parts}${part}.json${query}`
  const started =
    part === ENTRY && read.attempts === 1
      ? (globalThis as unknown as Record<string, StartFunction | undefined>)[appGlobal("_start")]?.graph
      : undefined
  read.loading = (started ? started.catch(() => readGraph(url, credentials)) : readGraph(url, credentials)).then(
    (graph) => {
      read.loading = undefined
      read.graph = graph
      addGraph(graph)
      return graph
    },
    (error: unknown) => {
      read.loading = undefined
      read.failure = error
      throw error
    },
  )
  return read.loading
}

function addGraph(graph: ChunkGraph): void {
  const { keys } = graph
  const named = (positions: readonly number[]) => positions.map((at) => keys[at]!)
  const parted = new Set(graph.parts)
  keys.forEach((key, at) => {
    if (!chunks.has(key))
      chunks.set(key, { file: graph.files[at]!, imports: named(graph.imports[at] ?? []), parted: parted.has(at) })
  })
  for (const [at, targets] of Object.entries(graph.dynamic)) lazy.set(keys[Number(at)]!, named(targets))
  for (const [at, files] of Object.entries(graph.sheets ?? {}))
    sheets.set(
      keys[Number(at)]!,
      files.map((file) => graph.styles[file]!),
    )
  for (const [at, targets] of Object.entries(graph.render ?? {})) renders.set(keys[Number(at)]!, named(targets))
}

/** The chunk graph's file with its CSS, and the folder and query of the URL of every chunk and CSS file. */
export async function loadGraph(): Promise<{ graph: ChunkGraph; folder: string; query: string }> {
  const graph = await loadPart(ENTRY)
  return { graph, folder: graphPlace().folder, query: graphPlace().query }
}

const chunkURL = (key: string): string => {
  const { folder, query } = graphPlace()
  return `${folder}${chunks.get(key)!.file}.js${query}`
}

const keyOf = (specifier: string): string | undefined => {
  const prefix = chunkPrefix()
  return specifier.startsWith(prefix) ? specifier.slice(prefix.length) : undefined
}

/** The part that lists chunk `key` for an `import()` written in chunk `from`. */
const partOf = (key: string | undefined, from: string | undefined): string =>
  graphPlace().parts === undefined || key === undefined ? ENTRY : (from ?? graphPart(key))

/** Whether the document's import map names `specifier`. */
const mapped = (specifier: string): boolean =>
  typeof document !== "undefined" && Object.hasOwn(importMap().imports, specifier)

/** Reads the parts of the chunk graph that list what the chunks `keys` import with `import()`. */
export function readParts(keys: readonly string[]): void {
  const preload = (globalThis as Record<string, unknown>)[appGlobal("_preload")] as
    ((specifier: string, withRoot: boolean, from: string) => void) | undefined
  for (const key of keys) preload?.(`${chunkPrefix()}${key}`, false, key)
}

/**
 * Imports chunk `specifier`: by the specifier when the document's import map names it, else by the URL the page's chunk table gives,
 * else by the URL the chunk graph gives, its folder, `<file>.js` and its query, preloading the chunk's static imports as it
 * imports it; without an installed graph (`hamur dev`) by the specifier. Only the last loads the graph: the part of `from`, the chunk
 * the `import()` is written in, unless a part loaded before lists the chunk. It reports no chunk error: a key
 * the graph does not list rejects with an `Error`, a failed import with the browser's error, a failed read of the graph with the chunk
 * graph's error.
 */
export function importChunk(specifier: string, from?: string, styled?: 1): Promise<unknown> {
  if (!source) return import(/* @hamur-ignore */ specifier)
  if (styled && typeof document !== "undefined") {
    // Without the chunk graph the import fails with its own error, or needs none.
    const linked = linkSheets(specifier, from).catch(() => {})
    return Promise.all([importChunk(specifier, from), linked]).then(([module]) => module)
  }
  const { load } = source
  if (mapped(specifier)) return load(specifier)
  const url = tableURL(specifier)
  if (url !== undefined) {
    walkStatic?.(specifier)
    return load(url)
  }
  const key = keyOf(specifier)
  const listed = key !== undefined && chunks.has(key) ? Promise.resolve() : loadPart(partOf(key, from))
  return listed.then(() => {
    if (key === undefined || !chunks.has(key))
      throw new Error(`[hamur] The chunk ${specifier} is not in this build's chunk graph`)
    const imported = load(chunkURL(key))
    walkStatic?.(specifier)
    return imported
  })
}

/**
 * The URL of the CSS file of `key` (`app`, `root`, `layout/<name>`, `route/<name>`, `error/<name>`, `not-found/<name>`,
 * `outlet-not-found/<name>`, `template/<name>`, `pending/<name>`, `component/<name>`) from the chunk graph, once it is loaded; `undefined` for a key with no
 * CSS and without a graph (`hamur dev`). It rejects, as `__hamur_import` does, when the graph does not load.
 */
export function cssURL(key: string): Promise<string | undefined> {
  if (typeof document === "undefined" || !source) return Promise.resolve(undefined)
  return loadGraph().then(({ graph, folder, query }) => {
    const at = Object.hasOwn(graph.css, key) ? graph.css[key] : undefined
    return at === undefined ? undefined : `${folder}${graph.styles[at]}.css${query}`
  })
}

const styleURL = (file: string): string => `${graphPlace().folder}${file}.css${graphPlace().query}`

/** The CSS keys of the page on screen, and of the one a navigation links the stylesheets of. */
const styledPages: { shown?: readonly string[] | undefined; next?: readonly string[] | undefined } = {}

/** Says which page is on screen or on its way, by its CSS keys: an `import()` links its CSS at the place each of them has for it. */
export function setStyledPage(page: "shown" | "next", keys: readonly string[] | undefined): void {
  styledPages[page] = keys
}

const holdersOf = (graph: ChunkGraph, style: number): readonly number[] => graph.held?.[String(style)] ?? []

function placedStyles(graph: ChunkGraph, keys: readonly string[]): PlacedStyle[] {
  const { css, later = {}, styles } = graph
  return placeStyles(
    ["app", ...keys].map((key) => ({
      key,
      own: Object.hasOwn(css, key) ? [css[key]!] : [],
      later: Object.hasOwn(later, key) ? later[key]! : [],
    })),
    (style) => holdersOf(graph, style),
  ).map((style) => ({ ...style, sheet: styleURL(styles[style.sheet]!) }))
}

/**
 * The stylesheets of a page of the CSS keys `keys` in cascade order: its own, and those of the chunks an `import()` of this document
 * loaded and the page can reach. `undefined` until the chunk graph is loaded, and `cssURL` waits for that.
 */
export function pageStyles(keys: readonly string[]): PlacedStyle[] | undefined {
  const graph = source && reads.get(ENTRY)?.graph
  if (!graph?.later) return undefined
  return placedStyles(graph, keys).filter(({ sheet, lazy }) => !lazy || imported.has(sheet) || stylesheet(sheet))
}

function lazyLink(url: string): HTMLLinkElement {
  const link = createSheet(url)
  const integrity = integrityOf(url)
  const nonce = cspNonce()
  setAssetAttributes(link, {
    crossOrigin: source!.crossOrigin,
    ...(integrity ? { integrity } : {}),
    ...(nonce ? { nonce } : {}),
  })
  link.setAttribute("data-hamur-css", "")
  return link
}

/** Links the CSS files of the chunk an `import()` loads where the page on screen and the next have them; settles once each loaded or failed. */
async function linkSheets(specifier: string, from: string | undefined): Promise<void> {
  const key = keyOf(specifier)
  if (key === undefined) return
  if (!sheets.has(key)) await loadPart(partOf(key, from))
  const graph = await loadPart(ENTRY)
  const orders = [styledPages.shown, styledPages.next].flatMap((keys) => (keys ? [placedStyles(graph, keys)] : []))
  const links = (sheets.get(key) ?? []).flatMap((file): Element[] => {
    const url = styleURL(file)
    imported.add(url)
    const places = orders.flatMap((order) => {
      const style = order.find(({ sheet, lazy }) => lazy && sheet === url)
      return style ? [{ order, style }] : []
    })
    // A link that is there may stand at the next page's place already.
    if (places.length)
      return places.slice(stylesheet(url) ? -1 : 0).map(({ order, style }) => placeSheet(order, style, lazyLink))
    if (holdersOf(graph, graph.styles.indexOf(file)).some((at) => stylesheet(styleURL(graph.styles[at]!)))) return []
    const existing = stylesheet(url)
    if (existing) return [existing]
    const link = lazyLink(url)
    const last = Array.from(document.querySelectorAll("[data-hamur-css]")).at(-1)
    if (last) last.after(link)
    else document.head.append(link)
    return [link]
  })
  for (const link of links) link.setAttribute("data-hamur-lazy", "")
  await Promise.all(links.map(sheetLoad))
}

/** The `integrity` the import map lists for `url`, one of the build's files; `undefined` for any other URL. */
export function integrityOf(url: string): string | undefined {
  return typeof document === "undefined" ? undefined : importMap().integrity[url]
}

/**
 * The chunk graph the build writes as a JSON file of its own; positions index `keys`. A large one is written in parts, each this shape:
 * the part of a chunk lists what the chunk imports with `import()` and what those import statically, the entry's part the routes, layouts
 * and framework chunks, the CSS and the render imports, and `<folder>` every chunk with a `<folder>/<name>` key.
 */
export interface ChunkGraph {
  /** Each chunk's `<key>`, the part of its specifier after `#<appId>-chunk/`, sorted; the entry is listed, last, only when `render` needs it. */
  keys: string[]
  /** By position: the positions of the chunks it imports with a static import, direct imports only. */
  imports: number[][]
  /** By position, as a string: the positions of the chunks it imports with `import()` that an idle page prefetches; a chunk with none is left out. */
  dynamic: Record<string, number[]>
  /** The positions of the chunks whose `import()`s only a part of their own lists; only in a part. */
  parts?: number[]
  /** By position, as a string: the positions of the chunks that this chunk's render imports are in, without itself and the entry; only when the adapter reports render imports. */
  render?: Record<string, number[]>
  /** Each route name, `layout:<name>` and `app:root`: the position of the chunk of its component file; only with `render`. */
  routes?: Record<string, number>
  /** By position: the file name of each chunk, `<16 hex>` without `.js`. */
  files: string[]
  /** Each CSS file a CSS key names, `<16 hex>` without `.css`, each once, sorted. */
  styles: string[]
  /** By position, as a string: the positions in `styles` of the CSS files a chunk links when an `import()` loads it; a chunk with none is left out. */
  sheets?: Record<string, number[]>
  /** By CSS key: the positions of the CSS files of every chunk its `import()`s reach, without those its own stylesheet holds, in the order they have behind that; only in the entry's part. */
  later?: Record<string, number[]>
  /** By position of such a file, as a string: the positions of the stylesheets that hold its rules too; only in the entry's part. */
  held?: Record<string, number[]>
  /** Each CSS key (`app`, `root`, `layout/<name>`, `route/<name>`, `error/<name>`, `not-found/<name>`, `outlet-not-found/<name>`, `template/<name>`, `pending/<name>`, `component/<name>`) that has CSS, and the position of its file in `styles`. */
  css: Record<string, number>
}

/** A failed read of the graph's one file, or of the entry's part, is tried again at a later call, up to this many reads in all. */
const GRAPH_ATTEMPTS = 2

/**
 * `__<appId>_preload(specifier, withRoot)` adds a `modulepreload` link for each chunk in the specifier's static closure, dependencies
 * first, then with `withRoot` for the chunk itself, each once per document. `__<appId>_import(specifier)` imports the chunk as
 * `importChunk` does and reports a chunk error; it preloads the static closure the same way, for a specifier the import map or the
 * chunk table names only once the graph lists it, since the document preloaded what its start imports; `__<appId>_prefetch` still
 * scans the dynamic imports of such a chunk imported before the call, as of a chunk a call made before it preloaded. Both take the key of
 * the chunk the `import()` is written in as `from`, whose part of the graph is read. A chunk with a part of its own has it read with it,
 * so its first `import()` waits for no second request.
 * `__<appId>_preload`, `__<appId>_prefetch` and an `__<appId>_import` the map and the table miss read the chunk graph `graph` at their
 * first call and keep their calls, in order, until it is there; when the read fails the kept calls are dropped and an import rejects.
 * `__<appId>_render(names)` adds a `modulepreload` link for each chunk the named routes reach through static and render imports, when
 * `render` says the build wrote render imports. `load` imports a specifier or URL; the graph is read with the credentials of
 * `crossOrigin`, as a module script's.
 */
export function installPreload(
  graph: string,
  crossOrigin: CrossOrigin | false = false,
  load: Load = (specifier) => import(/* @hamur-ignore */ specifier),
  render = false,
): void {
  const handled = new Set<string>()
  const called = new Map<string, string | undefined>()
  const scanned = new Set<string>()
  const prefetched = new Set<string>()
  const walkedRoots = new Set<string>()
  const rendered = new Set<string>()
  let nonce: string | null | undefined
  map = undefined
  source = {
    specifier: graph,
    load,
    credentials: crossOrigin === "use-credentials" ? "include" : "same-origin",
    crossOrigin,
  }
  place = undefined
  reads = new Map()
  chunks = new Map()
  lazy = new Map()
  renders = new Map()
  sheets = new Map()
  imported = new Set()
  walkStatic = (specifier) => {
    if (typeof document !== "undefined") walkPreload(specifier)
  }

  /** Calls `add` for each chunk `root` reaches through `edgesOf` and `seen` lacks, dependencies first, and adds it to `seen`; `root` itself only with `withRoot`. */
  const walk = (
    edgesOf: (key: string) => readonly string[],
    root: string,
    seen: Set<string>,
    add: (key: string) => void,
    withRoot = false,
  ): void => {
    const stack: Array<[string, number]> = [[root, 0]]
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const [key, next] = top
      const edges = edgesOf(key)
      if (next < edges.length) {
        top[1]++
        const to = edges[next]!
        if (to === root || seen.has(to)) continue
        seen.add(to)
        stack.push([to, 0])
      } else {
        stack.pop()
        if (key !== root || withRoot) add(key)
      }
    }
  }
  const staticEdges = (key: string): readonly string[] => chunks.get(key)?.imports ?? []
  const preloadOnce = (key: string): void => {
    if (handled.has(key)) return
    handled.add(key)
    append(key, "modulepreload")
  }
  const append = (key: string, rel: "modulepreload" | "prefetch"): void => {
    if (rel === "modulepreload") readPart(key)
    const url = chunkURL(key)
    const selector =
      rel === "modulepreload" ? 'link[rel="modulepreload"]' : 'link[rel="modulepreload"], link[rel="prefetch"]'
    if (Array.from(document.querySelectorAll(selector)).some((link) => link.getAttribute("href") === url)) return
    const link = document.createElement("link")
    link.rel = rel
    link.href = url
    if (rel === "modulepreload") {
      const integrity = integrityOf(url)
      setAssetAttributes(link, { crossOrigin, ...(integrity ? { integrity } : {}), ...(nonce ? { nonce } : {}) })
    } else if (crossOrigin) link.setAttribute("crossorigin", crossOrigin)
    document.head.append(link)
  }
  const readPart = (key: string): void => {
    if (chunks.get(key)?.parted) whenRead(key, () => {})
  }
  const walkPreload = (specifier: string, withRoot = false): void => {
    const key = keyOf(specifier)
    if (key === undefined || !chunks.has(key)) return
    readPart(key)
    readNonce()
    if (!walkedRoots.has(key)) {
      walkedRoots.add(key)
      // A cycle can lead back to a root walked before, so `handled` is no bound for the walk.
      walk(staticEdges, key, new Set(), preloadOnce)
    }
    if (withRoot) preloadOnce(key)
  }
  const readNonce = (): void => {
    nonce ??= document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce || null
  }
  // A chunk `__<appId>_preload` handled still has render imports to walk, so only a render walk bounds the next one.
  const walkRender = ({ keys, routes = {} }: ChunkGraph, names: string[]): void => {
    const edgesOf = (key: string): readonly string[] => [...staticEdges(key), ...(renders.get(key) ?? [])]
    readNonce()
    const roots = names.map((name) => (Object.hasOwn(routes, name) ? keys[routes[name]!] : undefined))
    for (const root of [chunks.has(ENTRY) ? ENTRY : undefined, ...roots]) {
      if (root === undefined || rendered.has(root)) continue
      rendered.add(root)
      walk(edgesOf, root, rendered, (key) => (key === ENTRY ? undefined : preloadOnce(key)), true)
    }
  }
  const prefetchTargets = (root: string): void => {
    if (scanned.has(root) || !lazy.has(root)) return
    scanned.add(root)
    for (const target of lazy.get(root)!) {
      if (!prefetched.has(target)) {
        prefetched.add(target)
        append(target, "prefetch")
      }
      walk(staticEdges, target, prefetched, (dependency) => append(dependency, "prefetch"))
    }
  }
  const whenRead = (part: string, run: (graph: ChunkGraph) => void): void => {
    const read = readOf(part)
    if (read.graph) return run(read.graph)
    // A link is a guess, so only an `import()` asks again for a part that failed.
    if (!read.loading && read.attempts >= (part === ENTRY ? GRAPH_ATTEMPTS : 1)) return
    loadPart(part).then(run, () => {})
  }
  const whenListed = (specifier: string, from: string | undefined, run: () => void): void => {
    const key = keyOf(specifier)
    if (key !== undefined && chunks.has(key)) run()
    else whenRead(partOf(key, from), run)
  }
  const preload = (specifier: string, withRoot = false, from?: string): void => {
    if (typeof document === "undefined") return
    called.set(specifier, from)
    whenListed(specifier, from, () => walkPreload(specifier, withRoot))
  }
  const globals = globalThis as Record<string, unknown>
  globals[appGlobal("_preload")] = preload
  globals[appGlobal("_import")] = (specifier: string, from?: string, styled?: 1): Promise<unknown> => {
    const key = keyOf(specifier)
    if ((key !== undefined && chunks.has(key)) || !(mapped(specifier) || tableURL(specifier) !== undefined))
      preload(specifier, false, from)
    else called.set(specifier, from)
    return observeLazyImport(importChunk(specifier, from, styled))
  }
  globals[appGlobal("_prefetch")] = () => {
    if (typeof document === "undefined") return
    const before = [...called]
    called.clear()
    whenRead(ENTRY, () => {
      for (const [specifier, from] of before)
        whenListed(specifier, from, () => {
          const key = keyOf(specifier)
          if (key === undefined || !chunks.has(key)) return
          walk(staticEdges, key, new Set(), readPart)
          if (chunks.get(key)!.parted) whenRead(key, () => prefetchTargets(key))
          else prefetchTargets(key)
        })
    })
  }
  globals[appGlobal("_render")] = (names: string[]) => {
    if (!render || typeof document === "undefined") return
    whenRead(ENTRY, (graph) => walkRender(graph, names))
  }
}

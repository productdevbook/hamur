import { observeLazyImport } from "../app/lazy-chunk.ts"
import { setAssetAttributes, type CrossOrigin } from "../shared/csp.ts"
import { appGlobal, chunkPrefix, scopedApp } from "../shared/app-id.ts"
import { tableURL } from "./chunk-table.ts"
import type { StartFunction } from "./start-trigger.ts"

declare global {
  var __hamur_preload: ((specifier: string, withRoot?: boolean) => void) | undefined
  var __hamur_import: ((specifier: string) => Promise<unknown>) | undefined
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

/** The chunk graph as `installPreload` loaded it: each key's position, and the folder and query of the graph's own URL that every chunk and CSS URL shares. */
interface LoadedGraph {
  graph: ChunkGraph
  index: Map<string, number>
  folder: string
  query: string
}

type Load = (specifier: string) => Promise<unknown>

let source: { specifier: string; load: Load; credentials: RequestCredentials } | undefined
let loaded: LoadedGraph | undefined
let loading: Promise<LoadedGraph> | undefined
let attempts = 0
let failure: unknown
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

/**
 * The graph, read at the first call, which takes the start trigger's read when it made one; a failed read rejects every waiting call,
 * and the next call reads it again, `GRAPH_ATTEMPTS` in all.
 */
export function loadGraph(): Promise<LoadedGraph> {
  if (loaded) return Promise.resolve(loaded)
  if (loading) return loading
  if (attempts >= GRAPH_ATTEMPTS) return Promise.reject(failure)
  attempts++
  const { specifier, credentials } = source!
  const url = (typeof document === "undefined" ? undefined : importMap().imports[specifier]) ?? specifier
  const started =
    attempts === 1
      ? (globalThis as unknown as Record<string, StartFunction | undefined>)[appGlobal("_start")]?.graph
      : undefined
  loading = (started ? started.catch(() => readGraph(url, credentials)) : readGraph(url, credentials)).then(
    (graph) => {
      loading = undefined
      const mark = url.indexOf("?")
      const query = mark < 0 ? "" : url.slice(mark)
      const path = mark < 0 ? url : url.slice(0, mark)
      loaded = {
        graph,
        index: new Map(graph.keys.map((key, at) => [key, at])),
        folder: path.slice(0, path.lastIndexOf("/") + 1),
        query,
      }
      return loaded
    },
    (error: unknown) => {
      loading = undefined
      failure = error
      throw error
    },
  )
  return loading
}

const chunkURL = ({ graph, folder, query }: LoadedGraph, at: number): string => `${folder}${graph.files[at]}.js${query}`

const positionIn = ({ index }: LoadedGraph, specifier: string): number | undefined => {
  const prefix = chunkPrefix()
  return specifier.startsWith(prefix) ? index.get(specifier.slice(prefix.length)) : undefined
}

/** Whether the document's import map names `specifier`. */
const mapped = (specifier: string): boolean =>
  typeof document !== "undefined" && Object.hasOwn(importMap().imports, specifier)

/**
 * Imports chunk `specifier`: by the specifier when the document's import map names it, else by the URL the page's chunk table gives,
 * else by the URL the chunk graph gives, the graph URL's folder, `<file>.js` and its query, preloading the chunk's static imports as it
 * imports it; without an installed graph (`hamur dev`) by the specifier. Only the last loads the graph. It reports no chunk error: a key
 * the graph does not list rejects with an `Error`, a failed import with the browser's error, a failed read of the graph with the chunk
 * graph's error.
 */
export function importChunk(specifier: string): Promise<unknown> {
  if (!source) return import(/* @hamur-ignore */ specifier)
  const { load } = source
  if (mapped(specifier)) return load(specifier)
  const url = tableURL(specifier)
  if (url !== undefined) {
    if (loaded) walkStatic?.(specifier)
    return load(url)
  }
  return loadGraph().then((graph) => {
    const at = positionIn(graph, specifier)
    if (at === undefined) throw new Error(`[hamur] The chunk ${specifier} is not in this build's chunk graph`)
    const imported = load(chunkURL(graph, at))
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

/** The `integrity` the import map lists for `url`, one of the build's files; `undefined` for any other URL. */
export function integrityOf(url: string): string | undefined {
  return typeof document === "undefined" ? undefined : importMap().integrity[url]
}

/** The chunk graph the build writes as a JSON file of its own; positions index `keys`. */
export interface ChunkGraph {
  /** Each chunk's `<key>`, the part of its specifier after `#<appId>-chunk/`, sorted; the entry is listed, last, only when `render` needs it. */
  keys: string[]
  /** By position: the positions of the chunks it imports with a static import, direct imports only. */
  imports: number[][]
  /** By position, as a string: the positions of the chunks it imports with `import()`; a chunk with none is left out. */
  dynamic: Record<string, number[]>
  /** By position, as a string: the positions of the chunks that this chunk's render imports are in, without itself and the entry; only when the adapter reports render imports. */
  render?: Record<string, number[]>
  /** Each route name, `layout:<name>` and `app:root`: the position of the chunk of its component file; only with `render`. */
  routes?: Record<string, number>
  /** By position: the file name of each chunk, `<16 hex>` without `.js`. */
  files: string[]
  /** Each CSS file a CSS key names, `<16 hex>` without `.css`, each once, sorted. */
  styles: string[]
  /** Each CSS key (`app`, `root`, `layout/<name>`, `route/<name>`, `error/<name>`, `not-found/<name>`, `outlet-not-found/<name>`, `template/<name>`, `pending/<name>`, `component/<name>`) that has CSS, and the position of its file in `styles`. */
  css: Record<string, number>
}

/** A failed read of the chunk graph is tried again at a later call, up to this many reads in all. */
const GRAPH_ATTEMPTS = 2

/**
 * `__<appId>_preload(specifier, withRoot)` adds a `modulepreload` link for each chunk in the specifier's static closure, dependencies
 * first, then with `withRoot` for the chunk itself, each once per document. `__<appId>_import(specifier)` imports the chunk as
 * `importChunk` does and reports a chunk error; it preloads the static closure the same way, for a specifier the import map or the
 * chunk table names only once the graph is loaded, since the document preloaded what its start imports; `__<appId>_prefetch` still
 * scans the dynamic imports of such a chunk imported before the call, as of a chunk a call made before it preloaded.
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
  const handled = new Set<number>()
  const requested = new Set<number>()
  const importedEarly = new Set<string>()
  const scanned = new Set<number>()
  const prefetched = new Set<number>()
  const walkedRoots = new Set<number>()
  const rendered = new Set<number>()
  let nonce: string | null | undefined
  map = undefined
  source = { specifier: graph, load, credentials: crossOrigin === "use-credentials" ? "include" : "same-origin" }
  loaded = undefined
  loading = undefined
  attempts = 0
  failure = undefined
  walkStatic = (specifier) => {
    if (typeof document !== "undefined") walkPreload(specifier)
  }

  /** Calls `add` for each chunk `root` reaches through `edgesOf` and `seen` lacks, dependencies first, and adds it to `seen`; `root` itself only with `withRoot`. */
  const walk = (
    edgesOf: (at: number) => readonly number[],
    root: number,
    seen: Set<number>,
    add: (at: number) => void,
    withRoot = false,
  ): void => {
    const stack: Array<[number, number]> = [[root, 0]]
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const [at, next] = top
      const edges = edgesOf(at)
      if (next < edges.length) {
        top[1]++
        const to = edges[next]!
        if (to === root || seen.has(to)) continue
        seen.add(to)
        stack.push([to, 0])
      } else {
        stack.pop()
        if (at !== root || withRoot) add(at)
      }
    }
  }
  const staticEdges = (at: number): readonly number[] => loaded!.graph.imports[at] ?? []
  const preloadOnce = (at: number): void => {
    if (handled.has(at)) return
    handled.add(at)
    append(at, "modulepreload")
  }
  const append = (at: number, rel: "modulepreload" | "prefetch"): void => {
    const url = chunkURL(loaded!, at)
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
  const walkPreload = (specifier: string, withRoot = false): void => {
    const at = positionIn(loaded!, specifier)
    if (at === undefined) return
    if (String(at) in loaded!.graph.dynamic && !scanned.has(at)) requested.add(at)
    readNonce()
    if (!walkedRoots.has(at)) {
      walkedRoots.add(at)
      // A cycle can lead back to a root walked before, so `handled` is no bound for the walk.
      walk(staticEdges, at, new Set(), preloadOnce)
    }
    if (withRoot) preloadOnce(at)
  }
  const readNonce = (): void => {
    nonce ??= document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce || null
  }
  // A chunk `__<appId>_preload` handled still has render imports to walk, so only a render walk bounds the next one.
  const walkRender = (names: string[]): void => {
    const { routes = {}, render: edges = {} } = loaded!.graph
    const edgesOf = (at: number): readonly number[] => {
      const lazy = edges[String(at)]
      return lazy ? [...staticEdges(at), ...lazy] : staticEdges(at)
    }
    readNonce()
    const { keys } = loaded!.graph
    const entry = keys.at(-1) === "entry" ? [keys.length - 1] : []
    for (const name of [...entry, ...names]) {
      const root = typeof name === "number" ? name : Object.hasOwn(routes, name) ? routes[name] : undefined
      if (root === undefined || rendered.has(root)) continue
      rendered.add(root)
      walk(edgesOf, root, rendered, (at) => (keys[at] === "entry" ? undefined : preloadOnce(at)), true)
    }
  }
  const walkPrefetch = (early: readonly string[]): void => {
    const { graph } = loaded!
    for (const specifier of early) {
      const at = positionIn(loaded!, specifier)
      if (at !== undefined && String(at) in graph.dynamic && !scanned.has(at)) requested.add(at)
    }
    const roots = [...requested]
    requested.clear()
    for (const root of roots) {
      scanned.add(root)
      for (const target of graph.dynamic[String(root)] ?? []) {
        if (!prefetched.has(target)) {
          prefetched.add(target)
          append(target, "prefetch")
        }
        walk(staticEdges, target, prefetched, (dependency) => append(dependency, "prefetch"))
      }
    }
  }
  const whenLoaded = (run: () => void): void => {
    if (loaded) return run()
    if (attempts >= GRAPH_ATTEMPTS && !loading) return
    loadGraph().then(run, () => {})
  }
  const preload = (specifier: string, withRoot = false): void => {
    if (typeof document === "undefined") return
    whenLoaded(() => walkPreload(specifier, withRoot))
  }
  const globals = globalThis as Record<string, unknown>
  globals[appGlobal("_preload")] = preload
  globals[appGlobal("_import")] = (specifier: string): Promise<unknown> => {
    if (loaded || !(mapped(specifier) || tableURL(specifier) !== undefined)) preload(specifier)
    else importedEarly.add(specifier)
    return observeLazyImport(importChunk(specifier))
  }
  globals[appGlobal("_prefetch")] = () => {
    if (typeof document === "undefined") return
    const early = [...importedEarly]
    importedEarly.clear()
    whenLoaded(() => walkPrefetch(early))
  }
  globals[appGlobal("_render")] = (names: string[]) => {
    if (!render || typeof document === "undefined") return
    whenLoaded(() => walkRender(names))
  }
}

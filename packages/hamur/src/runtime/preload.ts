import { observeLazyImport } from "../app/lazy-chunk.ts"
import { setAssetAttributes, type CrossOrigin } from "../shared/csp.ts"
import { appGlobal, chunkPrefix, cssPrefix, scopedApp } from "../shared/app-id.ts"

declare global {
  var __hamur_preload: ((specifier: string) => void) | undefined
  var __hamur_import: (<T>(promise: Promise<T>, specifier: string) => Promise<T>) | undefined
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

/** The CSS URL that the import map names `#<appId>-css/<key>` (`app`, `root`, `layout/<name>`, `route/<name>`, `error/<name>`, `template/<name>`, `pending/<name>`). */
export function cssURL(key: string): string | undefined {
  if (typeof document === "undefined") return undefined
  return importMap().imports[`${cssPrefix()}${key}`]
}

/** The `integrity` the import map lists for `url`, one of the build's files; `undefined` for any other URL. */
export function integrityOf(url: string): string | undefined {
  return typeof document === "undefined" ? undefined : importMap().integrity[url]
}

/** The chunk graph the build writes as a client file of its own; positions index `keys`. */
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
}

/** A failed import of the chunk graph is tried again at a later call, up to this many imports in all. */
const GRAPH_ATTEMPTS = 2

/**
 * `__<appId>_preload(specifier)` adds a `modulepreload` link for each chunk in the specifier's static closure, dependencies first, each
 * once per document; `__<appId>_import(promise, specifier)` preloads the same way and reports a chunk error of `promise`. Both, and
 * `__<appId>_prefetch`, import the chunk graph `graph` at their first call and keep their calls, in order, until it is there; when the
 * import fails the kept calls are dropped. `__<appId>_render(names)` adds a `modulepreload` link for each chunk the named routes reach
 * through static and render imports, when `render` says the build wrote render imports.
 */
export function installPreload(
  graph: string,
  crossOrigin: CrossOrigin | false = false,
  load: (specifier: string) => Promise<{ default: ChunkGraph }> = (specifier) => import(/* @hamur-ignore */ specifier),
  render = false,
): void {
  const prefix = chunkPrefix()
  const handled = new Set<number>()
  const requested = new Set<number>()
  const scanned = new Set<number>()
  const prefetched = new Set<number>()
  const walkedRoots = new Set<number>()
  const rendered = new Set<number>()
  let nonce: string | null | undefined
  let loaded: { graph: ChunkGraph; index: Map<string, number> } | undefined
  let loading = false
  let attempts = 0
  const queued: Array<() => void> = []
  map = undefined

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
    const url = importMap().imports[`${prefix}${loaded!.graph.keys[at]}`]
    if (!url) return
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
  const walkPreload = (specifier: string): void => {
    const { graph, index } = loaded!
    const at = specifier.startsWith(prefix) ? index.get(specifier.slice(prefix.length)) : undefined
    if (at === undefined) return
    if (String(at) in graph.dynamic && !scanned.has(at)) requested.add(at)
    if (walkedRoots.has(at)) return
    walkedRoots.add(at)
    readNonce()
    // A cycle can lead back to a root walked before, so `handled` is no bound for the walk.
    walk(staticEdges, at, new Set(), preloadOnce)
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
  const walkPrefetch = (): void => {
    const { graph } = loaded!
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
  const later = (call: () => void): void => {
    if (attempts >= GRAPH_ATTEMPTS && !loading) return
    queued.push(call)
    if (loading) return
    loading = true
    attempts++
    load(graph).then(
      (module) => {
        const value = module.default
        loaded = { graph: value, index: new Map(value.keys.map((key, at) => [key, at])) }
        for (const run of queued.splice(0)) run()
      },
      () => {
        loading = false
        queued.length = 0
      },
    )
  }
  const preload = (specifier: string): void => {
    if (typeof document === "undefined") return
    if (loaded) return walkPreload(specifier)
    later(() => walkPreload(specifier))
  }
  const globals = globalThis as Record<string, unknown>
  globals[appGlobal("_preload")] = preload
  globals[appGlobal("_import")] = <T>(promise: Promise<T>, specifier: string): Promise<T> => {
    preload(specifier)
    return observeLazyImport(promise)
  }
  globals[appGlobal("_prefetch")] = () => {
    if (typeof document === "undefined") return
    if (loaded) return walkPrefetch()
    later(walkPrefetch)
  }
  globals[appGlobal("_render")] = (names: string[]) => {
    if (!render || typeof document === "undefined") return
    if (loaded) return walkRender(names)
    later(() => walkRender(names))
  }
}

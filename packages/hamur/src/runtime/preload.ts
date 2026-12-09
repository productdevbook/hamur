import { observeLazyImport } from "../app/lazy-chunk.ts"
import { setAssetAttributes, type CrossOrigin } from "../shared/csp.ts"
import { appGlobal, chunkPrefix, cssPrefix, scopedApp } from "../shared/app-id.ts"

declare global {
  var __hamur_preload: ((specifier: string) => void) | undefined
  var __hamur_import: (<T>(promise: Promise<T>, specifier: string) => Promise<T>) | undefined
  var __hamur_prefetch: (() => void) | undefined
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
  /** Each chunk's `<key>`, the part of its specifier after `#<appId>-chunk/`, sorted; the entry is not listed. */
  keys: string[]
  /** By position: the positions of the chunks it imports with a static import, direct imports only. */
  imports: number[][]
  /** By position, as a string: the positions of the chunks it imports with `import()`; a chunk with none is left out. */
  dynamic: Record<string, number[]>
}

/**
 * `__<appId>_preload(specifier)` adds a `modulepreload` link for each chunk in the specifier's static closure, dependencies first, each
 * once per document; `__<appId>_import(promise, specifier)` preloads the same way and reports a chunk error of `promise`. Both, and
 * `__<appId>_prefetch`, import the chunk graph `graph` at their first call and keep what they were asked until it is there.
 */
export function installPreload(
  graph: string,
  crossOrigin: CrossOrigin | false = false,
  load: (specifier: string) => Promise<{ default: ChunkGraph }> = (specifier) => import(/* @hamur-ignore */ specifier),
): void {
  const prefix = chunkPrefix()
  const handled = new Set<number>()
  const requested = new Set<number>()
  const scanned = new Set<number>()
  const prefetched = new Set<number>()
  let nonce: string | null | undefined
  let loaded: { graph: ChunkGraph; index: Map<string, number> } | undefined
  let loading = false
  const queued: string[] = []
  let prefetchQueued = false
  map = undefined

  /** Calls `add` for each chunk `root` reaches through static imports and `seen` lacks, dependencies first, and adds it to `seen`. */
  const walk = (imports: number[][], root: number, seen: Set<number>, add: (at: number) => void): void => {
    const stack: Array<[number, number]> = [[root, 0]]
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const [at, next] = top
      const edges = imports[at] ?? []
      if (next < edges.length) {
        top[1]++
        const to = edges[next]!
        if (to === root || seen.has(to)) continue
        seen.add(to)
        stack.push([to, 0])
      } else {
        stack.pop()
        if (at !== root) add(at)
      }
    }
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
    nonce ??= document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce || null
    walk(graph.imports, at, handled, (dependency) => append(dependency, "modulepreload"))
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
        walk(graph.imports, target, prefetched, (dependency) => append(dependency, "prefetch"))
      }
    }
  }
  const start = (): void => {
    if (loading) return
    loading = true
    load(graph).then(
      (module) => {
        const value = module.default
        loaded = { graph: value, index: new Map(value.keys.map((key, at) => [key, at])) }
        for (const specifier of queued.splice(0)) walkPreload(specifier)
        if (prefetchQueued) {
          prefetchQueued = false
          walkPrefetch()
        }
      },
      () => {
        loading = false
      },
    )
  }
  const preload = (specifier: string): void => {
    if (typeof document === "undefined") return
    if (loaded) return walkPreload(specifier)
    queued.push(specifier)
    start()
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
    prefetchQueued = true
    start()
  }
}

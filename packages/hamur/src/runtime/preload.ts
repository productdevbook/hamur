import { observeLazyImport } from "../app/lazy-chunk.ts"
import { setAssetAttributes, type CrossOrigin } from "../shared/csp.ts"
import { appGlobal, cssPrefix, scopedApp } from "../shared/app-id.ts"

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

/** `__<appId>_import(promise, specifier)` preloads like `__<appId>_preload` and reports a chunk error of `promise`; `__<appId>_preload(specifier)` adds a `modulepreload` link for each chunk in the specifier's static closure. */
export function installPreload(
  graph: Record<string, string[]>,
  crossOrigin: CrossOrigin | false = false,
  dynamic: Record<string, string[]> = {},
): void {
  const handled = new Set<string>()
  const requested = new Set<string>()
  const scanned = new Set<string>()
  const prefetched = new Set<string>()
  let nonce: string | null | undefined
  map = undefined
  const preload = (specifier: string): void => {
    if (typeof document === "undefined") return
    if (specifier in dynamic && !scanned.has(specifier)) requested.add(specifier)
    nonce ??= document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce || null
    for (const dependency of graph[specifier] ?? []) {
      if (handled.has(dependency)) continue
      handled.add(dependency)
      const url = importMap().imports[dependency]
      if (!url) continue
      const links = document.querySelectorAll('link[rel="modulepreload"]')
      if (Array.from(links).some((link) => link.getAttribute("href") === url)) continue
      const link = document.createElement("link")
      link.rel = "modulepreload"
      link.href = url
      const integrity = integrityOf(url)
      setAssetAttributes(link, { crossOrigin, ...(integrity ? { integrity } : {}), ...(nonce ? { nonce } : {}) })
      document.head.append(link)
    }
  }
  const globals = globalThis as Record<string, unknown>
  globals[appGlobal("_preload")] = preload
  globals[appGlobal("_import")] = <T>(promise: Promise<T>, specifier: string): Promise<T> => {
    preload(specifier)
    return observeLazyImport(promise)
  }
  globals[appGlobal("_prefetch")] = () => {
    if (typeof document === "undefined") return
    const roots = [...requested]
    requested.clear()
    for (const root of roots) {
      scanned.add(root)
      for (const target of dynamic[root] ?? []) {
        for (const dependency of [target, ...(graph[target] ?? [])]) {
          if (prefetched.has(dependency)) continue
          prefetched.add(dependency)
          const url = importMap().imports[dependency]
          if (!url) continue
          const links = document.querySelectorAll('link[rel="modulepreload"], link[rel="prefetch"]')
          if (Array.from(links).some((link) => link.getAttribute("href") === url)) continue
          const link = document.createElement("link")
          link.rel = "prefetch"
          link.href = url
          if (crossOrigin) link.setAttribute("crossorigin", crossOrigin)
          document.head.append(link)
        }
      }
    }
  }
}

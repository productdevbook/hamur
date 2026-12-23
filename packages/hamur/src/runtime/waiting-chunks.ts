import { chunkPrefix } from "../shared/app-id.ts"
import { cspNonce, setAssetAttributes } from "../shared/csp.ts"
import { waitingChunks } from "./chunk-table.ts"
import { importMap } from "./import-map.ts"

/**
 * Adds a `modulepreload` link for each file chunk `specifier` imports statically, all at once, as the directive of an island that waited
 * loads it; none for a file that has one. Returns the keys of the chunks whose part of the chunk graph its first `import()`s read.
 */
export function preloadWaiting(specifier: string): readonly string[] {
  const waiting = waitingChunks()
  const prefix = chunkPrefix()
  const key = specifier.slice(prefix.length)
  if (!waiting || !specifier.startsWith(prefix)) return []
  const { keys, of, loads = {}, crossOrigin = false } = waiting
  if (Object.hasOwn(of, key)) {
    const { imports, integrity } = importMap()
    const linked = new Set(
      Array.from(document.querySelectorAll('link[rel="modulepreload"]'), (link) => link.getAttribute("href")),
    )
    const nonce = cspNonce()
    for (const at of of[key]!) {
      const url = imports[`${prefix}${keys[at]}`]
      if (url === undefined || linked.has(url)) continue
      linked.add(url)
      const link = document.createElement("link")
      link.rel = "modulepreload"
      link.href = url
      const digest = integrity[url]
      setAssetAttributes(link, { crossOrigin, ...(digest ? { integrity: digest } : {}), ...(nonce ? { nonce } : {}) })
      document.head.append(link)
    }
  }
  return Object.hasOwn(loads, key) ? loads[key]! : []
}

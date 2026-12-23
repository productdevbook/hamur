import { chunkPrefix } from "../shared/app-id.ts"
import { waitingChunks } from "./chunk-table.ts"

// A page with a waiting island loads this file at its start, so it takes nothing from a module that page does not have already.

/** The document's import maps, the first to name a key winning. */
function importMap(): { imports: Record<string, string>; integrity: Record<string, string> } {
  const map = { imports: {}, integrity: {} }
  for (const script of Array.from(document.querySelectorAll('script[type="importmap"]')).reverse()) {
    try {
      const { imports, integrity } = JSON.parse(script.textContent) as Partial<typeof map>
      Object.assign(map.imports, imports)
      Object.assign(map.integrity, integrity)
    } catch {
      continue
    }
  }
  return map
}

/**
 * Adds a `modulepreload` link for each file chunk `specifier` imports statically, all at once, as the directive of an island that waited
 * loads it; none for a file that has one. Returns the keys of the chunks whose part of the chunk graph its first `import()`s read.
 */
export function preloadWaiting(specifier: string): readonly string[] {
  const waiting = waitingChunks()
  const prefix = chunkPrefix()
  const key = specifier.slice(prefix.length)
  if (!waiting || !specifier.startsWith(prefix)) return []
  const { keys, of, loads = {}, crossOrigin } = waiting
  if (Object.hasOwn(of, key)) {
    const { imports, integrity } = importMap()
    const linked = new Set(
      Array.from(document.querySelectorAll('link[rel="modulepreload"]'), (link) => link.getAttribute("href")),
    )
    // The browser empties the parsed attribute and keeps `.nonce`.
    const nonce = document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce
    for (const at of of[key]!) {
      const url = imports[`${prefix}${keys[at]}`]
      if (url === undefined || linked.has(url)) continue
      linked.add(url)
      const link = document.createElement("link")
      link.rel = "modulepreload"
      link.href = url
      if (nonce) link.nonce = nonce
      if (integrity[url]) link.integrity = integrity[url]
      if (crossOrigin) link.setAttribute("crossorigin", crossOrigin)
      document.head.append(link)
    }
  }
  return Object.hasOwn(loads, key) ? loads[key]! : []
}

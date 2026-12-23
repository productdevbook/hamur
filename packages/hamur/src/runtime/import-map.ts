import { scopedApp } from "../shared/app-id.ts"

export interface ImportMap {
  imports: Record<string, string>
  integrity: Record<string, string>
}

let map: ImportMap | undefined

/** The document's import map; apps sharing a page each write one, merged as the browser merges them, the first to name a key winning. */
export function importMap(): ImportMap {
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

/** Reads the document again at the next call. */
export function resetImportMap(): void {
  map = undefined
}

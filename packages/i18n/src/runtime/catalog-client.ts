/// <reference path="../env.d.ts" />
import { syntax } from "#hamur/i18n/options"
import { catalogURL, type CatalogFrom } from "./catalog-loader.ts"
import { interpretCatalog, parseCatalog } from "./interpret.ts"
import { messageStore } from "./messages.ts"

const loading = new Map<string, Promise<undefined>>()

async function fetchCatalog(code: string, from: CatalogFrom): Promise<undefined> {
  try {
    const response = await fetch(catalogURL(from.baseURL, code, from.version))
    if (!response.ok) throw new Error(String(response.status))
    messageStore.setRemote(code, interpretCatalog(parseCatalog(await response.json(), syntax).parsed, syntax))
  } catch {
    loading.delete(code)
  }
  return undefined
}

/** `GET <baseURL>_hamur/i18n/<code>` once per document and code (the head preloads it), in `messageStore` before the render. */
export function loadCatalog(code: string, from: CatalogFrom): Promise<undefined> {
  let pending = loading.get(code)
  if (!pending) {
    pending = fetchCatalog(code, from)
    loading.set(code, pending)
  }
  return pending
}

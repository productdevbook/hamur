import type { HamurEvent } from "hamur/server"

/** What `loadCatalog` of the server or the client module needs: the request on the server, `app.baseURL` in the browser. */
export interface CatalogFrom {
  event?: HamurEvent | undefined
  baseURL: string
  /** In the browser, the version the server rendered with (`app.modulePayload.i18nCatalog`). */
  version?: string | undefined
}

/** Loads the run-time catalog of `code` into `messageStore`; the server's answers the version it holds. */
export type CatalogLoader = (code: string, from: CatalogFrom) => Promise<string | undefined>

/** The preload and fetch URL; `?v=` names the catalog the server rendered with, so the browser never reuses another. */
export const catalogURL = (baseURL: string, code: string, version: string | undefined): string =>
  baseURL +
  "_hamur/i18n/" +
  encodeURIComponent(code) +
  (version === undefined ? "" : "?v=" + encodeURIComponent(version))

let serverLoader: CatalogLoader | undefined

/** The server's loader, which the module's door installs on its first request when `i18n.catalog` is set. */
export const serverCatalog = (): CatalogLoader | undefined => serverLoader

export function installServerCatalog(loader: CatalogLoader): void {
  serverLoader = loader
}

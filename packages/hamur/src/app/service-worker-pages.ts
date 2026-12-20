import { createRouter, DuplicateRouteError } from "../router/index.ts"
import { stripBase } from "../shared/strip-base.ts"
import { clientPathReason, createPageProbe, hasRedirectRule, type ClientPaths } from "./client-paths.ts"
import type { LazyRoute, RouteTable } from "./routes.ts"

/** What the worker knows of the app's addresses: the pages' route patterns and what the server answers that is not a page. */
export interface PageAddresses {
  pages: readonly string[]
  paths: ClientPaths
  /** `app.caseSensitive`. */
  caseSensitive: boolean
}

/** Whether a page of the app may answer `url`, as the navigator decides for a link to it; a page's address may end in `.html`. */
export function createPageTest({ pages, paths, caseSensitive }: PageAddresses, baseURL: string): (url: URL) => boolean {
  const router = createRouter<LazyRoute>({ caseSensitive })
  for (const path of pages) {
    try {
      router.insert(path, { name: path, path, children: [], component: async () => ({}) })
    } catch (error) {
      if (!(error instanceof DuplicateRouteError)) throw error
    }
  }
  const table: RouteTable = {
    match(pathname) {
      const path = stripBase(pathname, baseURL)
      const found = path === undefined ? undefined : router.match(path)
      return found && { chain: [found.data], params: found.params, path: path! }
    },
  }
  const probe = createPageProbe(table, paths, baseURL)
  return (url) => {
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined || hasRedirectRule(path, paths, url)) return false
    const reason = clientPathReason(path, paths, probe)
    return reason === undefined || (reason === "extension" && path.endsWith(".html"))
  }
}

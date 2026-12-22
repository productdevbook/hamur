import { compileRules } from "./path-rules.ts"
import { createRouter, DuplicateRouteError } from "../router/index.ts"
import { stripBase } from "../shared/strip-base.ts"
import {
  clientPathReason,
  createPageProbe,
  hasRedirectRule,
  pathsCaseSensitive,
  type ClientPaths,
  type PageProbe,
} from "./client-paths.ts"
import type { LazyRoute, RouteTable } from "./routes.ts"

/** What the worker knows of the app's addresses: the pages' route patterns and what the server answers that is not a page. */
export interface PageAddresses {
  pages: readonly string[]
  paths: ClientPaths
}

/** A page probe over route patterns alone, for a path below `baseURL`. */
export function createPatternProbe({ pages, paths }: PageAddresses, baseURL: string): PageProbe {
  const router = createRouter<LazyRoute>({ caseSensitive: pathsCaseSensitive(paths) })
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
  return createPageProbe(table, paths, baseURL)
}

/** Whether a page of the app may answer `url`, as the navigator decides for a link to it; a page's address may end in `.html`. */
export function createPageTest(addresses: PageAddresses, baseURL: string): (url: URL) => boolean {
  const paths = { ...addresses.paths, compileRules }
  const probe = createPatternProbe(addresses, baseURL)
  return (url) => {
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined || hasRedirectRule(path, paths, url)) return false
    const reason = clientPathReason(path, paths, probe)
    return reason === undefined || (reason === "extension" && path.endsWith(".html"))
  }
}

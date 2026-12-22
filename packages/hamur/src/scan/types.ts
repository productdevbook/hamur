import type { KnownMeta, ReadRecord, ReadWait } from "../shared/page-reads.ts"
import type { RouteRule } from "../shared/route-rules.ts"

export interface RouteRecord {
  name: string
  path: string
  file: string
  /** The page's `x.load.ts`. */
  loader?: string
  hasLoader?: boolean
  /** Set only by a record built by hand. */
  /** The query keys the `loader` file's `searchKeys` export names. */
  searchKeys?: string[]
  sharedLoader?: boolean
  /** The page or its `x.load.ts` exports `entries`, the param sets the prerender writes. */
  entries?: true
  /** `meta.dynamicParams: false`, or `export const dynamicParams = false` in the load file, beside `entries`; only the listed param sets exist. */
  fixedParams?: true
  /**
   * On a record with `fixedParams`, what its page and load files add to the 404 of a param `entries` did not list, one reason each;
   * empty when they add nothing, so the record can leave the server bundle while a not-found component answers that 404.
   */
  refusalNeeds?: string[]
  /** The loader file exports `blocking = false`; the route renders without waiting for its data. */
  blocking?: false
  /** The nearest route boundary covering this route, absolute. */
  error?: string
  /** The `_template` of the folder holding this page, absolute. */
  template?: string
  /** The `_meta` files of the folders below the parent record's folder down to this record's own, outermost first, absolute. */
  folderConfig?: string[]
  /** The nearest not-found component covering this route, absolute. */
  notFound?: string
  /** On a parent page, the nearest not-found component covering its children, which `app.notFoundMode: "fuzzy"` renders in its `Outlet`. */
  outletNotFound?: string
  /** The nearest pending component covering this route, absolute. */
  pending?: string
  /** A `(group).<ext>` record, a pathless layout that is matched only through its children. */
  pathless?: true
  /** The group folders of the page file, without parentheses, outermost first. */
  groups?: string[]
  /** `meta.parents` of the page: `false`, and the record sits among the roots, without its parent pages and group layouts, or the name of the last parent kept, under which it sits. */
  parents?: false | string
  /** Param name → matcher name, for `[id=integer]`; the pattern stays `/items/:id`. */
  matchers?: Record<string, string>
  /** Params that only `param()` in the `reads` of this record, its children, its slots and its layout sees; a param of the path with the same name wins. A module sets them on the records it copies or adds. */
  readParams?: Record<string, string>
  /** `meta.alias`, extra paths that serve this record under its one name. */
  aliases?: string[]
  /** `meta.redirect`, which becomes a route rule under this record's path and aliases. */
  redirect?: { to: string; status: 301 | 302 | 303 | 307 | 308 }
  /** `meta.rules`, a route rule under this record's path and aliases. */
  rules?: RouteRule
  /** `meta.serverOnly: true`; the page's code is left out of the client build. */
  serverOnly?: true
  /** The literal `meta.hydrate`; the pages below take it, and `app.hydrate` is the default. */
  hydrate?: "full" | "islands"
  /** Set by the build after the scan and `app/routes.ts`: a URL this record matches answers an island page. */
  islands?: true
  /** `meta.title` of the page file, set only when it is a string literal; read at build without loading the page. */
  title?: string
  /** The `@<slot>/` folders in the folder of this page, by slot name. */
  slots?: Record<string, RouteSlot>
  /** The page's `reads` by name, set by the build after `pages:extend` and `app/routes.ts`, as `waits` and `known` are. */
  reads?: Record<string, ReadRecord>
  /** What of the page file and its folder configs a read waits for; set only where a page or layout on screen with it may have reads. */
  waits?: ReadWait[]
  /** The literal `layout`, `staleTime` and `gcTime` of the page and its folder configs, `layout: null` for one that is not literal; set where `waits` is. */
  known?: KnownMeta
  /** Set on an intercepting record, whose `path` is the path it intercepts. */
  intercept?: "." | ".." | "..."
  children: RouteRecord[]
}

/** A slot of a page, matched against the same URL as the page's chain. */
export interface RouteSlot {
  /** The slot's pages, with their full paths below the owner's. */
  routes: RouteRecord[]
  /** `default.<ext>`, absolute: what the slot renders for a URL it has no page for. */
  default?: string
  /** Its intercepting routes. */
  intercepts: RouteRecord[]
}

/** An `app/params/<name>.ts` file; `file` is absolute. */
export interface ParamMatcherEntry {
  name: string
  file: string
}

export interface Layout {
  name: string
  file: string
  /** `app/layouts/<name>.load.ts`. */
  loader?: string
  sharedLoader?: boolean
  /** The `searchKeys` of the loader file. */
  searchKeys?: string[]
  /** The loader file exports `blocking = false`. */
  blocking?: false
  /** The layout file's `reads` by name, set by the build. */
  reads?: Record<string, ReadRecord>
}

/** `app/documents/<name>.html`, its text already checked for the head and body markers. */
export interface DocumentFile {
  name: string
  file: string
  source: string
}

/** A module's route middleware for every route, from the kit's `addRouteMiddleware({ path, global: true })`. */
export interface MiddlewareEntry {
  path: string
  /** Its text says `{ readsWait: false }`: the reads of a page may start before it. */
  readsWait?: false
}

export interface AppPlugin {
  src: string
  mode?: "client" | "server" | "all"
  /** The `app.modulePayload` keys the plugin reads in the browser: an island page's payload carries only its plugins' keys. */
  payload?: string[]
  /** How an island reads the plugin (`addAppPlugin`); absent, the plugin runs on every island page. */
  islands?: { files: string[]; links: boolean }
}

export interface ToolEntry {
  name: string
  path: string
}

/** A page whose module exports `tools`; `names` are the string-literal `name`s the scan read from the array. */
export interface PageToolEntry {
  route: string
  file: string
  names: string[]
}

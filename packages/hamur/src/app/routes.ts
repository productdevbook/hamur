import {
  APP_ROOT_ID,
  type RenderEntry,
  type RenderTree,
  type ResolvedRoute,
  type RouteMatch,
} from "../adapter/types.ts"
import { createRouter, expandOptional, paramNames } from "../router/index.ts"
import { deciding } from "./deciding.ts"
import { inMatcherOrder, matchersOf } from "./params.ts"
import {
  createError,
  isHamurError,
  toPageError,
  type HamurError,
  type ClearErrorOptions,
  type ErrorPageProps,
} from "./error.ts"
import { isRedirect } from "./redirect.ts"
import { toRecord } from "../shared/entries.ts"
import { customSearchCodec, defaultSearchCodec, searchOf } from "./search-codec.ts"
import { stripBase } from "../shared/url.ts"
import type { LoaderModule } from "./loader.ts"
import { loadChunk, peekChunk } from "./chunk.ts"
import { logClient } from "./client-log.ts"
import { locationHref, type RouteLocation } from "./location.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { withoutFormKey } from "./form.ts"
import type { HeadInput } from "./head.ts"
import type { AppRule } from "../shared/route-rules.ts"
import { isListed, type FixedParams } from "../shared/fixed-params.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_W2014 } from "../shared/diagnostics/server/HAMUR_W2014.ts"
import { HAMUR_E3060 } from "../shared/diagnostics/client/HAMUR_E3060.ts"
import { HAMUR_E3061 } from "../shared/diagnostics/client/HAMUR_E3061.ts"
import { HAMUR_E3062 } from "../shared/diagnostics/client/HAMUR_E3062.ts"
import { HAMUR_E3063 } from "../shared/diagnostics/client/HAMUR_E3063.ts"
import { FILE_ONLY } from "../shared/file-only.ts"
import type { KnownMeta, ReadRecord, ReadWait } from "../shared/page-reads.ts"

export interface LazyRoute {
  name: string
  path: string
  /** The page file, absolute on the server target and relative to `rootDir` on the client; names the page in errors. */
  file?: string
  /** Absolute `x.load.ts`; server target only. */
  loaderFile?: string
  component: () => Promise<PageModule>
  /** The Open Graph and Twitter image tags the build found for this page, pushed in the `"files"` layer. */
  files?: HeadInput
  loader?: () => Promise<LoaderModule>
  hasLoader?: boolean
  /** Server target only: the handler the page names in `entries`, which the build asks for the page's paths; the deployed bundle may leave it out. */
  entriesHandler?: () => Promise<(input?: { parent: Record<string, unknown> }) => Promise<unknown>>
  /** `hamur dev` client only: the page's `x.load.ts`, else the page file, relative to `rootDir`; the `meta.instant` warning names it. */
  loadFile?: string
  /** Server target only: what a document the server does not render (`ssr: false`) reads of the route's `meta`, its folder configs' included, without loading their modules. */
  shellMeta?: ResolvedRoute["meta"]
  /** The deployed server bundle holds no code of this page, only its prerendered file answers. */
  fileOnly?: true
  /** Set only by a record built by hand. */
  /** The query keys the route's loader reads; its `ctx.query`, `ctx.url.search` and `ctx.search` hold only these. */
  searchKeys?: readonly string[]
  /** The page's `x.load.ts`; such a route also has `hasLoader` (client) or `loader` (server). */
  sharedLoader?: () => Promise<LoaderModule>
  /** The nearest route boundary covering this route. */
  error?: () => Promise<LayoutModule>
  /** The `_template` of the folder holding the page file, and that folder (`/t`, `/` for the root). */
  template?: () => Promise<LayoutModule>
  templateFolder?: string
  /** The nearest not-found component covering this route. */
  notFound?: () => Promise<LayoutModule>
  /** On a parent page, the not-found component covering its children, which `app.notFoundMode: "fuzzy"` renders in its `Outlet`. */
  outletNotFound?: () => Promise<LayoutModule>
  /** The nearest pending component covering this route; the server renders it in the place of a data-only page. */
  pending?: () => Promise<LayoutModule>
  /** The `_meta` files of the folders this route's page sits in below its parent page's folder, outermost first. */
  folderConfig?: Array<() => Promise<FolderConfigModule>>
  /** The file of each `folderConfig` entry, relative to `rootDir`; a root `_meta.ts` among them runs as a step for every route. */
  folderConfigFiles?: readonly string[]
  /** A `(group).<ext>` page, matched only through its children. */
  pathless?: true
  /** The group folders of the page file, without parentheses. */
  groups?: readonly string[]
  /** The page's `meta.parents`, `false` or the name of the last parent kept, as the scanner read it; `loadModules` fails when the module's `meta` says otherwise. */
  parents?: false | string
  /** Param name → matcher name, as `#hamur/params` registers them. */
  matchers?: Readonly<Record<string, string>>
  /** Params only `param()` in `reads` sees, below those of the path. */
  readParams?: Readonly<Record<string, string>>
  /** The page's `meta.alias`, more patterns that match this route. */
  aliases?: readonly string[]
  /** `hamur dev` only; the `path`, `alias`, `redirect`, `rules`, `serverOnly` and `hydrate` the build read from the page's source, which `loadModules` compares with the module's own `meta`. */
  read?: {
    path?: string
    alias?: readonly string[]
    redirect?: { to: string; status: number }
    rules?: Record<string, unknown>
    serverOnly?: true
    hydrate?: "full" | "islands"
    dynamicParams?: boolean
  }
  /** A server-only page; its module is the adapter's wrapper, and a navigation takes its markup from its document. */
  serverOnly?: true
  /** An island page; its document hydrates only its islands, and a navigation to it loads that document. */
  islands?: true
  /** Only the param sets of the page's `entries` exist (`dynamicParams: false`); the client build sets it, the navigator reads the param sets of such a route from their file. `"document"`: an access rule may cover the page, so no file names its sets and the server answers each by a document. */
  fixedParams?: true | "document"
  /** The page's slots by name, matched against the URL of a chain that holds the page. */
  slots?: Readonly<Record<string, LazySlot>>
  /** The page's reads by name, as the build read them; none on the client target for a server-only or an island page. */
  reads?: Readonly<Record<string, ReadRecord>>
  /** What of the page file and its folder configs a read waits for. */
  waits?: readonly ReadWait[]
  /** The literal `layout`, `staleTime` and `gcTime` of the page and its folder configs. */
  known?: KnownMeta
  /** Server target only: the handler each read calls, by the name of the read; none for a function of `app/`. */
  readHandlers?: Readonly<Record<string, () => Promise<unknown>>>
  /** Set on an intercepting route; `path` is the path it intercepts. */
  intercept?: "." | ".." | "..."
  children: LazyRoute[]
}

/** A slot's pages, with their full paths, its `default.<ext>` and, on the client target, its intercepting routes. */
export interface LazySlot {
  routes: LazyRoute[]
  default?: () => Promise<LayoutModule>
  intercepts?: LazyRoute[]
}

/** What slot `name` of the chain's route at `owner` matched; no `match` when it has no page for the URL. */
export interface SlotMatch {
  owner: number
  name: string
  match?: TableMatch
}

export interface PageModule {
  default?: unknown
  meta?: ResolvedRoute["meta"]
  /** The page's search schema. */
  search?: StandardSchemaV1
  /** The search keys every link built from this route or its children carries unless the target sets them. */
  searchRetain?: readonly string[]
  shouldRefresh?: (args: ShouldRefreshArgs) => boolean
  /** Client only, after the commit of a navigation that put this route in the chain. */
  onEnter?: (route: ResolvedRoute) => unknown
  /** Client only, after the commit of a navigation that kept this route with new own params or a new query. */
  onStay?: (route: ResolvedRoute) => unknown
  /** Client only, after the commit of a navigation that took this route out of the chain, with the route it had. */
  onLeave?: (route: ResolvedRoute) => unknown
  /** Written by the build for a Markdown or MDX page. */
  markdownPage?: RenderEntry["markdownPage"]
}

/** What a page's `shouldRefresh` export gets for `refresh()` and on a navigation. */
export interface ShouldRefreshArgs {
  currentUrl: URL
  nextUrl: URL
  defaultShouldRefresh: boolean
}

export interface FolderConfigModule {
  meta?: ResolvedRoute["meta"]
}

export interface LayoutModule {
  default?: unknown
}

/** The lazy import of a layout, with what the build read of its `reads`. */
export interface LayoutLoader {
  (): Promise<LayoutModule>
  reads?: Readonly<Record<string, ReadRecord>>
  /** Server target only: the handler each read calls, by the name of the read. */
  readHandlers?: Readonly<Record<string, () => Promise<unknown>>>
}

export type LayoutMap = Record<string, LayoutLoader>

/** `#hamur/app-root`: the lazy `app/app.<ext>` module, absent when the app has none. */
export type AppRootLoader = () => Promise<LayoutModule>

export interface ResolvedLayout {
  name: string
  component: unknown
  reads?: LayoutLoader["reads"]
  /** The props of `meta.layout`'s object form or of `setPageLayout`. */
  props?: Record<string, unknown>
}

export interface TableMatch {
  chain: LazyRoute[]
  params: Record<string, string | string[]>
  /** The `readParams` of its records, without those `params` may have. */
  added?: Record<string, string>
  path: string
  /** The route rules' `appLayout`, `scripts` and `noindex` for `path`. */
  rule?: AppRule
  /** One per slot of each route of `chain`, outermost owner first; absent when the chain has none. */
  slots?: SlotMatch[]
  /** The alias of the page that matched, when its own path did not. */
  alias?: string
  /** Under `app.caseSensitive: false`, `path` with the static text lower-cased, when the request had a capital there. */
  canonical?: string
}

/** `app.caseSensitive` and `app.trailingSlash: "strict"`. */
export interface RouteMatching {
  caseSensitive: boolean
  strict: boolean
}

let matching: RouteMatching = { caseSensitive: true, strict: false }

/** Set by `createAppHandler` and the client `start` before they build a table; every page table built after it matches so. */
export function setRouteMatching({
  caseSensitive = true,
  trailingSlash,
}: { caseSensitive?: boolean; trailingSlash?: string } = {}): void {
  matching = { caseSensitive, strict: trailingSlash === "strict" }
}

/** The route rules' `appLayout` and `scripts` of a path below `app.baseURL` (`matchAppRule` over the server's or the client path list's table). */
export type AppRuleOf = (path: string) => AppRule

export interface RouteTable {
  match(pathname: string): TableMatch | undefined
}

const trimSlash = (path: string) => path.replace(/(.)\/$/, "$1")

interface PathNode {
  path: string
  pathless?: true
  aliases?: readonly string[]
  children: PathNode[]
}

/** A parent whose index child has its path (`parent` + `parent/index`) is matched only through that child; a pathless child passes the question to its own children. */
export function hasIndexChild(route: PathNode, path = route.path): boolean {
  return route.children.some((child) =>
    child.pathless ? hasIndexChild(child, path) : trimSlash(child.path) === trimSlash(path),
  )
}

const OPTIONAL_LAST = /\/(?:\*\*)?:([A-Za-z_]\w*)\?$/

const isWithoutLast = (path: string, optional: string) =>
  OPTIONAL_LAST.test(optional) && trimSlash(optional.replace(OPTIONAL_LAST, "/")) === trimSlash(path)

/** The children of `route` that answer its path with their last param left out, those of a pathless child included. */
export function optionalChildren<T extends Omit<PathNode, "children"> & { children: T[] }>(
  route: T,
  path = route.path,
): T[] {
  return route.children.flatMap((child) =>
    child.pathless ? optionalChildren(child, path) : isWithoutLast(path, child.path) ? [child] : [],
  )
}

/** A parent whose child ends in an optional param or catch-all (`parent/[[view]]`) is matched at its path only through that child, the param left out. */
export function hasOptionalChild(route: PathNode): boolean {
  return optionalChildren(route).length > 0
}

/** Whether no request renders `route` as the innermost page: a child answers its path, and no alias of its own is left. */
export function answeredByChild(route: PathNode): boolean {
  return hasIndexChild(route) || (hasOptionalChild(route) && !route.aliases?.length)
}

function collect(routes: LazyRoute[], parents: LazyRoute[], visit: (chain: LazyRoute[]) => void): void {
  for (const route of routes) {
    const chain = [...parents, route]
    if (!route.pathless && !hasIndexChild(route)) visit(chain)
    collect(route.children, chain, visit)
  }
}

/**
 * The patterns of the page `match` renders, for a comparison with a server route's: the address asked for first, which is the
 * layout's when its optional child answers it with the param left out or the alias that matched, then the page's own.
 */
export function pagePatterns({ chain, params, alias }: Pick<TableMatch, "chain" | "params" | "alias">): string[] {
  const own = chain[chain.length - 1]!.path
  if (alias !== undefined) return [alias, own]
  let address = own
  for (const route of chain.slice(0, -1).reverse()) {
    const name = OPTIONAL_LAST.exec(address)?.[1]
    if (name === undefined || params[name]?.length) break
    if (!route.pathless && isWithoutLast(route.path, address)) address = route.path
  }
  return address === own ? [own] : [address, own]
}

const slotTables = new WeakMap<LazySlot, RouteTable>()

/** Each slot of `chain` matched against `path`, never instead of the chain. */
function matchSlots(chain: LazyRoute[], path: string): SlotMatch[] {
  return chain.flatMap((route, owner) =>
    Object.entries(route.slots ?? {}).map(([name, slot]) => {
      let table = slotTables.get(slot)
      if (!table) slotTables.set(slot, (table = createRouteTable(slot.routes)))
      const match = table.match(path)
      return { owner, name, ...(match ? { match: withAdded(match, chain.slice(0, owner + 1)) } : {}) }
    }),
  )
}

/** The slot of `chain` whose intercepting routes match `path` (base stripped), the innermost owner first. */
export interface InterceptMatch {
  owner: number
  name: string
  match: TableMatch
}

const interceptTables = new WeakMap<LazySlot, RouteTable>()

/** `page`: the chain of the page at `path`, whose `readParams` win over those of the owner. */
export function matchIntercept(chain: LazyRoute[], path: string, page: LazyRoute[] = []): InterceptMatch | undefined {
  for (let owner = chain.length - 1; owner >= 0; owner--) {
    for (const [name, slot] of Object.entries(chain[owner]!.slots ?? {})) {
      if (!slot.intercepts?.length) continue
      let table = interceptTables.get(slot)
      if (!table) interceptTables.set(slot, (table = createRouteTable(slot.intercepts)))
      const match = table.match(path)
      if (match) return { owner, name, match: withAdded(match, [...chain.slice(0, owner + 1), ...page]) }
    }
  }
  return undefined
}

/** The `readParams` of the records of `chain`, without those whose name `pattern` has. */
export function addedParams(
  chain: ReadonlyArray<{ readParams?: Readonly<Record<string, string>> }>,
  pattern: string,
): Record<string, string> | undefined {
  const set = chain.flatMap(({ readParams }) => Object.entries(readParams ?? {}))
  if (!set.length) return undefined
  const names = paramNames(pattern)
  const added = set.filter(([name]) => !names.includes(name))
  return added.length ? Object.fromEntries(added) : undefined
}

/** `match` with the `readParams` of its records and of those `above` them. */
function withAdded(match: TableMatch, above: LazyRoute[] = []): TableMatch {
  const chain = [...above, ...match.chain]
  const added = addedParams(chain, match.alias ?? chain.at(-1)!.path)
  return added ? { ...match, added } : match
}

/** Where the reads of the page of `match` take their input from, `route` being that page with its params and search. */
export const readPlace = (
  { added }: Pick<TableMatch, "added">,
  { params, search }: Pick<ResolvedRoute, "params" | "search">,
) => ({ params: added ? { ...added, ...params } : params, search })

export function createRouteTable(routes: LazyRoute[], baseURL = "/", appRule?: AppRuleOf): RouteTable {
  const router = createRouter<{ chain: LazyRoute[]; alias: string | undefined }>({
    caseSensitive: matching.caseSensitive,
  })
  const { strict } = matching
  const chains: LazyRoute[][] = []
  collect(routes, [], (chain) => chains.push(chain))
  const entries = chains.flatMap((chain) => {
    const route = chain[chain.length - 1]!
    const own = hasOptionalChild(route) ? [] : [route.path]
    return [...own, ...(route.aliases ?? [])].flatMap((pattern, index) =>
      expandOptional(pattern).map((path) => ({ path, chain, alias: index < own.length ? undefined : pattern })),
    )
  })
  for (const { path, chain, alias } of inMatcherOrder(
    entries,
    (entry) => entry.chain[entry.chain.length - 1]!.matchers,
  )) {
    router.insert(path, { chain, alias }, { matchers: matchersOf(chain[chain.length - 1]!.matchers) })
  }
  return {
    match(pathname) {
      const path = stripBase(pathname, baseURL)
      if (path === undefined || (strict && path.length > 1 && path.endsWith("/"))) return undefined
      const match = router.match(path)
      if (!match) return undefined
      const { chain, alias } = match.data
      const slots = matchSlots(chain, path)
      return withAdded({
        chain,
        params: match.params,
        path,
        ...(appRule ? { rule: appRule(path) } : {}),
        ...(slots.length ? { slots } : {}),
        ...(alias === undefined ? {} : { alias }),
        ...(match.canonical ? { canonical: match.canonical } : {}),
      })
    },
  }
}

export function queryOf(params: URLSearchParams): Record<string, string | string[]> {
  return toRecord(params)
}

const pageNames = new WeakMap<PageModule, string>()
const folderConfigs = new WeakMap<PageModule, FolderConfig[]>()

/** A loaded folder config: its `meta` and, in a generated route table, its file relative to `rootDir`. */
export interface FolderConfig {
  meta: ResolvedRoute["meta"]
  file?: string
}

/** The folder configs covering the route of `module`, outermost first. */
export function folderConfigsOf(module: PageModule): FolderConfig[] {
  return folderConfigs.get(module) ?? []
}

/** The `meta` of the folder configs covering the route of `module`, outermost first. */
export function folderMetasOf(module: PageModule): ResolvedRoute["meta"][] {
  return folderConfigsOf(module).map((config) => config.meta)
}

/** The routes of `chain` that run in the browser, unless kept. */
export function localRoutes(chain: LazyRoute[], kept: ReadonlySet<string>): Set<string> {
  return new Set(chain.filter((record) => !kept.has(record.name) && record.sharedLoader).map((record) => record.name))
}

/** The folder configs' `meta` then the page's own, the page's key winning. */
export function metaOf(module: PageModule): ResolvedRoute["meta"] {
  return Object.assign({}, ...folderMetasOf(module), module.meta)
}

/** How `loadModules` named the page of a module it loaded. */
export function pageNameOf(module: PageModule): string | undefined {
  return pageNames.get(module)
}

/** The page as the message names it: relative to the app root where the route has a file (the dev server's is absolute, so it is cut at the last `app/`). */
function pageName(route: LazyRoute): string {
  if (route.file === undefined) return `route "${route.name}" (${route.path})`
  const at = /^(?:\/|[A-Za-z]:[\\/])/.test(route.file) ? route.file.replaceAll("\\", "/").lastIndexOf("/app/") : -1
  return at === -1 ? route.file : route.file.replaceAll("\\", "/").slice(at + 1)
}

const sameJSON = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** `hamur dev`: the module's `path`, `alias`, `redirect`, `rules`, `serverOnly`, `hydrate` and `dynamicParams` must be what the build read from its source. */
function assertRead(route: LazyRoute, module: PageModule): void {
  const meta = (module.meta ?? {}) as {
    path?: unknown
    alias?: unknown
    redirect?: unknown
    rules?: unknown
    serverOnly?: unknown
    hydrate?: unknown
    dynamicParams?: unknown
  }
  const redirect = meta.redirect as { to?: unknown; status?: unknown } | string | undefined | null
  const values = {
    path: meta.path,
    alias: typeof meta.alias === "string" ? [meta.alias] : meta.alias,
    rules: meta.rules,
    serverOnly: meta.serverOnly,
    hydrate: meta.hydrate,
    dynamicParams: meta.dynamicParams,
    redirect:
      typeof redirect === "string"
        ? { to: redirect, status: 307 }
        : typeof redirect === "object" && redirect !== null
          ? { to: redirect.to, status: redirect.status ?? 307 }
          : redirect,
  }
  for (const key of ["path", "alias", "redirect", "rules", "serverOnly", "hydrate", "dynamicParams"] as const) {
    const run = values[key]
    const built = route.read![key]
    if (sameJSON(run, built)) continue
    const shown = (value: unknown) => JSON.stringify(value)
    const detail = built === undefined ? "the build read none" : `the build read ${shown(built)}`
    throw createError({
      status: 500,
      message: `meta.${key} of ${pageName(route)} is ${run === undefined ? "unset" : shown(run)} at run time but ${detail}; write it as a literal in export const meta = { … }`,
    })
  }
}

/** An `Error`, not a `HamurError`, so production masks it; `.vue` and `.svelte` pages always have a default export. */
export function loadModules(chain: LazyRoute[], retry = true): Promise<PageModule[]> {
  return Promise.all(
    chain.map(async (route) => {
      const module = await loadChunk(route.component, retry, (loaded) => {
        if (loaded.default === FILE_ONLY) return
        if (loaded.default === undefined) throw new DiagnosticError(HAMUR_E3060, { module: `page ${pageName(route)}` })
        const parents = loaded.meta?.parents
        if ((parents === true ? undefined : parents) !== route.parents) {
          throw createError({
            status: 500,
            message: `The page ${pageName(route)} sets meta.parents in a form the build cannot read; write parents as a literal key of export const meta = { … }`,
          })
        }
        if (route.read) assertRead(route, loaded)
      })
      pageNames.set(module, pageName(route))
      if (route.folderConfig?.length) {
        const configs = await Promise.all(route.folderConfig.map((load) => loadChunk(load, retry)))
        folderConfigs.set(
          module,
          configs.flatMap((config, at) => {
            if (!config.meta) return []
            const file = route.folderConfigFiles?.[at]
            return [file === undefined ? { meta: config.meta } : { meta: config.meta, file }]
          }),
        )
      }
      return module
    }),
  )
}

/** `loadModules` for a shell: each route's `shellMeta` as a module, `undefined` when a route has none. */
export function shellModules(chain: LazyRoute[]): PageModule[] | undefined {
  const modules: PageModule[] = []
  for (const route of chain) {
    if (!route.shellMeta) return undefined
    const module: PageModule = { meta: route.shellMeta }
    pageNames.set(module, pageName(route))
    modules.push(module)
  }
  return modules
}

const matches = new WeakMap<LazyRoute, WeakMap<PageModule, RouteMatch>>()

function matchOf(route: LazyRoute, module: PageModule | undefined): RouteMatch {
  if (!module)
    return {
      name: route.name,
      path: route.path,
      meta: {},
      ...(route.groups?.length ? { groups: [...route.groups] } : {}),
    }
  let byModule = matches.get(route)
  if (!byModule) matches.set(route, (byModule = new WeakMap()))
  let entry = byModule.get(module)
  if (!entry)
    byModule.set(
      module,
      (entry = {
        name: route.name,
        path: route.path,
        meta: metaOf(module),
        ...(route.groups?.length ? { groups: [...route.groups] } : {}),
        ...(module.searchRetain ? { searchRetain: module.searchRetain } : {}),
      }),
    )
  return entry
}

/** Each matched page's own `meta.head`, outermost first; the caller pushes them in the `"route"` layer. */
export function metaHeads(route: Pick<ResolvedRoute, "matched">): HeadInput[] {
  return route.matched.flatMap((entry) => (entry.meta.head ? [entry.meta.head] : []))
}

export function toResolvedRoute(raw: URL, match: TableMatch, modules: PageModule[]): ResolvedRoute {
  const url = withoutFormKey(raw)
  const query = queryOf(url.searchParams)
  const meta: ResolvedRoute["meta"] = {}
  for (const mod of modules) Object.assign(meta, metaOf(mod))
  if (match.rule?.scripts === false) meta.scripts = false
  if (meta.layout === undefined && match.rule?.appLayout !== undefined)
    meta.layout = match.rule.appLayout as ResolvedRoute["meta"]["layout"]
  return {
    name: match.chain[match.chain.length - 1]!.name,
    path: match.path,
    fullPath: `${match.path}${url.search}${url.hash}`,
    params: match.params,
    query,
    search: query,
    hash: url.hash,
    meta,
    matched: match.chain.map((route, index) => matchOf(route, modules[index])),
    groups: [...(match.chain.at(-1)!.groups ?? [])],
  }
}

function issuePath(path: ReadonlyArray<PropertyKey | StandardSchemaV1.PathSegment> | undefined): string[] {
  return (path ?? []).map((segment) => {
    const key = typeof segment === "object" && segment !== null ? segment.key : segment
    return typeof key === "symbol" ? (key.description ?? "") : String(key)
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

const own = (target: object, key: string, value: unknown) =>
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true })

/** The error of one route of the chain (its load, middleware or search schema), `index` its place in the chain. */
export interface RouteFailure {
  index: number
  error: unknown
}

/** What the route boundaries of one chain caught; `failure` is the outermost failing route. */
export interface BoundaryCatch {
  /** Keeps `error` of the route at `index` when a boundary covers that route and the error is neither a redirect nor `fatal`; false when it must reach the app error page. */
  take(index: number, error: unknown): boolean
  failure?: RouteFailure
}

/** A redirect and a `fatal` error are never caught by a route boundary; an error revived from a data answer is an `Error` with `fatal`. */
export function boundaryCatches(error: unknown): boolean {
  return (
    !isRedirect(error) &&
    !(typeof error === "object" && error !== null && (error as { fatal?: unknown }).fatal === true)
  )
}

export type BoundaryKind = "error" | "not-found"

/** Which component of `covering` shows `error`: the not-found component for a 404, else the route boundary; `undefined` when none does or the error is never caught. */
export function boundaryKind(
  covering: { error?: unknown; notFound?: unknown } | undefined,
  error: unknown,
): BoundaryKind | undefined {
  if (!covering || !boundaryCatches(error)) return undefined
  if (covering.notFound !== undefined && toPageError(error).status === 404) return "not-found"
  return covering.error === undefined ? undefined : "error"
}

/** `shown` gives the error the page shows for a throw; its status picks the component. */
export function boundaryCatch(chain: LazyRoute[], shown: (thrown: unknown) => HamurError = toPageError): BoundaryCatch {
  const caught: BoundaryCatch = {
    take(index, error) {
      if (!boundaryCatches(error) || boundaryKind(chain[index], shown(error)) === undefined) return false
      if (!caught.failure || index < caught.failure.index) caught.failure = { index, error }
      return true
    },
  }
  return caught
}

/**
 * `meta.params` then `meta.validate` of each page of the chain, parent first. `params` of the returned route
 * holds the schemas' outputs. A refusal is a 404 of the page it came from; `failed` is true when `caught` took it, and the
 * rest of the chain is then not asked.
 */
export async function resolveParams(
  route: ResolvedRoute,
  modules: PageModule[],
  caught?: BoundaryCatch,
): Promise<{ route: ResolvedRoute; failed: boolean }> {
  let current = route
  for (const [index, mod] of modules.entries()) {
    const meta = metaOf(mod) as { params?: unknown; validate?: unknown }
    if (meta.params === undefined && meta.validate === undefined) continue
    const refuse = (error: unknown) => {
      if (caught?.take(index, error)) return { route: current, failed: true }
      throw error
    }
    if (meta.params !== undefined) {
      if (!isRecord(meta.params))
        throw new DiagnosticError(HAMUR_E3061, {
          name: pageNameOf(mod) ?? "module",
          part: "meta.params",
          expected: "an object of Standard Schemas",
        })
      const params: Record<string, unknown> = { ...current.params }
      for (const [name, schema] of Object.entries(meta.params)) {
        const standard = (schema as StandardSchemaV1 | null)?.["~standard"]
        if (!standard || typeof standard.validate !== "function") {
          throw new DiagnosticError(HAMUR_E3061, {
            name: pageNameOf(mod) ?? "module",
            part: `meta.params.${name}`,
            expected: "a Standard Schema: ~standard.validate must be a function",
          })
        }
        const result = await standard.validate(params[name])
        if (result.issues) {
          const issues = result.issues.map((issue) => ({
            path: [name, ...issuePath(issue.path)].join("."),
            message: issue.message,
          }))
          return refuse(
            createError({
              status: 404,
              message: `Page Not Found: ${current.path}`,
              ...((import.meta as { dev?: boolean }).dev ? { data: { issues } } : {}),
            }),
          )
        }
        if (result.value !== undefined || Object.hasOwn(params, name)) own(params, name, result.value)
      }
      current = { ...current, params: params as ResolvedRoute["params"] }
    }
    if (meta.validate !== undefined) {
      if (typeof meta.validate !== "function")
        throw new DiagnosticError(HAMUR_E3063, { name: pageNameOf(mod) ?? "module", type: typeof meta.validate })
      let value: unknown
      try {
        value = await deciding(() => (meta.validate as (route: ResolvedRoute) => unknown)(current))
      } catch (error) {
        return refuse(error)
      }
      if (value === false)
        return refuse(
          createError({ status: 404, statusText: "Page Not Found", message: `Page Not Found: ${current.path}` }),
        )
      if (isHamurError(value)) return refuse(value)
      if (value !== true)
        throw new DiagnosticError(HAMUR_E3063, {
          name: pageNameOf(mod) ?? "module",
          type: value === null ? "null" : typeof value,
        })
    }
  }
  return { route: current, failed: false }
}

/** The param sets of a route of the chain, `undefined` when its page lists none. */
export type FixedSource = (route: LazyRoute) => FixedParams | undefined | Promise<FixedParams | undefined>

/**
 * A route with `dynamicParams = false` answers a value its `entries` did not list with the 404 of an unmatched
 * path; `caught` shows it in the not-found component covering that route, else it is thrown for the app error page.
 */
export async function refuseUnlisted(
  match: TableMatch,
  source: FixedSource | undefined,
  caught?: BoundaryCatch,
): Promise<void> {
  if (!source) return
  for (const [index, route] of match.chain.entries()) {
    const fixed = await source(route)
    if (!fixed || isListed(fixed, match.params)) continue
    const error = createError({ status: 404, message: `Page Not Found: ${match.path}` })
    if (caught?.take(index, error)) return
    throw error
  }
}

/**
 * Validates `route.query` through the search schemas of the chain, parent first, and returns the route with
 * `search` holding the merged outputs; without a schema the route is returned as it is. A schema failure that `caught`
 * takes ends the validation there, with the outputs of the routes above it.
 */
export async function resolveSearch(
  given: ResolvedRoute,
  modules: PageModule[],
  caught?: BoundaryCatch,
): Promise<ResolvedRoute> {
  const { route, failed } = await resolveParams(given, modules, caught)
  return failed ? route : searchOutputs(route, modules, caught)
}

/** `route` with the outputs of the search schemas of its chain, as `resolveSearch` gives them, and its params as they are. */
export async function searchOutputs(
  route: ResolvedRoute,
  modules: PageModule[],
  caught?: BoundaryCatch,
): Promise<ResolvedRoute> {
  const schemas = modules.flatMap((mod) => (mod.search === undefined ? [] : [mod.search]))
  const custom = customSearchCodec()
  if (!schemas.length && !custom) return route
  const codec = custom ?? defaultSearchCodec(schemas)
  let input: Record<string, unknown>
  try {
    input = codec.parse(searchOf(route.fullPath))
  } catch (cause) {
    throw createError({
      status: 400,
      message: "Invalid search params",
      data: { issues: [{ path: "", message: cause instanceof Error ? cause.message : String(cause) }] },
    })
  }
  if (!schemas.length) return { ...route, search: input }
  const strip = route.meta.searchError === "strip"
  const search: Record<string, unknown> = {}
  for (const [index, mod] of modules.entries()) {
    if (mod.search === undefined) continue
    const standard = (mod.search as StandardSchemaV1 | null)?.["~standard"]
    if (!standard || typeof standard.validate !== "function") {
      throw new DiagnosticError(HAMUR_E3061, {
        name: pageNameOf(mod) ?? "module",
        part: "the export search",
        expected: "a Standard Schema: ~standard.validate must be a function",
      })
    }
    let result = await standard.validate(input)
    if (result.issues && strip) {
      const named = new Set(result.issues.map((issue) => issuePath(issue.path)[0]))
      const kept = {}
      for (const key of Object.keys(input)) if (!named.has(key)) own(kept, key, input[key])
      result = await standard.validate(kept)
    }
    if (result.issues) {
      const issues = result.issues.map((issue) => ({ path: issuePath(issue.path).join("."), message: issue.message }))
      const error = createError({ status: 400, message: "Invalid search params", data: { issues } })
      if (caught?.take(index, error)) return { ...route, search }
      throw error
    }
    if (!isRecord(result.value)) throw new DiagnosticError(HAMUR_E3062, { name: pageNameOf(mod) ?? "module" })
    for (const key of Object.keys(result.value)) own(search, key, result.value[key])
  }
  return { ...route, search }
}

/** `meta.layout` as a name, `false` for none, or the name with the props the layout gets. */
export type LayoutSetting = string | false | { name: string | false; props?: Record<string, unknown> }

/** The layout a page renders in: `meta.layout`, else `default` when it exists; `false` is none. */
export function layoutName(meta: { layout?: LayoutSetting }, layouts: LayoutMap = {}): string | undefined {
  const name =
    (typeof meta.layout === "object" ? meta.layout.name : meta.layout) ??
    (Object.hasOwn(layouts, "default") ? "default" : undefined)
  if (name === false || name === undefined) return undefined
  if (!Object.hasOwn(layouts, name)) throw createError({ status: 500, message: `Unknown layout "${name}"` })
  return name
}

export async function loadLayout(
  meta: { layout?: LayoutSetting },
  layouts: LayoutMap = {},
  retry = true,
): Promise<ResolvedLayout | undefined> {
  const name = layoutName(meta, layouts)
  if (name === undefined) return undefined
  const load = layouts[name]!
  const module = await loadChunk(load, retry)
  const props = typeof meta.layout === "object" ? meta.layout.props : undefined
  const { reads } = load
  return { name, component: module.default, ...(props ? { props } : {}), ...(reads ? { reads } : {}) }
}

/** The app root a page renders in, none when its `meta.appRoot` is `false`. */
export const appRootOf = (
  appRoot: AppRootLoader | undefined,
  meta: { appRoot?: unknown },
): AppRootLoader | undefined => (meta.appRoot === false ? undefined : appRoot)

export async function loadAppRoot(appRoot?: AppRootLoader, retry = true): Promise<unknown> {
  return appRoot && (await loadChunk(appRoot, retry)).default
}

async function loadCovering(
  route: LazyRoute,
  load: (() => Promise<LayoutModule>) | undefined,
  kind: string,
  retry: boolean,
): Promise<unknown> {
  if (!load) return undefined
  const module = await loadChunk(load, retry, (loaded) => {
    if (loaded.default === undefined)
      throw new DiagnosticError(HAMUR_E3060, { module: `${kind} of ${pageName(route)}` })
  })
  return module.default
}

export type Covering = NonNullable<RenderEntry["boundary"]>

/** The route boundary and not-found components covering each route of the chain, `undefined` where none does. */
export function loadBoundaries(chain: LazyRoute[], retry = true): Promise<(Covering | undefined)[]> {
  return Promise.all(
    chain.map(async (route) => {
      const [error, notFound] = await Promise.all([
        loadCovering(route, route.error, "route boundary", retry),
        loadCovering(route, route.notFound, "not-found component", retry),
      ])
      if (error === undefined && notFound === undefined) return undefined
      return { ...(error === undefined ? {} : { error }), ...(notFound === undefined ? {} : { notFound }) }
    }),
  )
}

const loggedCovering = new Set<string>()

/**
 * `loadBoundaries` for the browser, which waits for no chunk: a component whose chunk is on its way is the promise of it, then the
 * component itself. One whose chunk failed is taken out, so the next boundary above shows the error; its failure is logged once.
 */
export function startBoundaries(chain: LazyRoute[]): (Covering | undefined)[] {
  return chain.map((route) => {
    if (!route.error && !route.notFound) return undefined
    const covering: Covering = {}
    const start = (key: "error" | "notFound", load: (() => Promise<LayoutModule>) | undefined, kind: string) => {
      if (!load) return
      const held = peekChunk(load)
      covering[key] =
        held?.default ??
        loadCovering(route, load, kind, true).then(
          (component) => (covering[key] = component),
          (error: unknown) => {
            delete covering[key]
            const line = String(error)
            if (loggedCovering.has(line)) return
            loggedCovering.add(line)
            logClient("error", error)
          },
        )
    }
    start("error", route.error, "route boundary")
    start("notFound", route.notFound, "not-found component")
    return covering
  })
}

/** The index of the route at or above `index` whose component shows `error`, once its chunk loaded; `undefined` when none does. */
export async function settleBoundary(
  boundaries: (Covering | undefined)[],
  index: number,
  error: unknown,
): Promise<number | undefined> {
  for (let at = index; at >= 0; at--) {
    const covering = boundaries[at]
    for (let kind = boundaryKind(covering, error); kind; kind = boundaryKind(covering, error)) {
      const component = kind === "error" ? covering!.error : covering!.notFound
      if (!(component instanceof Promise)) return at
      await component
    }
  }
  return undefined
}

/** The id of the route boundary or not-found entry in the failing route's place; route names hold no `:`. */
export function boundaryId(route: Pick<LazyRoute, "name">, kind: BoundaryKind): string {
  return `${route.name}:${kind}`
}

/** The index of the route of `chain` whose boundary or not-found entry has `id`, -1 for none. */
export function boundaryIndex(chain: LazyRoute[], id: string): number {
  return chain.findIndex((route) => boundaryId(route, "error") === id || boundaryId(route, "not-found") === id)
}

/** The component that shows a failure in its route's place, by its entry id, and the error it gets. */
export interface ShownFailure {
  id: string
  error: ErrorPageProps
}

/** `payload.slotErrors`: what the outlet of each slot whose `load` failed shows, by `<owner>@<slot>`. */
export type SlotErrors = Record<string, ShownFailure>

/** The key of a slot of `match` in `payload.slotErrors`. */
export function slotKey(match: TableMatch, { owner, name }: Pick<SlotMatch, "owner" | "name">): string {
  return `${match.chain[owner]!.name}@${name}`
}

/** What shows the failure `raw` of the route at `index` of a slot's chain in the browser, once its chunk loaded; `undefined` when nothing does. */
export async function slotFailure(
  { slot, boundaries }: LoadedSlot,
  index: number,
  raw: unknown,
  url: string,
): Promise<ShownFailure | undefined> {
  const { chain } = slot.match!
  const at = await settleBoundary(boundaries, index, raw)
  if (at === undefined) return undefined
  const error = toPageError(raw)
  return {
    id: failureId(chain, at, error.status, boundaries[at]),
    error: { ...error.toJSON(), url, route: chain.at(-1)!.name },
  }
}

/** The route templates of the chain, `undefined` where a level has none. */
export function loadTemplates(chain: LazyRoute[], retry = true): Promise<unknown[]> {
  return Promise.all(
    chain.map(async (route) => {
      const load = route.template
      if (!load) return undefined
      const module = await loadChunk(load, retry, (loaded) => {
        if (loaded.default === undefined)
          throw new DiagnosticError(HAMUR_E3060, { module: `route template of ${pageName(route)}` })
      })
      return module.default
    }),
  )
}

/** The `meta.key` of a page, a string or the function's answer for the route. */
function metaKey(module: PageModule, route: ResolvedRoute | undefined): string | undefined {
  const key = (metaOf(module) as { key?: unknown }).key
  if (typeof key === "function")
    return route === undefined ? undefined : String((key as (route: ResolvedRoute) => unknown)(route))
  return typeof key === "string" ? key : undefined
}

/** The id of `app/pages/_not-found.<ext>`, which a route name, never starting with `:`, cannot be. */
export const ROOT_NOT_FOUND_ID = ":not-found"

/** The props `renderComponent` of `hamur/test` renders its page with; a symbol key, so no page file exports it. */
export const PAGE_PROPS: unique symbol = Symbol.for("hamur.pageProps")

export function renderTree(
  match: TableMatch,
  modules: PageModule[],
  layout?: ResolvedLayout,
  root?: unknown,
  boundaries: (Covering | undefined)[] = [],
  templates: unknown[] = [],
  route?: ResolvedRoute,
): RenderTree {
  const pages = match.chain.flatMap((entry, index): RenderEntry[] => {
    const boundary = boundaries[index]
    // A server-only page's wrapper reads its markup when it mounts, so another URL of the same page mounts it anew.
    const own = metaKey(modules[index]!, route)
    const at = entry.serverOnly && route ? route.fullPath.split("#")[0]! : undefined
    const key = at === undefined ? own : own === undefined ? at : `${own} ${at}`
    const props =
      (metaOf(modules[index]!) as { props?: unknown }).props === true
        ? { ...(route?.params ?? match.params) }
        : (modules[index] as { [PAGE_PROPS]?: Record<string, unknown> })[PAGE_PROPS]
    const markdownPage = modules[index]!.markdownPage
    const page: RenderEntry = {
      id: entry.name,
      component: modules[index]!.default,
      ...(props === undefined ? {} : { props }),
      ...(key === undefined ? {} : { key }),
      ...(boundary === undefined ? {} : { boundary }),
      ...(markdownPage === undefined ? {} : { markdownPage }),
      ...(entry.reads ? { reads: entry.reads } : {}),
    }
    const template = templates[index]
    if (template === undefined) return [page]
    return [
      {
        id: `template:${entry.templateFolder}`,
        component: template,
        key: locationHref([entry], { name: entry.name, params: match.params } as RouteLocation, "/"),
      },
      page,
    ]
  })
  const components: RenderEntry[] = layout
    ? [
        {
          id: `layout:${layout.name}`,
          component: layout.component,
          ...(layout.props ? { props: layout.props } : {}),
          ...(layout.reads ? { reads: layout.reads } : {}),
        },
        ...pages,
      ]
    : pages
  return { components: root === undefined ? components : [{ id: APP_ROOT_ID, component: root }, ...components] }
}

/** The id of slot `name`'s `default.<ext>` entry of the page `owner`. */
export function slotDefaultId(owner: Pick<LazyRoute, "name">, name: string): string {
  return `${owner.name}@${name}:default`
}

/** A slot's page modules and covering components, or the `default.<ext>` component of a slot with no page for the URL. */
export interface LoadedSlot {
  slot: SlotMatch
  modules: PageModule[]
  boundaries: (Covering | undefined)[]
  templates: unknown[]
  fallback?: unknown
}

export function loadSlots(
  match: TableMatch,
  retry = true,
  boundariesOf: (
    chain: LazyRoute[],
    retry: boolean,
  ) => LoadedSlot["boundaries"] | Promise<LoadedSlot["boundaries"]> = loadBoundaries,
): Promise<LoadedSlot[]> {
  return Promise.all(
    (match.slots ?? []).map(async (slot): Promise<LoadedSlot> => {
      if (!slot.match) {
        const owner = match.chain[slot.owner]!
        const fallback = await loadCovering(
          owner,
          owner.slots![slot.name]!.default,
          `default.<ext> of slot @${slot.name}`,
          retry,
        )
        return { slot, modules: [], boundaries: [], templates: [], ...(fallback === undefined ? {} : { fallback }) }
      }
      const { chain } = slot.match
      const [modules, boundaries, templates] = await Promise.all([
        loadModules(chain, retry),
        boundariesOf(chain, retry),
        loadTemplates(chain, retry),
      ])
      return { slot, modules, boundaries, templates }
    }),
  )
}

/** The routes each slot of `match` renders, by name, and each `default.<ext>` by its entry id; the manifest keys of their assets. */
export function slotEntryNames(match: TableMatch): string[] {
  return (match.slots ?? []).flatMap((slot) => {
    if (slot.match) return slot.match.chain.map((route) => route.name)
    const owner = match.chain[slot.owner]!
    return owner.slots![slot.name]!.default ? [slotDefaultId(owner, slot.name)] : []
  })
}

/** A slot of a chain that has a page for the URL. */
export type SlotLoad = SlotMatch & { match: TableMatch }

/** The slots of `match` with a page for the URL and a `load`, or `reads` where the caller runs them, of owners before index `below` (a caught failure: the owners from there on do not render). */
export function slotLoads(match: TableMatch, below = Infinity, reads = false): SlotLoad[] {
  return (match.slots ?? []).filter(
    (slot): slot is SlotLoad =>
      slot.match !== undefined &&
      slot.owner < below &&
      slot.match.chain.some((route) => route.hasLoader || route.loader || (reads && route.reads)),
  )
}

/** The params and search a slot's `load`s get: its own pattern's params and its own pages' params and search schemas. */
export async function slotInput(
  url: URL,
  match: TableMatch,
  retry = true,
): Promise<Pick<ResolvedRoute, "params" | "search">> {
  const modules = await loadModules(match.chain, retry)
  const { params, search } = await resolveSearch(toResolvedRoute(url, match, modules), modules)
  return { params, search }
}

/** The `hamur dev` warning of each slot of `match` that renders nothing. */
export function emptySlots(match: TableMatch): string[] {
  return (match.slots ?? []).flatMap((slot) => {
    const owner = match.chain[slot.owner]!
    if (slot.match || owner.slots![slot.name]!.default) return []
    return [diagnostic(HAMUR_W2014, { name: slot.name, page: pageName(owner), path: match.path })]
  })
}

/** The pending component of a slot whose data is on its way, in the place of its route at `at`. */
export interface SlotWait {
  at: number
  component: unknown
}

/** What stands in an outlet in the place of a slot's page, by `<owner>@<slot>`. */
export interface SlotStates {
  errors?: SlotErrors | undefined
  clearError?: (options?: ClearErrorOptions) => Promise<void>
  waits?: ReadonlyMap<string, SlotWait>
}

/** The tree of a slot's page: its chain, or the chain above a failed or waiting route with the component that stands in its place. */
export function slotTree(
  match: TableMatch,
  { modules, boundaries, templates }: Pick<LoadedSlot, "modules" | "boundaries" | "templates">,
  route: ResolvedRoute | undefined,
  failure?: ShownFailure,
  clearError: SlotStates["clearError"] = async () => {},
  wait?: SlotWait,
): RenderTree {
  const failing = failure ? boundaryIndex(match.chain, failure.id) : -1
  if (failing !== -1) {
    const { id, error } = failure!
    const kind = id === boundaryId(match.chain[failing]!, "not-found") ? "not-found" : "error"
    return boundaryTree(match, modules, undefined, undefined, boundaries, failing, error, clearError, kind)
  }
  if (wait && route)
    return pendingTree(match, modules, undefined, undefined, boundaries, templates, route, wait.at, wait.component)
  return renderTree(match, modules, undefined, undefined, boundaries, templates, route)
}

/**
 * Puts each slot's tree in `outlets[<slot>]` of its owner's entry: the slot's chain, else its `default.<ext>` as
 * `<owner>@<slot>:default`, else nothing; `kept` gives what a slot with no page shows instead (a client navigation keeps its last chain).
 * An owner below a failing route has no entry, and its slots none.
 */
export function withOutlets(
  tree: RenderTree,
  match: TableMatch,
  slots: LoadedSlot[],
  route?: ResolvedRoute,
  kept?: (owner: string, name: string) => RenderTree | undefined,
  { errors, clearError, waits }: SlotStates = {},
): RenderTree {
  for (const loaded of slots) {
    const { slot, fallback } = loaded
    const owner = match.chain[slot.owner]!
    const entry = tree.components.find((item) => item.id === owner.name)
    if (!entry) continue
    const key = slotKey(match, slot)
    const outlet = slot.match
      ? {
          ...slotTree(slot.match, loaded, route, errors?.[key], clearError, waits?.get(key)),
          match: {
            path: slot.match.path,
            params: slot.match.params,
            matched: [...match.chain.slice(0, slot.owner + 1), ...slot.match.chain].map(({ name, path }) => ({
              name,
              path,
            })),
          },
        }
      : (kept?.(owner.name, slot.name) ?? {
          components: fallback === undefined ? [] : [{ id: slotDefaultId(owner, slot.name), component: fallback }],
        })
    entry.outlets = { ...entry.outlets, [slot.name]: outlet }
  }
  return tree
}

/** The pending component covering `route`, `undefined` when none does. */
export function loadPending(route: LazyRoute, retry = true): Promise<unknown> {
  return loadCovering(route, route.pending, "pending component", retry)
}

/** The id of the pending entry in a route's place. */
export function pendingId(route: Pick<LazyRoute, "name">): string {
  return `${route.name}:pending`
}

/** The tree of a navigation still loading: the app root, the layout and the target's pages above `at`, then the pending component of the route at `at` in its place, and nothing below. */
export function pendingTree(
  match: TableMatch,
  modules: PageModule[],
  layout: ResolvedLayout | undefined,
  root: unknown,
  boundaries: (Covering | undefined)[],
  templates: unknown[],
  route: ResolvedRoute,
  at: number,
  component: unknown,
): RenderTree {
  const tree = renderTree(
    { ...match, chain: match.chain.slice(0, at) },
    modules,
    layout,
    root,
    boundaries,
    templates,
    route,
  )
  tree.components.push({ id: pendingId(match.chain[at]!), component, pending: true })
  return tree
}

/** The tree a data-only page is rendered and hydrated with: the levels above `at`, then `pending` in the place of the route at `at`, or nothing there when no pending component covers it. */
export function dataOnlyTree(
  match: TableMatch,
  modules: PageModule[],
  layout: ResolvedLayout | undefined,
  root: unknown,
  boundaries: (Covering | undefined)[],
  templates: unknown[],
  route: ResolvedRoute,
  at: number,
  pending: unknown,
): RenderTree {
  if (pending !== undefined) return pendingTree(match, modules, layout, root, boundaries, templates, route, at, pending)
  return renderTree({ ...match, chain: match.chain.slice(0, at) }, modules, layout, root, boundaries, templates, route)
}

/** What a caught error of `status` shows of the components `covering` its failing route: the not-found component for a 404 or when it is the only one. */
export function shownKind(covering: { error?: unknown; notFound?: unknown } | undefined, status: number): BoundaryKind {
  return covering?.notFound !== undefined && (status === 404 || covering.error === undefined) ? "not-found" : "error"
}

/**
 * The tree of a failed route: the app root, the layout and the pages above the failing route at `failing`, then
 * its not-found component (a 404) or route boundary in its place, `{ id: "<route>:not-found" | "<route>:error", caught, props: { error, clearError } }`, and nothing below.
 */
export function boundaryTree(
  match: TableMatch,
  modules: PageModule[],
  layout: ResolvedLayout | undefined,
  root: unknown,
  boundaries: (Covering | undefined)[],
  failing: number,
  error: ErrorPageProps,
  clearError: (options?: ClearErrorOptions) => Promise<void>,
  kind: BoundaryKind = shownKind(boundaries[failing], error.status),
): RenderTree {
  const tree = renderTree({ ...match, chain: match.chain.slice(0, failing) }, modules, layout, root, boundaries)
  const covering = boundaries[failing]
  tree.components.push({
    id: boundaryId(match.chain[failing]!, kind),
    caught: kind,
    component: kind === "not-found" ? covering!.notFound : covering?.error,
    props: { error, clearError },
  })
  return tree
}

/** The id of the not-found entry in the `Outlet` of the chain's last route, distinct from that route's own `<route>:not-found`; `:not-found` for an empty chain. */
export function outletNotFoundId(chain: Pick<LazyRoute, "name">[]): string {
  const parent = chain.at(-1)
  return parent ? `${parent.name}:outlet-not-found` : ROOT_NOT_FOUND_ID
}

/** The id of the entry a failure at `index` of `chain` renders, with the components of `covering` when some did not load; `index` is `chain.length` for a URL no page matches. */
export function failureId(chain: LazyRoute[], index: number, status: number, covering?: Covering): string {
  const failing = chain[index]
  return failing ? boundaryId(failing, shownKind(covering ?? failing, status)) : outletNotFoundId(chain)
}

/**
 * The tree of a URL no page matches: the chain of the parent whose `Outlet` holds `component`, id `<parent>:outlet-not-found`
 * (`app.notFoundMode: "fuzzy"`), or with an empty chain `app/pages/_not-found.<ext>`, id `:not-found`, below the app root and the layout.
 */
export function notFoundTree(
  match: TableMatch,
  modules: PageModule[],
  layout: ResolvedLayout | undefined,
  root: unknown,
  boundaries: (Covering | undefined)[],
  component: unknown,
  error: ErrorPageProps,
  clearError: (options?: ClearErrorOptions) => Promise<void>,
): RenderTree {
  const tree = renderTree(match, modules, layout, root, boundaries)
  tree.components.push({
    id: outletNotFoundId(match.chain),
    caught: "not-found",
    component,
    props: { error, clearError },
  })
  return tree
}

/** A not-found component; the root one has the `shellMeta` of a route where a document may be a shell. */
export interface NotFoundLoader {
  (): Promise<LayoutModule>
  shellMeta?: ResolvedRoute["meta"]
}

/** What answers a URL no page matches: the chain to render, empty for the root not-found component, and the component in its `Outlet`. */
export interface NotFoundMatch {
  match: TableMatch
  component: NotFoundLoader
}

export interface NotFoundTable {
  match(pathname: string): NotFoundMatch | undefined
}

const REST = "__hamurNotFound"

/** `"fuzzy"` takes the deepest parent page with `outletNotFound` whose path is a prefix of the URL; else, and under `"root"`, `app/pages/_not-found.<ext>`. */
export function createNotFoundTable(
  routes: LazyRoute[],
  baseURL = "/",
  rootNotFound?: NotFoundLoader,
  mode: "root" | "fuzzy" = "root",
  appRule?: AppRuleOf,
): NotFoundTable {
  const router = createRouter<LazyRoute[]>({ caseSensitive: matching.caseSensitive })
  if (mode === "fuzzy") {
    const visit = (list: LazyRoute[], parents: LazyRoute[]) => {
      for (const route of list) {
        const chain = [...parents, route]
        if (!route.pathless && route.outletNotFound && route.children.length)
          for (const path of expandOptional(`${trimSlash(route.path) === "/" ? "" : trimSlash(route.path)}/**:${REST}`))
            router.insert(path, chain, { matchers: matchersOf(route.matchers) })
        visit(route.children, chain)
      }
    }
    visit(routes, [])
  }
  return {
    match(pathname) {
      const path = stripBase(pathname, baseURL)
      if (path === undefined) return undefined
      const found = mode === "fuzzy" ? router.match(path) : undefined
      if (found) {
        const { [REST]: _rest, ...params } = found.params
        return {
          match: withAdded({ chain: found.data, params, path, ...(appRule ? { rule: appRule(path) } : {}) }),
          component: found.data.at(-1)!.outletNotFound!,
        }
      }
      return rootNotFound && { match: { chain: [], params: {}, path }, component: rootNotFound }
    },
  }
}

/** The component of a `NotFoundMatch`. */
export async function loadNotFound(found: NotFoundMatch, retry = true): Promise<unknown> {
  const module = await loadChunk(found.component, retry)
  if (module.default === undefined)
    throw new DiagnosticError(HAMUR_E3060, {
      module: `not-found component of ${found.match.chain.length ? pageName(found.match.chain.at(-1)!) : "app/pages"}`,
    })
  return module.default
}

/** The `meta` keys the error page and the root not-found component read. */
export interface StandaloneMeta {
  hydrate?: "full" | "islands"
  scripts?: false
}

/** Whether the `meta` of the error page or the root not-found component makes it a document of its own: an island page or one with no scripts. */
export const ownsDocument = (meta: StandaloneMeta | undefined): boolean =>
  meta?.hydrate === "islands" || meta?.scripts === false

/** The `meta` of a `NotFoundMatch`'s component module. */
export async function notFoundMeta(found: NotFoundMatch, retry = true): Promise<PageModule["meta"]> {
  return ((await loadChunk(found.component, retry)) as PageModule).meta
}

export function errorRoute(raw: URL): ResolvedRoute {
  const url = withoutFormKey(raw)
  const query = queryOf(url.searchParams)
  return {
    name: "error",
    path: url.pathname,
    fullPath: `${url.pathname}${url.search}${url.hash}`,
    params: {},
    query,
    search: query,
    hash: url.hash,
    meta: {},
    matched: [],
  }
}

/** `ErrorPageProps.route`, the leaf route `pathname` matches; `undefined` when none does or the path is malformed. */
export function matchedRouteName(table: RouteTable, pathname: string): string | undefined {
  try {
    return table.match(pathname)?.chain.at(-1)?.name
  } catch {
    return undefined
  }
}

/** The error page's tree: props `error` and `clearError({ redirect })`. */
export function errorTree(
  component: unknown,
  error: HamurError,
  props: ErrorPageProps,
  clearError: (options?: ClearErrorOptions) => Promise<void>,
): RenderTree {
  return { components: [{ id: "error", component, props: { error: props, clearError } }], error }
}

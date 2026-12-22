import type { Payload } from "../adapter/types.ts"
import { splitPath } from "../router/index.ts"
import { stripBase } from "../shared/url.ts"
import { CHUNK_RETRY_DELAY } from "./chunk.ts"
import { deploymentInit } from "./data.ts"
import type { HeadInput } from "./head.ts"
import type { NamedRoute } from "./location.ts"
import { routePathList } from "./route-paths.ts"
import type { LazyRoute, LazySlot } from "./routes.ts"
import { appGlobal } from "../shared/app-id.ts"
import type { KnownMeta, ReadRecord, ReadWait } from "../shared/page-reads.ts"

/** One record of a route manifest file, what `#hamur/routes` holds on the client target with each component as its chunk specifier. */
export interface ManifestRoute {
  name: string
  path: string
  file?: string
  component: string
  hasLoader?: true
  sharedLoader?: string
  searchKeys?: readonly string[]
  fixedParams?: true | "document"
  error?: string
  template?: string
  templateFolder?: string
  folderConfig?: string[]
  folderConfigFiles?: readonly string[]
  notFound?: string
  outletNotFound?: string
  pending?: string
  pathless?: true
  groups?: readonly string[]
  parents?: false | string
  matchers?: Readonly<Record<string, string>>
  readParams?: Readonly<Record<string, string>>
  aliases?: readonly string[]
  reads?: Readonly<Record<string, ReadRecord>>
  waits?: readonly ReadWait[]
  known?: KnownMeta
  intercept?: "." | ".." | "..."
  slots?: Readonly<Record<string, { routes: ManifestRoute[]; default?: string; intercepts?: ManifestRoute[] }>>
  files?: HeadInput
  children: ManifestRoute[]
}

/** The route manifest key of a path below `app.baseURL`: its first segment decoded, `""` for the root. */
export function pathSegment(path: string, caseSensitive = true): string {
  const first = splitPath(path)[0] ?? ""
  let text = first
  try {
    text = decodeURIComponent(first)
  } catch {}
  return caseSensitive ? text : text.toLowerCase()
}

/** `<baseURL><buildAssetsDir>manifest/<build id>/<segment>.json`. */
export function routeManifestURL(baseURL: string, buildAssetsDir: string, buildId: string, segment: string): string {
  const dir = buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  return `${baseURL.replace(/\/*$/, "")}/${dir ? `${dir}/` : ""}manifest/${encodeURIComponent(buildId)}/${encodeURIComponent(segment)}.json`
}

/** A chunk of the route manifest: through `__<appId>_import`, which resolves a chunk the import map does not name through the chunk graph. */
function chunk<T>(specifier: string): () => Promise<T> {
  return () => {
    const load = (globalThis as unknown as Record<string, ((specifier: string) => Promise<unknown>) | undefined>)[
      appGlobal("_import")
    ]
    return (load ? load(specifier) : import(specifier)) as Promise<T>
  }
}

function lazySlot(slot: NonNullable<ManifestRoute["slots"]>[string]): LazySlot {
  return {
    routes: slot.routes.map(manifestRoute),
    ...(slot.default ? { default: chunk(slot.default) } : {}),
    ...(slot.intercepts ? { intercepts: slot.intercepts.map(manifestRoute) } : {}),
  }
}

/** The `LazyRoute` of a route manifest record, each chunk specifier loaded through `__<appId>_import`. */
export function manifestRoute(record: ManifestRoute): LazyRoute {
  const {
    component,
    sharedLoader,
    error,
    template,
    folderConfig,
    notFound,
    outletNotFound,
    pending,
    slots,
    children,
    ...data
  } = record
  return {
    ...data,
    component: chunk(component),
    ...(sharedLoader ? { sharedLoader: chunk(sharedLoader) } : {}),
    ...(error ? { error: chunk(error) } : {}),
    ...(template ? { template: chunk(template) } : {}),
    ...(folderConfig ? { folderConfig: folderConfig.map((specifier) => chunk(specifier)) } : {}),
    ...(notFound ? { notFound: chunk(notFound) } : {}),
    ...(outletNotFound ? { outletNotFound: chunk(outletNotFound) } : {}),
    ...(pending ? { pending: chunk(pending) } : {}),
    ...(slots
      ? { slots: Object.fromEntries(Object.entries(slots).map(([name, slot]) => [name, lazySlot(slot)])) }
      : {}),
    children: children.map(manifestRoute),
  }
}

/** `routes` with the records of `added`; a record of a name already there keeps its object and gains the children it lacked. */
export function mergeRoutes(routes: LazyRoute[], added: LazyRoute[]): LazyRoute[] {
  let merged = routes
  for (const route of added) {
    const at = merged.findIndex((entry) => entry.name === route.name)
    if (at === -1) {
      merged = [...merged, route]
      continue
    }
    // the navigator compares records on screen by identity, so a parent gains its children in place
    const existing = merged[at]!
    existing.children = mergeRoutes(existing.children, route.children)
  }
  return merged
}

/** The records of one route manifest file; `undefined` when the file is not there (another build id). */
export async function loadRouteManifest(url: string): Promise<LazyRoute[] | undefined> {
  const response = await fetch(url, ...deploymentInit())
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error(`The route manifest ${url} answered ${response.status}`)
  return ((await response.json()) as ManifestRoute[]).map(manifestRoute)
}

export interface DocumentRoutesOptions {
  payload: Payload
  /** The document's URL pathname, with `app.baseURL`. */
  pathname: string
  /** False when the server answered another path than `pathname` (the hash history), so `payload.routes` is not this path's. */
  served: boolean
  baseURL: string
  buildAssetsDir: string
  caseSensitive?: boolean
}

/** The client entry's records with those of the document's first segment: `payload.routes`, else (a shell, the hash history) its route manifest file. */
export async function discoverRoutes(
  routes: LazyRoute[],
  { payload, pathname, served, baseURL, buildAssetsDir, caseSensitive = true }: DocumentRoutesOptions,
): Promise<LazyRoute[]> {
  if (served && Array.isArray(payload.routes))
    return mergeRoutes(routes, (payload.routes as ManifestRoute[]).map(manifestRoute))
  const path = stripBase(pathname, baseURL)
  const segment = path === undefined ? "" : pathSegment(path, caseSensitive)
  if (segment === "" || typeof payload.buildId !== "string") return routes
  const added = await loadRouteManifest(routeManifestURL(baseURL, buildAssetsDir, payload.buildId, segment))
  return added ? mergeRoutes(routes, added) : routes
}

/** The navigator's route table under `app.routeDiscovery: "lazy"`, grown one route manifest file at a time. */
export interface RouteDiscovery {
  /** The client entry's records with those of every file read so far; a new array after each read. */
  readonly routes: LazyRoute[]
  /** Every route's name and pattern (`#hamur/route-paths`), for named locations whose record is not read yet. */
  readonly names: NamedRoute[]
  /** True when the first segment of `path` (below `app.baseURL`) has a route manifest file this document has not read, or is reading. */
  unread(path: string): boolean
  /** Reads that file once, shared by every caller while it loads; `undefined` when there is none to read. Rejects when it is gone (another build) or the request failed. */
  read(path: string): Promise<void> | undefined
}

export interface RouteDiscoveryOptions extends DocumentRoutesOptions {
  /** The first segments the build wrote a route manifest file for. */
  segments: readonly string[]
}

/** `discoverRoutes` for the document, then each other segment's file on demand, once per document. */
export async function createRouteDiscovery(
  routes: LazyRoute[],
  { segments, ...document }: RouteDiscoveryOptions,
): Promise<RouteDiscovery> {
  const { baseURL, buildAssetsDir, payload, caseSensitive = true } = document
  const buildId = typeof payload.buildId === "string" ? payload.buildId : undefined
  const unread = new Set(segments)
  const own = stripBase(document.pathname, baseURL)
  if (own !== undefined) unread.delete(pathSegment(own, caseSensitive))
  const reading = new Map<string, Promise<void>>()
  const fetchFile = async (url: string) => {
    try {
      return await loadRouteManifest(url)
    } catch (error) {
      if (!(error instanceof TypeError)) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, CHUNK_RETRY_DELAY))
    return loadRouteManifest(url)
  }
  const discovery: RouteDiscovery = {
    routes: await discoverRoutes(routes, document),
    names: routePathList(),
    unread(path) {
      const segment = pathSegment(path, caseSensitive)
      return buildId !== undefined && (unread.has(segment) || reading.has(segment))
    },
    read(path) {
      const segment = pathSegment(path, caseSensitive)
      if (reading.has(segment) || buildId === undefined || !unread.has(segment)) return reading.get(segment)
      unread.delete(segment)
      const url = routeManifestURL(baseURL, buildAssetsDir, buildId, segment)
      const run = fetchFile(url).then(
        (added) => {
          reading.delete(segment)
          if (!added) {
            unread.add(segment)
            throw new Error(`The route manifest ${url} is gone: the app was deployed again`)
          }
          ;(discovery as { routes: LazyRoute[] }).routes = [...mergeRoutes(discovery.routes, added)]
        },
        (error: unknown) => {
          reading.delete(segment)
          unread.add(segment)
          throw error
        },
      )
      reading.set(segment, run)
      return run
    },
  }
  return discovery
}

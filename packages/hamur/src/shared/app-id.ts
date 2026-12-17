import { stripBase } from "./strip-base.ts"

export const DEFAULT_APP_ID = "hamur"

export const APP_ID_PATTERN = /^[a-z][a-z0-9-]*$/

export function bundleAppId(): string {
  return (import.meta as { appId?: string }).appId ?? DEFAULT_APP_ID
}

export const scopedApp = (appId = bundleAppId()): boolean => appId !== DEFAULT_APP_ID

export const appGlobal = (name: string, appId = bundleAppId()): string => `__${appId}${name}`

export const payloadId = (appId = bundleAppId()): string => appGlobal("_payload", appId)

export const modulesId = (appId = bundleAppId()): string => appGlobal("_modules", appId)

export const envTagId = (appId = bundleAppId()): string => appGlobal("_env", appId)

export const defaultRootId = (appId: string): string => `__${appId}`

export const sessionKey = (name: string, appId = bundleAppId()): string => `${appId}:${name}`

export const historyField = (name: string, appId = bundleAppId()): string => `${appId}${name}`

export const chunkPrefix = (appId = bundleAppId()): string => `#${appId}-chunk/`

/** The specifier of the chunk graph's file, which the document's import map names. */
export const graphSpecifier = (appId = bundleAppId()): string => `${chunkPrefix(appId)}graph`

export const islandElement = (appId = bundleAppId()): string => `${appId}-island`

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

export function globalAccess(name: string, holder = "self"): string {
  return IDENTIFIER.test(name) ? `${holder}.${name}` : `${holder}[${JSON.stringify(name)}]`
}

export const globalReference = (name: string): string =>
  IDENTIFIER.test(name) ? name : globalAccess(name, "globalThis")

export function startLocation(location: URL, baseURL: string, rendered: unknown): URL {
  if (typeof rendered !== "string" || stripBase(location.pathname, baseURL) !== undefined) return location
  return new URL(baseURL.replace(/\/+$/, "") + rendered.replace(/\?$/, ""), location)
}

const loadType = (): string | undefined =>
  (globalThis.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined)?.type

/**
 * Whether a back or forward moved `location` off the page the document was rendered for, `payload.path`, before anything listened.
 * Only after a reload or a back or forward can an earlier entry belong to this document; the query counts when `rendered` holds a `?`.
 */
export function movedAway(location: URL, baseURL: string, rendered: unknown, type = loadType()): boolean {
  if (typeof rendered !== "string" || (type !== "reload" && type !== "back_forward")) return false
  const path = stripBase(location.pathname, baseURL)
  if (path === undefined) return false
  const mark = rendered.indexOf("?")
  const trimmed = (pathname: string) => pathname.replace(/(.)\/+$/, "$1")
  if (trimmed(path) !== trimmed(mark < 0 ? rendered : rendered.slice(0, mark))) return true
  return mark >= 0 && location.search.slice(1) !== rendered.slice(mark + 1)
}

const APP_ROOTS = Symbol.for("hamur.appRoots")

// One set for every app on the page, whichever bundle it came from.
export const appRoots = (): WeakSet<object> =>
  ((globalThis as Record<symbol, WeakSet<object> | undefined>)[APP_ROOTS] ??= new WeakSet())

export function nearestRoot(path: Iterable<unknown>, roots: WeakSet<object>): object | undefined {
  for (const node of path) if (typeof node === "object" && node !== null && roots.has(node)) return node
  return undefined
}

export function nodePath(node: Node): Node[] {
  const path: Node[] = []
  for (let at: Node | null = node; at; at = at.parentNode ?? (at as Partial<ShadowRoot>).host ?? null) path.push(at)
  return path
}

export const deferPartId = (id: number, appId = bundleAppId()): string => `${appId}-d${id}`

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

/** The global the inline scroll script leaves what it did in. */
export const earlyScrollGlobal = (appId = bundleAppId()): string => appGlobal("_scroll", appId)

export const chunkPrefix = (appId = bundleAppId()): string => `#${appId}-chunk/`

/** The specifier of the chunk graph's file, which the document's import map names. */
export const graphSpecifier = (appId = bundleAppId()): string => `${chunkPrefix(appId)}graph`

/** The part of the chunk graph that lists chunk `key` when no `import()` in a chunk names it: the folder of a `<folder>/<name>` key, else the entry's. */
export const graphPart = (key: string): string => key.slice(0, Math.max(0, key.lastIndexOf("/"))) || "entry"

/** The part that lists page chunk `key` in an app with a table of pages of its own. */
export const pagePart = (key: string): string => `entry/${key.slice(0, 2)}`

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

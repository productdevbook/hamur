import type { AppContext } from "./app.ts"
import { getClientApp } from "./client-app.ts"
import { BUILD_HEADER } from "./app-update.ts"
import { RELOAD_TTL, reserveChunkReload } from "./chunk.ts"
import { logClient } from "./client-log.ts"
import { createError } from "./error.ts"
import type { History } from "./history.ts"
import { withBase } from "./location.ts"
import { payloadTypesOf } from "./payload.ts"
import { parse } from "../shared/parse.ts"
import { stringify } from "../shared/stringify.ts"
import { sessionKey } from "../shared/app-id.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3054 } from "../shared/diagnostics/client/HAMUR_E3054.ts"

/** The `sessionStorage` item that carries the app state over a reload. */
export const RELOAD_STATE_KEY = sessionKey("state")

export interface ReloadAppOptions {
  /** An app path (with `app.baseURL` added as `navigate()` adds it) or an absolute same-origin URL; default the current URL. */
  path?: string
  /** ms within which a second reload of the same URL does nothing; default `10000`. */
  ttl?: number
  /** Reload although the reload stamp names the URL; for a reload the user asked for. */
  force?: boolean
  /** Carry the app state over in `hamur:state`; default `app.restoreState`. */
  persistState?: boolean
}

let restoreByDefault = false

/** Set by the client entry from `app.restoreState`. */
export function setRestoreState(value: boolean): void {
  restoreByDefault = value
}

function resolve(path: string | undefined): string {
  if (path === undefined) return location.href
  return new URL(withBase(path, getClientApp()?.config.runtimeApp?.baseURL ?? "/"), location.href).href
}

export const withoutHash = (href: string): string => href.split("#")[0]!

/** Writes `hamur:state` for the load of `href` when `app.restoreState` is on; a value the serializer refuses is logged and the item is left out. */
export function saveReloadState(
  href: string,
  ttl = RELOAD_TTL,
  persistState = restoreByDefault,
  now = Date.now(),
): void {
  if (!persistState) return
  const app = getClientApp()
  if (!app) return
  try {
    sessionStorage.removeItem(RELOAD_STATE_KEY)
  } catch {
    return
  }
  let text: string
  try {
    text = stringify(
      { url: withoutHash(href), expires: now + ttl, state: app.state.dump() },
      "state",
      undefined,
      payloadTypesOf(app),
    )
  } catch (error) {
    logClient("error", error)
    return
  }
  try {
    sessionStorage.setItem(RELOAD_STATE_KEY, text)
  } catch (error) {
    logClient("error", error)
  }
}

/** The load of a reload whose stamp is already written: `location.reload()` for the current URL, `location.assign` for another. */
export function loadReserved(path?: string, ttl = RELOAD_TTL, persistState = restoreByDefault): void {
  const href = resolve(path)
  saveReloadState(href, ttl, persistState)
  if (withoutHash(href) !== withoutHash(location.href)) return location.assign(href)
  if (href !== location.href) documentEntries.replace(href, history.state)
  location.reload()
}

const documentEntries: Pick<History, "push" | "replace"> = {
  push: (href, state) => history.pushState(state, "", href),
  replace: (href, state) => history.replaceState(state, "", href),
}

/**
 * Loads the document of `href`. For the URL on screen with a `#` the browser's `assign` and `replace` only move the fragment,
 * so `href` is written to the history and the document reloaded.
 */
export function loadHref(href: string, how: "assign" | "replace" = "assign", entries = documentEntries): void {
  if (!href.includes("#") || withoutHash(href) !== withoutHash(location.href)) return location[how](href)
  if (href !== location.href) entries[how === "replace" ? "replace" : "push"](href, null)
  location.reload()
}

/**
 * Loads `path` as a document, once per `ttl` for one URL. Returns whether it reloads: `false` with a reload
 * stamp for the URL within `ttl` (unless `force`) or when the stamp cannot be written. On the server it throws.
 */
export function reloadApp({
  path,
  ttl = RELOAD_TTL,
  force = false,
  persistState = restoreByDefault,
}: ReloadAppOptions = {}): boolean {
  if (typeof location === "undefined") throw new DiagnosticError(HAMUR_E3054, { name: "reloadApp()" })
  const href = resolve(path)
  if (!reserveChunkReload(href, { ttl, force })) return false
  loadReserved(href, ttl, persistState)
  return true
}

/** Whether an answer is Hamur's 409 of version skew: status 409 with `x-hamur-build` and the body `{"reload":true}`. */
export function isSkewAnswer(response: Response, body: unknown): boolean {
  return (
    response.status === 409 &&
    response.headers.has(BUILD_HEADER) &&
    (body as { reload?: unknown } | null | undefined)?.reload === true
  )
}

const skewReloads = new WeakMap<object, Promise<never>>()

/**
 * `reloadApp()` after a 409 of version skew, pending while the page unloads; every later 409 of the same document gets that
 * pending promise. When the first call's reload stamp refuses, a `HamurError` 409.
 */
export function reloadForSkew(): Promise<never> {
  const pending = skewReloads.get(location)
  if (pending) return pending
  if (!reloadApp()) return Promise.reject(createError({ status: 409, message: "The app was updated; reload the page" }))
  const reloading = new Promise<never>(() => {})
  skewReloads.set(location, reloading)
  return reloading
}

/** After `app:mounted`, merges `hamur:state` into the app state when it names the current URL and has not expired; the item is removed either way. */
export function restoreReloadState(app: AppContext, now = Date.now()): void {
  let text: string | null
  try {
    text = sessionStorage.getItem(RELOAD_STATE_KEY)
    if (text === null) return
    sessionStorage.removeItem(RELOAD_STATE_KEY)
  } catch {
    return
  }
  try {
    const item = parse(text, undefined, payloadTypesOf(app)) as {
      url?: unknown
      expires?: unknown
      state?: unknown
    } | null
    if (!item || item.url !== withoutHash(location.href) || typeof item.expires !== "number" || item.expires <= now)
      return
    if (typeof item.state !== "object" || item.state === null) return
    for (const [key, value] of Object.entries(item.state)) app.state.set(key, value)
  } catch (error) {
    logClient("error", error)
  }
}

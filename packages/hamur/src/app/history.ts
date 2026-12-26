import { stripBase } from "../shared/url.ts"
import { withBase } from "./location.ts"
import { bundleAppId, DEFAULT_APP_ID, historyField, scopedApp } from "../shared/app-id.ts"

/** A random key for a history entry. */
export const newKey = () => Math.random().toString(36).slice(2)

/** The session history the navigator reads and writes; the browser's by default. */
export interface History {
  /** The absolute URL of the entry on screen. */
  readonly location: string
  /** The state of the entry on screen. */
  readonly state: unknown
  push(href: string, state: unknown): void
  replace(href: string, state: unknown): void
  /** Moves `delta` entries and then runs the listeners; `go(0)` loads the entry on screen again. */
  go(delta: number): void
  /** Runs `listener` with the state of each entry a `go` or the browser's back and forward lands on, and whether the browser animated the move itself (`PopStateEvent.hasUAVisualTransition`); returns its remover. */
  listen(listener: (state: unknown, uaTransition: boolean) => void): () => void
}

/** Whether the browser animated the move a `popstate` reports (a swipe back in Safari or Chrome on Android). */
export const animatedByBrowser = (event: PopStateEvent) =>
  (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true

const hashHistories = new WeakSet<History>()

/** `app.history: "hash"`: the history of `start`, whose `Link`s point at `#/<path>`. */
export const isHashHistory = (history: History | undefined): boolean =>
  history !== undefined && hashHistories.has(history)

/** `app.history: "hash"`: the app path lives in `location.hash` (`#/about`), the document stays the one `index.html`. */
export function hashHistory(baseURL: string): History {
  const rebase = (to: string) => void (baseURL = to)
  const hashOf = (href: string) => {
    const url = new URL(href)
    return `#${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}${url.hash}`
  }
  const made: History = {
    get location() {
      const path = location.hash.slice(1) || "/"
      return new URL(withBase(path.startsWith("/") ? path : `/${path}`, baseURL), location.href).href
    },
    get state() {
      return history.state
    },
    push: (href, state) => history.pushState(state, "", hashOf(href)),
    replace: (href, state) => history.replaceState(state, "", hashOf(href)),
    go: (delta) => history.go(delta),
    listen(listener) {
      const onPop = (event: PopStateEvent) => listener(event.state, animatedByBrowser(event))
      addEventListener("popstate", onPop)
      return () => removeEventListener("popstate", onPop)
    },
  }
  hashHistories.add(made)
  historyBases.set(made, rebase)
  return made
}

const historyBases = new WeakMap<History, (baseURL: string) => void>()

/** The base a hash history works under, once the payload names the one the server started with. */
export function setHistoryBase(history: History, baseURL: string): void {
  historyBases.get(history)?.(baseURL)
}

/**
 * A `History` kept in memory, for a navigator without `window` (tests, embedded widgets). `initial` is an app path
 * or a URL; a listener runs in a microtask after `go`, as `popstate` comes after `history.go`. `go(0)` and a move past
 * either end do nothing.
 */
export function memoryHistory(initial: string): History {
  const entries = [
    { href: new URL(initial, globalThis.location?.href ?? "http://localhost/").href, state: null as unknown },
  ]
  let at = 0
  const listeners = new Set<(state: unknown, uaTransition: boolean) => void>()
  return {
    get location() {
      return entries[at]!.href
    },
    get state() {
      return entries[at]!.state
    },
    push(href, state) {
      entries.splice(at + 1, entries.length, {
        href: new URL(href, entries[at]!.href).href,
        state: structuredClone(state),
      })
      at++
    },
    replace(href, state) {
      entries[at] = { href: new URL(href, entries[at]!.href).href, state: structuredClone(state) }
    },
    go(delta) {
      const next = at + delta
      if (delta === 0 || next < 0 || next >= entries.length) return
      at = next
      const { state } = entries[at]!
      queueMicrotask(() => {
        for (const listener of [...listeners]) listener(state, false)
      })
    },
    listen(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

const ENTRY_FIELDS = ["Key", "Index", "State", "Shallow", "Page", "Mask", "Background"]
// Spreads of the state carry it, so a write puts the default app's fields back.
const DEFAULT_FIELDS = Symbol("default app fields")

const plainState = (state: unknown): state is Record<string | symbol, unknown> =>
  typeof state === "object" && state !== null && !Array.isArray(state)

/** Under an `appId` other than `"hamur"`, entries hold `<appId>Key` and its siblings, other apps' entries reach no listener and `go(delta)` moves `delta` of this app's entries. */
export function appHistory(history: History, appId = bundleAppId()): History {
  if (!scopedApp(appId)) return history
  const own = new Map(ENTRY_FIELDS.map((field) => [historyField(field, appId), `${DEFAULT_APP_ID}${field}`]))
  const stored = new Map(ENTRY_FIELDS.map((field) => [`${DEFAULT_APP_ID}${field}`, historyField(field, appId)]))
  const read = (state: unknown): unknown => {
    if (!plainState(state)) return state
    const view: Record<string | symbol, unknown> = {}
    const others: Record<string, unknown> = {}
    for (const [name, value] of Object.entries(state)) {
      if (own.has(name)) view[own.get(name)!] = value
      else if (stored.has(name)) others[name] = value
      else view[name] = value
    }
    if (Object.keys(others).length) view[DEFAULT_FIELDS] = others
    return view
  }
  const write = (state: unknown): unknown => {
    if (!plainState(state)) return state
    const out: Record<string, unknown> = { ...(state[DEFAULT_FIELDS] as Record<string, unknown> | undefined) }
    for (const [name, value] of Object.entries(state)) out[stored.get(name) ?? name] = value
    return out
  }
  const key = historyField("Key", appId)
  const listeners = new Set<(state: unknown, uaTransition: boolean) => void>()
  let stepping: { left: number; step: number } | undefined
  let unlisten: (() => void) | undefined
  const landed = (state: unknown, uaTransition: boolean) => {
    const ownEntry = plainState(state) && state[key] !== undefined
    if (stepping) {
      if (ownEntry) stepping.left--
      if (stepping.left > 0) return history.go(stepping.step)
      stepping = undefined
    }
    if (ownEntry) for (const listener of [...listeners]) listener(read(state), uaTransition)
  }
  return {
    get location() {
      return history.location
    },
    get state() {
      return read(history.state)
    },
    push: (href, state) => history.push(href, write(state)),
    replace: (href, state) => history.replace(href, write(state)),
    go(delta) {
      if (delta === 0) return history.go(0)
      stepping = { left: Math.abs(delta), step: Math.sign(delta) }
      history.go(stepping.step)
    },
    listen(listener) {
      listeners.add(listener)
      unlisten ??= history.listen(landed)
      return () => {
        listeners.delete(listener)
        if (listeners.size || !unlisten) return
        unlisten()
        unlisten = undefined
      }
    },
  }
}

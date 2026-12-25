import type { AppContext } from "./app.ts"
import { logClient } from "./client-log.ts"
import { appGlobal } from "../shared/app-id.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W3004 } from "../shared/diagnostics/client/HAMUR_W3004.ts"

export type AnnouncerPoliteness = "polite" | "assertive"
export type RouteAnnouncerPoliteness = AnnouncerPoliteness | "off"

/** What the route announcer region shows: `message` is its text (empty during the clear before a set), `politeness` its `aria-live`. */
export interface RouteAnnouncerState {
  message: string
  politeness: RouteAnnouncerPoliteness
}

export interface RouteAnnouncerStore {
  get(): RouteAnnouncerState
  subscribe(listener: () => void): () => void
  /** Announces `message`; during a navigation, before its announcement, it replaces that navigation's text instead. `politeness` is the configured one when absent. */
  set(message: string, politeness?: RouteAnnouncerPoliteness): void
  polite(message: string): void
  assertive(message: string): void
  /** False under `app.routeAnnouncer: false`: the navigator announces nothing and creates no region. */
  readonly enabled: boolean
  /**
   * A `RouteAnnouncer` calls it when it mounts: the navigator's own region goes away while any is mounted, and comes back when the
   * last remover runs.
   */
  mount(): () => void
  /**
   * A `RouteAnnouncer` calls it as it renders, with a key that is the same for every render of one instance: true for the first key
   * claimed, which alone speaks and holds the id; any other renders an inert element. `release(key)` when it unmounts.
   */
  claim(key: unknown, promote?: () => void): boolean
  release(key: unknown): void
  /** Drops every claim; a server render calls it as it starts, since it has no unmount. */
  releaseAll(): void
  /** The navigator: a navigation that will announce begins; returns its token. */
  begin(): number
  /**
   * The navigator: the navigation `token` announces `message`, or the text a call replaced it with. Ignored when `token` is no longer the current one.
   * A function is called when the text is written, 50 ms later.
   */
  finish(token: number, message: string | (() => string)): void
  /** The navigator: the navigation `token` ended without an announcement; the text a call set during it is dropped. */
  abort(token: number): void
  /** Stops the timer and removes the navigator's own region; the store makes no element and no timer afterwards. */
  dispose(): void
}

/** The state of the page announcer: `message` and `politeness` are the last call, `regions` the text each region shows. */
export interface AnnouncerState {
  message: string
  politeness: AnnouncerPoliteness
  regions: { polite: string; assertive: string }
}

export interface AnnouncerStore {
  get(): AnnouncerState
  subscribe(listener: () => void): () => void
  set(message: string, politeness?: AnnouncerPoliteness): void
  polite(message: string): void
  assertive(message: string): void
  /** An `Announcer` calls it when it mounts: the regions the store made itself go away while any is mounted. */
  mount(): () => void
  dispose(): void
}

/** The methods `useAnnouncer()` returns next to the state, in every adapter. */
export type AnnouncerActions = Pick<AnnouncerStore, "set" | "polite" | "assertive">

/** The methods `useRouteAnnouncer()` returns next to the state, in every adapter. */
export type RouteAnnouncerActions = Pick<RouteAnnouncerStore, "set" | "polite" | "assertive">

/** The props of `RouteAnnouncer` in every adapter; `class` is `className` in React and Preact. */
export interface RouteAnnouncerProps {
  /** Pins the region's `aria-live` and `role`, over the configured one and the one `set` gives. */
  politeness?: RouteAnnouncerPoliteness
  class?: string
  style?: string
}

export const ROUTE_ANNOUNCER_ID = appGlobal("_announcer")
export const ANNOUNCER_POLITE_ID = appGlobal("_announcer_polite")
export const ANNOUNCER_ASSERTIVE_ID = appGlobal("_announcer_assertive")

const GAP = 50
const HIDDEN =
  "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0"
const ROLES = { polite: "status", assertive: "alert" } as const

const routes = new WeakMap<object, RouteAnnouncerStore>()
const pages = new WeakMap<object, AnnouncerStore>()

/** The `role` of a region with `politeness`; none for `"off"`. */
export function announcerRole(politeness: RouteAnnouncerPoliteness): "status" | "alert" | undefined {
  return politeness === "off" ? undefined : ROLES[politeness]
}

/** Hides a region the way a screen reader still reads it. Through `element.style`, which a CSP `style-src` does not govern: the server writes no `style` attribute. */
export function hideAnnouncer(element: HTMLElement): void {
  element.style.cssText = HIDDEN
}

/** Writes `state` to a route announcer region: `aria-live`, `aria-atomic`, `role` and the text. */
export function writeRouteAnnouncer(element: Element, state: RouteAnnouncerState): void {
  element.setAttribute("aria-live", state.politeness)
  element.setAttribute("aria-atomic", "true")
  const role = announcerRole(state.politeness)
  if (role) element.setAttribute("role", role)
  else element.removeAttribute("role")
  element.textContent = state.message
}

function createRegion(id: string, state: RouteAnnouncerState): HTMLElement {
  const element = document.createElement("div")
  element.id = id
  hideAnnouncer(element)
  writeRouteAnnouncer(element, state)
  document.body.append(element)
  return element
}

const hasDocument = () => typeof document !== "undefined" && !!document.body

function configOf(app: AppContext): { enabled: boolean; politeness: RouteAnnouncerPoliteness } {
  const config = app.config.routeAnnouncer
  return { enabled: config !== false, politeness: (config && config.politeness) || "polite" }
}

function listenersOf(): { listeners: Set<() => void>; emit(): void; subscribe(listener: () => void): () => void } {
  const listeners = new Set<() => void>()
  return {
    listeners,
    emit: () => {
      for (const listener of [...listeners]) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/**
 * The route announcer of `app`, one per app. The first call makes it, reading `app.routeAnnouncer`. Every text is cleared and
 * set again 50 ms later, so a text equal to the last one is announced too. On the server (`app.event` is set) it is inert.
 */
export function createRouteAnnouncer(app: AppContext): RouteAnnouncerStore {
  const existing = routes.get(app)
  if (existing) return existing
  const { enabled, politeness: configured } = configOf(app)
  const server = app.event !== undefined
  const { emit, subscribe } = listenersOf()
  let state: RouteAnnouncerState = { message: "", politeness: configured }
  let timer: ReturnType<typeof setTimeout> | undefined
  let own: HTMLElement | undefined
  let mounted = 0
  let disposed = false
  let warned = false
  const claimed = new Map<unknown, (() => void) | undefined>()
  let counter = 0
  let current: number | undefined
  let pending: { message: string; politeness: RouteAnnouncerPoliteness } | undefined

  function change(next: Partial<RouteAnnouncerState>): void {
    const merged = { ...state, ...next }
    if (merged.message === state.message && merged.politeness === state.politeness) return
    state = merged
    if (own) writeRouteAnnouncer(own, state)
    emit()
  }

  function ensureOwn(): void {
    if (own || mounted > 0 || disposed || !enabled || server || !hasDocument()) return
    own = createRegion(ROUTE_ANNOUNCER_ID, state)
  }

  function announce(message: string | (() => string), politeness: RouteAnnouncerPoliteness): void {
    if (disposed) return
    ensureOwn()
    clearTimeout(timer)
    change({ message: "", politeness })
    timer = setTimeout(() => change({ message: typeof message === "function" ? message() : message }), GAP)
  }

  const store: RouteAnnouncerStore = {
    get: () => state,
    subscribe,
    enabled,
    set(message, politeness = configured) {
      if (server) return
      if (current !== undefined) pending = { message, politeness }
      else announce(message, politeness)
    },
    polite: (message) => store.set(message, "polite"),
    assertive: (message) => store.set(message, "assertive"),
    mount() {
      mounted++
      own?.remove?.()
      own = undefined
      let removed = false
      return () => {
        if (removed) return
        removed = true
        if (--mounted === 0) ensureOwn()
      }
    },
    claim(key, promote) {
      claimed.set(key, promote)
      const first = claimed.keys().next().value === key
      if (!first && !warned && (import.meta as { dev?: boolean }).dev === true) {
        warned = true
        logClient("warn", `[hamur] ${diagnostic(HAMUR_W3004, {})}`)
      }
      return first
    },
    release(key) {
      const owned = claimed.keys().next().value === key
      claimed.delete(key)
      if (owned) claimed.values().next().value?.()
    },
    releaseAll() {
      claimed.clear()
    },
    begin() {
      pending = undefined
      return (current = ++counter)
    },
    finish(token, message) {
      if (token !== current) return
      current = undefined
      const replaced = pending
      pending = undefined
      announce(replaced?.message ?? message, replaced?.politeness ?? configured)
    },
    abort(token) {
      if (token !== current) return
      current = undefined
      pending = undefined
    },
    dispose() {
      disposed = true
      clearTimeout(timer)
      timer = undefined
      current = undefined
      pending = undefined
      own?.remove?.()
      own = undefined
    },
  }
  routes.set(app, store)
  return store
}

/**
 * The page announcer of `app`: the regions `#__hamur_announcer_polite` and `#__hamur_announcer_assertive`, fixed in their
 * `aria-live`. The first `set` creates them on `body` unless an `Announcer` renders them.
 */
export function createAnnouncer(app: AppContext): AnnouncerStore {
  const existing = pages.get(app)
  if (existing) return existing
  const server = app.event !== undefined
  const { emit, subscribe } = listenersOf()
  let state: AnnouncerState = { message: "", politeness: "polite", regions: { polite: "", assertive: "" } }
  const timers: Partial<Record<AnnouncerPoliteness, ReturnType<typeof setTimeout>>> = {}
  const own: Partial<Record<AnnouncerPoliteness, HTMLElement>> = {}
  let mounted = 0
  let disposed = false

  function change(next: Partial<AnnouncerState>): void {
    state = { ...state, ...next }
    for (const kind of ["polite", "assertive"] as const) {
      const element = own[kind]
      if (element) element.textContent = state.regions[kind]
    }
    emit()
  }

  function ensureOwn(): void {
    if (mounted > 0 || disposed || !hasDocument()) return
    for (const [kind, id] of [
      ["polite", ANNOUNCER_POLITE_ID],
      ["assertive", ANNOUNCER_ASSERTIVE_ID],
    ] as const) {
      own[kind] ??= createRegion(id, { message: state.regions[kind], politeness: kind })
    }
  }

  const store: AnnouncerStore = {
    get: () => state,
    subscribe,
    set(message, politeness = "polite") {
      if (server || disposed) return
      ensureOwn()
      clearTimeout(timers[politeness])
      change({ message, politeness, regions: { ...state.regions, [politeness]: "" } })
      timers[politeness] = setTimeout(() => {
        delete timers[politeness]
        change({ regions: { ...state.regions, [politeness]: message } })
      }, GAP)
    },
    polite: (message) => store.set(message, "polite"),
    assertive: (message) => store.set(message, "assertive"),
    mount() {
      mounted++
      for (const kind of ["polite", "assertive"] as const) {
        own[kind]?.remove?.()
        delete own[kind]
      }
      let removed = false
      return () => {
        if (removed) return
        removed = true
        // a message still on its way needs a region to be written into
        if (--mounted === 0 && (timers.polite ?? timers.assertive) !== undefined) ensureOwn()
      }
    },
    dispose() {
      disposed = true
      for (const kind of ["polite", "assertive"] as const) {
        clearTimeout(timers[kind])
        delete timers[kind]
        own[kind]?.remove?.()
        delete own[kind]
      }
    },
  }
  pages.set(app, store)
  return store
}

/** Drops the `RouteAnnouncer` claims of `app`; a server render calls it as it starts. */
export function resetAnnouncerClaims(app: AppContext): void {
  routes.get(app)?.releaseAll()
}

/** Stops the timers and removes the regions the stores made, of an app that goes away; makes no store. */
export function disposeAnnouncers(app: AppContext): void {
  routes.get(app)?.dispose()
  pages.get(app)?.dispose()
}

/** `set`, `polite` and `assertive` of `useAnnouncer({ politeness })`: `set` takes `politeness` when its own is absent. */
export function announcerActions(store: AnnouncerStore, politeness: AnnouncerPoliteness = "polite"): AnnouncerActions {
  return {
    set: (message, given = politeness) => store.set(message, given),
    polite: store.polite,
    assertive: store.assertive,
  }
}

function headingText(within: readonly Element[]): string | undefined {
  for (const element of within) {
    const found = element.matches?.("h1") ? [element] : []
    if (element.querySelectorAll) found.push(...element.querySelectorAll("h1"))
    for (const heading of found) {
      const text = (heading.textContent ?? "").replace(/\s+/g, " ").trim()
      if (text) return text
    }
  }
  return undefined
}

/** What a navigation announces: `document.title`, else the first non-empty `h1` among the entering elements (the root when none entered), else `path`. */
export function pageAnnouncement(entering: readonly Element[], root: Element, path: string): string {
  return document.title || headingText(entering.length ? entering : [root]) || path
}

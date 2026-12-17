import type { ResolvedRoute } from "../adapter/types.ts"
import { historyField, scopedApp, sessionKey } from "../shared/app-id.ts"
import { spaLoaderId } from "../shared/spa-loader.ts"

export interface ScrollPosition {
  x: number
  y: number
  /** `scrollLeft` and `scrollTop` of the elements with `data-hamur-scroll-restore="<id>"`, by id. */
  containers?: Record<string, { x: number; y: number }>
}

export const SCROLL_RESTORE_ATTRIBUTE = "data-hamur-scroll-restore"
/** Containers kept per entry; the stored item stays small. */
export const MAX_SCROLL_CONTAINERS = 16
export const MAX_SCROLL_SLOTS = 100

export interface ScrollStore {
  /** Keeps the position of an entry this document scrolled. */
  save(key: string, position: ScrollPosition): void
  /** Keeps a position an earlier document saved; `saved()` does not list it. */
  load(key: string, position: ScrollPosition): void
  get(key: string): ScrollPosition | undefined
  entries(): Array<[string, ScrollPosition]>
  /** The positions `save` kept since the last `drain`, oldest first, and forgets that they are new. */
  drain(): Array<[string, ScrollPosition]>
  readonly size: number
}

/** The `sessionStorage` item that carries the store from one document of the tab to the next. */
export const SCROLL_STORAGE_KEY = sessionKey("scroll")

/** Positions per history entry; the least recently saved entries drop once `limit` is reached. */
export function createScrollStore(limit = MAX_SCROLL_SLOTS): ScrollStore {
  const positions = new Map<string, ScrollPosition>()
  const own = new Set<string>()
  const put = (key: string, position: ScrollPosition) => {
    positions.delete(key)
    positions.set(key, copyPosition(position))
    if (positions.size > limit) {
      const oldest = positions.keys().next().value!
      positions.delete(oldest)
      own.delete(oldest)
    }
  }
  return {
    save(key, position) {
      put(key, position)
      own.add(key)
    },
    load(key, position) {
      put(key, position)
      own.delete(key)
    },
    get: (key) => positions.get(key),
    entries: () => [...positions],
    drain() {
      const saved = [...positions].filter(([key]) => own.has(key))
      own.clear()
      return saved
    },
    get size() {
      return positions.size
    },
  }
}

function copyPosition({ x, y, containers }: ScrollPosition): ScrollPosition {
  return { x, y, containers: containersOf(containers) }
}

/** A copy of `value` holding at most `MAX_SCROLL_CONTAINERS` entries with finite numbers; `undefined` when none is left. Reads storage, so it trusts nothing. */
export function containersOf(value: unknown): ScrollPosition["containers"] {
  const kept: NonNullable<ScrollPosition["containers"]> = Object.create(null)
  let count = 0
  for (const [id, at] of Object.entries(Object(value))) {
    if (count === MAX_SCROLL_CONTAINERS) break
    const { x, y } = (at ?? {}) as { x: number; y: number }
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    kept[id] = { x, y }
    count++
  }
  return count ? kept : undefined
}

type ContainerRoot = Pick<ParentNode, "querySelectorAll">

function containerElements(root: ContainerRoot): Map<string, Element> {
  const found = new Map<string, Element>()
  if (typeof root?.querySelectorAll !== "function") return found
  for (const element of Array.from(root.querySelectorAll(`[${SCROLL_RESTORE_ATTRIBUTE}]`))) {
    const id = element.getAttribute(SCROLL_RESTORE_ATTRIBUTE)
    if (id && !found.has(id)) found.set(id, element)
  }
  return found
}

/** The scroll offsets of the containers in `root` by id, at most `MAX_SCROLL_CONTAINERS`; the first element of a repeated id wins. */
export function readContainers(root: ContainerRoot): ScrollPosition["containers"] {
  const read: NonNullable<ScrollPosition["containers"]> = Object.create(null)
  let count = 0
  for (const [id, element] of containerElements(root)) {
    if (count++ === MAX_SCROLL_CONTAINERS) break
    read[id] = { x: element.scrollLeft, y: element.scrollTop }
  }
  return count ? read : undefined
}

/** Scrolls the containers in `root` that `containers` names, instantly unless `behavior` says otherwise; a saved id with no element in `root` is skipped, and with `untouched` so is one that is not at 0, 0. */
export function restoreContainers(
  root: ContainerRoot,
  containers: ScrollPosition["containers"],
  { untouched = false, behavior = "instant" }: { untouched?: boolean; behavior?: ScrollBehavior } = {},
): void {
  if (!containers) return
  for (const [id, element] of containerElements(root)) {
    const at = containers[id]
    if (!at || (untouched && (element.scrollLeft !== 0 || element.scrollTop !== 0))) continue
    element.scrollTo({ left: at.x, top: at.y, behavior })
  }
}

/** The first element of `root` with `data-hamur-scroll-restore="<id>"`. */
export function containerElement(root: ContainerRoot, id: string): Element | undefined {
  return containerElements(root).get(id)
}

/** The slots and positions the previous document of the tab wrote, oldest first; an item that is broken or has storage that throws gives none, and a position that is not two finite numbers is dropped. */
export function readStoredScroll(): Array<[string, ScrollPosition]> {
  const stored: Array<[string, ScrollPosition]> = []
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(SCROLL_STORAGE_KEY) ?? "[]")
    for (const item of Array.isArray(parsed) ? parsed : []) {
      const [slot, at] = Array.isArray(item)
        ? (item as [unknown, { x?: unknown; y?: unknown; containers?: unknown }?])
        : []
      if (typeof slot !== "string" || !at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) continue
      stored.push([slot, { x: at.x as number, y: at.y as number, containers: containersOf(at.containers) }])
    }
  } catch {}
  return stored
}

/** Puts what the previous document wrote into `store`. */
export function loadScroll(store: ScrollStore): void {
  for (const [slot, position] of readStoredScroll()) store.load(slot, position)
}

/** Writes what this document saved since it last wrote, after what is stored now: a page the back/forward cache gives back holds an older copy than the documents that ran meanwhile. */
export function persistScroll(store: ScrollStore, limit = MAX_SCROLL_SLOTS): void {
  const saved = store.drain()
  const own = new Set(saved.map(([slot]) => slot))
  const merged = [...readStoredScroll().filter(([slot]) => !own.has(slot)), ...saved].slice(-limit)
  try {
    sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(merged))
  } catch {}
}

/** What `restoreScrollEarly` did: the position it scrolled to and the one the window was at afterwards. */
export interface EarlyScroll {
  x: number
  y: number
  reached: boolean
  at: { x: number; y: number }
}

let early: EarlyScroll | undefined

/** The first act of a client entry: scrolls the window to the saved position of a reload or back/forward load of a server-rendered page; WebKit restores only after `load`, when the navigator has taken scroll restoration over. */
export function restoreScrollEarly({
  rootId,
  navigation,
}: {
  rootId: string
  navigation?: { scrollKey?: "entry" | "path" }
}): void {
  early = undefined
  if (scopedApp() || typeof document === "undefined") return
  const type = (globalThis.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined)
    ?.type
  if (type !== "reload" && type !== "back_forward") return
  const root = document.getElementById(rootId)
  if (!root?.hasChildNodes() || document.getElementById(spaLoaderId())) return
  const key = (history.state as Record<string, unknown> | null)?.[historyField("Key")]
  if (key === undefined && location.hash) return
  const slot = navigation?.scrollKey === "path" ? location.pathname : key
  const saved = readStoredScroll().findLast(([stored]) => stored === slot)
  if (!saved) return
  const { x, y } = saved[1]
  scrollTo({ left: x, top: y, behavior: "instant" })
  early = { x, y, reached: Math.abs(scrollX - x) < 1 && Math.abs(scrollY - y) < 1, at: { x: scrollX, y: scrollY } }
}

/** What `restoreScrollEarly` did for this document, once. */
export function takeEarlyScroll(): EarlyScroll | undefined {
  const taken = early
  early = undefined
  return taken
}

export type ScrollAction =
  | { type: "position"; x: number; y: number; containers?: ScrollPosition["containers"]; behavior?: ScrollBehavior }
  | { type: "hash"; id: string; behavior?: ScrollBehavior }
  | { type: "top"; container?: string; behavior?: ScrollBehavior }
  | { type: "none" }

export interface ScrollInput {
  /** The `scroll` option of `navigate`; `false` keeps the position. Ignored for back and forward. */
  scroll?: boolean
  hash: string
  saved?: ScrollPosition
  popstate: boolean
  /** `app.navigation.scrollKey: "path"`: `saved` is also restored on a push. */
  pathKey?: boolean
  to?: Pick<ResolvedRoute, "name" | "meta">
  from?: ResolvedRoute
  /** Told once a `meta.scrollToTop` is neither a boolean nor a function, returned a non-boolean or threw; the navigation scrolls to the top then. */
  report?: (key: string, message: string) => void
}

/** The saved position a navigation restores: back and forward always, a push only under `scrollKey: "path"` without a `#hash` or `scroll: false`. */
export function restoredPosition({ popstate, scroll, hash, saved, pathKey }: ScrollInput): ScrollPosition | undefined {
  if (!saved) return
  if (popstate) return saved
  return pathKey && scroll !== false && !hashId(hash) ? saved : undefined
}

/** Whether a navigation into `to` goes to the top: `false` only when `meta.scrollToTop` is `false` or a function that returns `false`. */
export function scrollsToTop({ to, from, report }: Pick<ScrollInput, "to" | "from" | "report">): boolean {
  const value: unknown = to?.meta?.scrollToTop
  const dev = (import.meta as { dev?: boolean }).dev === true
  if (typeof value === "function") {
    try {
      const answer: unknown = value(to, from)
      if (typeof answer === "boolean") return answer
      if (dev)
        report?.(
          `scrollToTop:${to!.name}`,
          `meta.scrollToTop of ${to!.name} returned ${typeof answer}, not a boolean; ignored`,
        )
    } catch (error) {
      if (dev)
        report?.(
          `scrollToTop:${to!.name}`,
          `meta.scrollToTop of ${to!.name} threw ${error instanceof Error ? error.message : String(error)}; the navigation scrolls to the top`,
        )
    }
    return true
  }
  if (dev && value !== undefined && typeof value !== "boolean")
    report?.(`scrollToTop:${to!.name}`, `meta.scrollToTop of ${to!.name} is not a boolean or a function; ignored`)
  return value !== false
}

/** The saved position on back/forward (and on a push under `scrollKey: "path"`), else the `#hash` element, else the position when `scrollToTop` is false, else the top. */
export function scrollAction(input: ScrollInput): ScrollAction {
  const restored = restoredPosition(input)
  if (restored) return { type: "position", ...restored }
  if (!input.popstate && input.scroll === false) return { type: "none" }
  const id = hashId(input.hash)
  if (id) return { type: "hash", id }
  return scrollsToTop(input) ? { type: "top" } : { type: "none" }
}

type FragmentRoot = Pick<Document, "getElementById" | "getElementsByName">

/** What a fragment names in `root`, as HTML defines it: the element with that id, else with that name, else the top for an empty fragment and for `top` in any ASCII case. */
export function indicatedPart(root: FragmentRoot, id: string): Element | "top" | undefined {
  if (id === "") return "top"
  const element = root.getElementById(id) ?? root.getElementsByName(id)[0]
  if (element) return element
  return id.toLowerCase() === "top" ? "top" : undefined
}

/** Where a navigation to the fragment `id` scrolls: its part, else, on the page on screen (`staying`), nowhere, as in a browser, and on another page the top. */
export function hashScroll(root: FragmentRoot, id: string, staying: boolean): Element | "top" | "none" {
  return indicatedPart(root, id) ?? (staying ? "none" : "top")
}

export function hashId(hash: string): string {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

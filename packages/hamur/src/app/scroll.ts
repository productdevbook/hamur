import type { ResolvedRoute } from "../adapter/types.ts"

export interface ScrollPosition {
  x: number
  y: number
  /** `scrollLeft` and `scrollTop` of the elements with `data-hamur-scroll-restore="<id>"`, by id. */
  containers?: Record<string, { x: number; y: number }>
}

export const SCROLL_RESTORE_ATTRIBUTE = "data-hamur-scroll-restore"
/** Containers kept per entry; the history state that carries them across a reload stays small. */
export const MAX_SCROLL_CONTAINERS = 16

export interface ScrollStore {
  save(key: string, position: ScrollPosition): void
  get(key: string): ScrollPosition | undefined
  readonly size: number
}

/** Positions per history entry; the least recently saved entries drop once `limit` is reached. */
export function createScrollStore(limit = 100): ScrollStore {
  const positions = new Map<string, ScrollPosition>()
  return {
    save(key, position) {
      positions.delete(key)
      positions.set(key, copyPosition(position))
      if (positions.size > limit) positions.delete(positions.keys().next().value!)
    },
    get: (key) => positions.get(key),
    get size() {
      return positions.size
    },
  }
}

function copyPosition({ x, y, containers }: ScrollPosition): ScrollPosition {
  return { x, y, containers: containersOf(containers) }
}

/** A copy of `value` holding at most `MAX_SCROLL_CONTAINERS` entries with finite numbers; `undefined` when none is left. Reads history state, so it trusts nothing. */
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

/** Sets the offsets of the containers in `root` that `containers` names; a saved id with no element in `root` is skipped. */
export function restoreContainers(root: ContainerRoot, containers: ScrollPosition["containers"]): void {
  if (!containers) return
  for (const [id, element] of containerElements(root)) {
    const at = containers[id]
    if (!at) continue
    element.scrollLeft = at.x
    element.scrollTop = at.y
  }
}

/** The first element of `root` with `data-hamur-scroll-restore="<id>"`. */
export function containerElement(root: ContainerRoot, id: string): Element | undefined {
  return containerElements(root).get(id)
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

export function hashId(hash: string): string {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

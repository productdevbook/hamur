import { withBase, withoutBase } from "./location.ts"
import type { NavigationState } from "./navigator/index.ts"

export const PENDING_CLASS_ATTRIBUTE = "data-hamur-pending-class"

const DEFAULT_CLASS = "router-link-pending"
const MARKED = ["a[data-hamur-prefetch]", `a[${PENDING_CLASS_ATTRIBUTE}]`]
const RELATIVE = ':not([href^="/"], [href^="#"], [href*=":"])'

const quoted = (value: string) => `"${value.replace(/["\\]/g, "\\$&")}"`

/** The anchors whose `href` can name one of `targets`: by path, origin and path, `#path` of the hash history, or page-relative. */
function candidates(targets: Array<string | undefined>, baseURL: string): string {
  const base = typeof location === "object" && location !== null ? location.href : "http://hamur"
  const prefixes = new Set<string>()
  for (const to of targets) {
    if (to === undefined) continue
    let url: URL
    try {
      url = new URL(to, base)
    } catch {
      continue
    }
    prefixes.add(url.pathname)
    prefixes.add(`${url.origin}${url.pathname}`)
    prefixes.add(`#${withoutBase(url.pathname, baseURL)}`)
  }
  const selectors: string[] = []
  for (const anchor of MARKED) {
    for (const prefix of prefixes) selectors.push(`${anchor}[href^=${quoted(prefix)}]`)
    selectors.push(`${anchor}${RELATIVE}`)
  }
  return selectors.join(", ")
}

function pathAndQuery(href: string, base: string, baseURL: string): string | undefined {
  try {
    const url = new URL(href.startsWith("#/") ? withBase(href.slice(1), baseURL) : href, base)
    return `${url.origin}${url.pathname}${url.search}`
  } catch {
    return undefined
  }
}

/**
 * Whether a navigation is in flight to `href` (path and query; the hash is left out). The one rule of the navigator's anchor marks and `useLinkStatus()`.
 * `baseURL` puts a hash-history `#/path` under the base, as `state.to` is. `state.requested`, the URL before a rewrite or a canonical redirect, matches too.
 */
export function linkPending(
  href: string,
  state: Pick<NavigationState, "state" | "to" | "requested">,
  baseURL = "/",
): boolean {
  if (state.state !== "loading" || state.to === undefined) return false
  const base = typeof location === "object" && location !== null ? location.href : "http://hamur"
  const target = pathAndQuery(href, base, baseURL)
  if (target === undefined) return false
  return [state.to, state.requested].some((to) => to !== undefined && pathAndQuery(to, base, baseURL) === target)
}

export interface PendingAnchor {
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  classList: { add(...tokens: string[]): void; remove(...tokens: string[]): void; contains(token: string): boolean }
}

export interface PendingRoot {
  querySelectorAll?(selector: string): ArrayLike<unknown>
}

export interface LinkMarks {
  /** Marks the anchors `linkPending` matches for `state` and unmarks the others; every anchor is unmarked once the state is not loading. Only anchors whose `href` can name `state.to` or `state.requested` are read. */
  sync(state: NavigationState): void
  clear(): void
}

interface Mark {
  busy: boolean
  classes: string[]
}

const isAnchor = (value: unknown): value is PendingAnchor => {
  const anchor = value as Partial<PendingAnchor> | null
  return (
    !!anchor &&
    typeof anchor.getAttribute === "function" &&
    typeof anchor.setAttribute === "function" &&
    typeof anchor.removeAttribute === "function" &&
    typeof anchor.classList?.add === "function" &&
    typeof anchor.classList.remove === "function" &&
    typeof anchor.classList.contains === "function"
  )
}

/** Sets `aria-busy="true"` and the `data-hamur-pending-class` class on the anchors of the navigation in flight, and undoes only what it set. */
export function createLinkMarks(root: PendingRoot, baseURL = "/"): LinkMarks {
  const marked = new Map<PendingAnchor, Mark>()

  function apply(anchor: PendingAnchor, mark: Mark | undefined): Mark {
    const next = mark ?? { busy: false, classes: [] }
    if (!mark) {
      next.busy = anchor.getAttribute("aria-busy") === null
      const given = (anchor.getAttribute(PENDING_CLASS_ATTRIBUTE) ?? DEFAULT_CLASS).split(/\s+/).filter(Boolean)
      next.classes = given.filter((token) => !anchor.classList.contains(token))
    }
    if (next.busy && anchor.getAttribute("aria-busy") === null) anchor.setAttribute("aria-busy", "true")
    for (const token of next.classes) if (!anchor.classList.contains(token)) anchor.classList.add(token)
    return next
  }

  function release(anchor: PendingAnchor, mark: Mark): void {
    if (mark.busy && anchor.getAttribute("aria-busy") === "true") anchor.removeAttribute("aria-busy")
    if (mark.classes.length) anchor.classList.remove(...mark.classes)
  }

  function clear(): void {
    for (const [anchor, mark] of marked) release(anchor, mark)
    marked.clear()
  }

  return {
    clear,
    sync(state) {
      if (state.state !== "loading") return clear()
      const found =
        typeof root.querySelectorAll === "function"
          ? Array.from(root.querySelectorAll(candidates([state.to, state.requested], baseURL))).filter(isAnchor)
          : []
      const wanted = new Set<PendingAnchor>()
      for (const anchor of [...found, ...marked.keys()]) {
        if (wanted.has(anchor)) continue
        const href = anchor.getAttribute("href")
        if (href !== null && linkPending(href, state, baseURL)) wanted.add(anchor)
      }
      for (const [anchor, mark] of marked) {
        if (wanted.has(anchor)) continue
        release(anchor, mark)
        marked.delete(anchor)
      }
      for (const anchor of wanted) marked.set(anchor, apply(anchor, marked.get(anchor)))
    },
  }
}

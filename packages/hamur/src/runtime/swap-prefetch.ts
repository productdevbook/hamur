import { linkHref, linkOf, linkOption, type LinkElement } from "../app/anchor.ts"
import { noteCall } from "../app/authz.ts"
import { DATA_PREFETCH_TTL, canAutoPrefetch, prefetchDelayOf, prefetchMode } from "../app/prefetch.ts"
import { withoutHash } from "./without-hash.ts"

/** The answer to a prefetch; `sent` is the number its request was sent with (`noteCall`). */
export interface HeldDocument<T> {
  sent: number
  document: Promise<T | undefined>
}

export interface HeldDocuments<T> {
  /** Fetches the document at `url` unless a fresh answer is held or on its way. */
  hold(url: URL): void
  /** Hands out and removes the fresh answer of `url`: a swap moves its nodes into the page, so it serves one. */
  take(url: URL): HeldDocument<T> | undefined
  clear(): void
}

/** One answer per URL, the hash aside, for `ttl` ms; one that fails, or that `fits` says no swap can show, is not kept. */
export function createHeldDocuments<T>(
  load: (url: URL) => Promise<T | undefined>,
  fits: (document: T) => boolean,
  { ttl = DATA_PREFETCH_TTL, now = Date.now }: { ttl?: number; now?: () => number } = {},
): HeldDocuments<T> {
  const entries = new Map<string, { at: number; held: HeldDocument<T> }>()
  const sweep = () => {
    for (const [key, { at }] of entries) if (now() - at >= ttl) entries.delete(key)
  }
  return {
    hold(url) {
      sweep()
      const key = withoutHash(url.href)
      if (entries.has(key)) return
      const entry = { at: now(), held: { sent: noteCall(), document: load(url) } }
      entries.set(key, entry)
      const drop = () => {
        if (entries.get(key) === entry) entries.delete(key)
      }
      entry.held.document.then((document) => {
        if (document === undefined || !fits(document)) drop()
      }, drop)
    },
    take(url) {
      sweep()
      const key = withoutHash(url.href)
      const held = entries.get(key)?.held
      entries.delete(key)
      return held
    },
    clear: () => entries.clear(),
  }
}

/**
 * Calls `hold` with the URL of each link that asks for a `hover` or `tap` prefetch and that `target` gives a URL, at the moments
 * the navigator prefetches. `visible` and `render` do nothing: the document of a link runs its `load`, which a link in view never does.
 */
export function watchSwapLinks(target: (anchor: LinkElement) => URL | undefined, hold: (url: URL) => void): void {
  const timers = new Map<LinkElement, ReturnType<typeof setTimeout>>()
  let pressed: LinkElement | undefined
  let hovered: LinkElement | undefined
  const wants = (anchor: LinkElement, trigger: "hover" | "tap"): boolean => {
    const mode = linkOption(anchor, "data-hamur-prefetch")
    return mode !== null && prefetchMode(mode)[trigger]
  }
  const connection = () =>
    (globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection
  const onHover = (event: Event) => {
    const anchor = linkOf(event)
    if (!anchor || timers.has(anchor) || !wants(anchor, "hover") || !canAutoPrefetch(connection())) return
    const href = linkHref(anchor)
    const start = () => {
      timers.delete(anchor)
      const url = anchor.isConnected && linkHref(anchor) === href ? target(anchor) : undefined
      if (!url) return
      hovered = anchor
      hold(url)
    }
    const delay = prefetchDelayOf(linkOption(anchor, "data-hamur-prefetch-delay"))
    if (delay) timers.set(anchor, setTimeout(start, delay))
    else start()
  }
  const onLeave = (event: Event) => {
    const anchor = linkOf(event)
    const timer = anchor && timers.get(anchor)
    if (timer === undefined) return
    const next = (event as MouseEvent).relatedTarget as Node | null
    if (next && anchor!.contains(next)) return
    clearTimeout(timer)
    timers.delete(anchor!)
  }
  document.addEventListener("mouseover", onHover)
  document.addEventListener("focusin", (event) => {
    if (linkOf(event) !== pressed) onHover(event)
  })
  document.addEventListener("mouseout", onLeave)
  document.addEventListener("focusout", onLeave)
  // A press focuses the link it is over, which the hover prefetched.
  document.addEventListener("mousedown", (event) => void (pressed = linkOf(event)))
  document.addEventListener("mouseup", () => void (pressed = undefined))
  // A tap predicts the click and fetches what it would, so the data saver does not hold it back.
  const onTap = (event: Event) => {
    const anchor = linkOf(event)
    if (!anchor || anchor === hovered || !wants(anchor, "tap")) return
    const url = target(anchor)
    if (url) hold(url)
  }
  document.addEventListener(typeof PointerEvent === "function" ? "pointerdown" : "touchstart", onTap, { passive: true })
}

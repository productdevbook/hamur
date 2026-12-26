import { appGlobal, nearestRoot, nodePath } from "../../shared/app-id.ts"
import { linkHref, linkOption, type LinkElement } from "../anchor.ts"
import { withBase } from "../location.ts"
import type { NavigatorState } from "./state.ts"
import {
  canAutoPrefetch,
  createPrefetchQueue,
  prefetchDelayOf,
  prefetchMode,
  type PrefetchOptions,
  type PrefetchResult,
} from "../prefetch.ts"

/** What link prefetch reads of `createNavigator`'s closure: `destroyed` on the navigator state. */
export interface PrefetchState {
  readonly dom: boolean
  readonly hashed: boolean
  readonly baseURL: string
  readonly root: Element
  readonly roots: WeakSet<object> | undefined
  readonly appId: string
  readonly dataPrefetch: boolean
  readonly cleanups: Array<() => void>
  readonly state: NavigatorState
  prefetch(to: string, options?: PrefetchOptions, asDocument?: boolean, visible?: boolean): Promise<PrefetchResult>
  listen<K extends keyof DocumentEventMap>(type: K, handler: (event: DocumentEventMap[K]) => void): void
  anchorOf(event: Event): LinkElement | undefined
  speculated(anchor: Element): boolean
}

export function createPrefetch(context: PrefetchState) {
  const {
    dom,
    hashed,
    baseURL,
    root,
    roots,
    appId,
    dataPrefetch,
    cleanups,
    prefetch,
    listen,
    anchorOf,
    speculated,
    state,
  } = context
  /** The target of an anchor's `href`; under the hash history `#/about` is the app path `/about`. */
  const anchorTarget = (href: string) => (hashed && href.startsWith("#/") ? withBase(href.slice(1), baseURL) : href)
  const prefetchedMarks = new WeakMap<Element, { href: string; classes: string[] }>()
  let hrefWatch: MutationObserver | undefined
  function unmarkPrefetched(anchor: Element): void {
    const mark = prefetchedMarks.get(anchor)
    if (!mark) return
    prefetchedMarks.delete(anchor)
    anchor.classList.remove(...mark.classes)
  }
  /** Prefetches an anchor's target and adds its `data-hamur-prefetched-class` classes once it loaded, for as long as its `href` stays the same. */
  async function prefetchAnchor(
    anchor: Element,
    href: string,
    options: PrefetchOptions,
    visible = false,
  ): Promise<void> {
    const result = await prefetch(anchorTarget(href), options, anchor.hasAttribute("data-hamur-reload"), visible)
    if (state.destroyed) return
    const wanted = anchor.getAttribute("data-hamur-prefetched-class")?.split(/\s+/).filter(Boolean)
    if (
      !wanted?.length ||
      (result.type !== "loaded" && result.type !== "chunks") ||
      anchor.getAttribute("href") !== href
    )
      return
    const added = wanted.filter((token) => !anchor.classList.contains(token))
    anchor.classList.add(...added)
    prefetchedMarks.set(anchor, { href, classes: [...(prefetchedMarks.get(anchor)?.classes ?? []), ...added] })
    if (hrefWatch || !dom || typeof MutationObserver === "undefined" || !document.body) return
    hrefWatch = new MutationObserver((records) => {
      for (const { target } of records) {
        const mark = prefetchedMarks.get(target as Element)
        if (mark && (target as Element).getAttribute("href") !== mark.href) unmarkPrefetched(target as Element)
      }
    })
    hrefWatch.observe(document.body, { attributes: true, attributeFilter: ["href"], subtree: true })
    cleanups.push(() => hrefWatch?.disconnect())
  }
  let visibleStarted: (anchor: Element) => void = () => {}
  const visibleQueue = createPrefetchQueue<Element>(async (anchor) => {
    visibleStarted(anchor)
    const href = anchor.getAttribute("href")
    if (href) await prefetchAnchor(anchor, href, { data: false }, true)
  })
  const chunkGraphPrefetch = () =>
    (globalThis as unknown as Record<string, (() => void) | undefined>)[appGlobal("_prefetch", appId)]
  let chunkScan = false
  const chunkQueue = createPrefetchQueue<true>(async () => {
    chunkScan = false
    chunkGraphPrefetch()?.()
  })
  /** Once the page on screen has mounted or navigated, adds the `prefetch` links of the dynamic imports of its chunks at idle time. */
  function prefetchChunkGraph(): void {
    if (!dom || chunkScan || state.destroyed || !chunkGraphPrefetch() || !autoPrefetch()) return
    chunkScan = true
    chunkQueue.add(true)
  }
  const hoverTimers = new Map<Element, ReturnType<typeof setTimeout>>()
  function clearHoverTimers(): void {
    for (const timer of hoverTimers.values()) clearTimeout(timer)
    hoverTimers.clear()
  }
  let observeAgain: (anchors: Element[]) => void = () => {}
  const autoPrefetch = () =>
    canAutoPrefetch(
      (globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection,
    )

  /** Starts hover, focus, tap, visible and render prefetch of the app's links. */
  function watchLinks(): void {
    let pressed: Element | undefined
    let hoverPrefetched: Element | undefined
    const onHover = (event: Event) => {
      const anchor = anchorOf(event)
      const href = anchor && linkHref(anchor)
      const mode = anchor && linkOption(anchor, "data-hamur-prefetch")
      if (
        !href ||
        mode == null ||
        !prefetchMode(mode).hover ||
        hoverTimers.has(anchor!) ||
        speculated(anchor!) ||
        !autoPrefetch()
      )
        return
      const delay = prefetchDelayOf(linkOption(anchor!, "data-hamur-prefetch-delay"))
      if (!delay) {
        hoverPrefetched = anchor!
        return void prefetchAnchor(anchor!, href, { data: dataPrefetch })
      }
      hoverTimers.set(
        anchor!,
        setTimeout(() => {
          hoverTimers.delete(anchor!)
          if (!anchor!.isConnected || linkHref(anchor!) !== href) return
          hoverPrefetched = anchor!
          void prefetchAnchor(anchor!, href, { data: dataPrefetch })
        }, delay),
      )
    }
    const onLeave = (event: Event) => {
      const anchor = anchorOf(event)
      const timer = anchor && hoverTimers.get(anchor)
      if (timer === undefined) return
      const next = (event as MouseEvent).relatedTarget as Node | null
      if (next && typeof anchor!.contains === "function" && anchor!.contains(next)) return
      clearTimeout(timer)
      hoverTimers.delete(anchor!)
    }
    listen("mouseover", onHover)
    listen("focusin", (event) => void (anchorOf(event) === pressed || onHover(event)))
    listen("mouseout", onLeave)
    listen("focusout", onLeave)
    // A press focuses the link it is over; the hover has prefetched it, and a second request can only repeat a refused answer before the click.
    listen("mousedown", (event) => void (pressed = anchorOf(event)))
    listen("mouseup", () => void (pressed = undefined))
    cleanups.push(clearHoverTimers)
    // tap predicts the click about 100 ms later and fetches what it would, so canAutoPrefetch does not hold it back; a link the hover prefetched is not asked again.
    const onTap = (event: Event) => {
      const anchor = anchorOf(event)
      const href = anchor && linkHref(anchor)
      const mode = anchor && linkOption(anchor, "data-hamur-prefetch")
      if (href && mode != null && prefetchMode(mode).tap && anchor !== hoverPrefetched && !speculated(anchor!))
        void prefetchAnchor(anchor!, href, { data: dataPrefetch })
    }
    listen(typeof PointerEvent === "function" ? "pointerdown" : "touchstart", onTap)

    if (dom && dataPrefetch && typeof IntersectionObserver !== "undefined") {
      const seen = new WeakSet<Element>()
      const queue = (anchor: Element) => {
        if (anchor.getAttribute("href") && !speculated(anchor) && autoPrefetch()) visibleQueue.add(anchor)
      }
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          visibleQueue.remove(entry.target)
          if (entry.isIntersecting) queue(entry.target)
        }
      })
      visibleStarted = (anchor) => observer.unobserve(anchor)
      const scan = (within: ParentNode) => {
        for (const anchor of within.querySelectorAll<HTMLAnchorElement>(
          "a[data-hamur-prefetch], [data-hamur-prefetch] a[href]",
        )) {
          if (seen.has(anchor) || (roots && nearestRoot(nodePath(anchor), roots) !== root)) continue
          const mode = prefetchMode(linkOption(anchor, "data-hamur-prefetch"))
          if (!mode.render && !mode.visible) continue
          seen.add(anchor)
          if (mode.render) queue(anchor)
          else observer.observe(anchor)
        }
      }
      const scope = roots ? root : document
      scan(scope)
      observeAgain = (anchors) => {
        for (const anchor of anchors) {
          if (!anchor.isConnected) continue
          if (prefetchMode(linkOption(anchor, "data-hamur-prefetch")).render) queue(anchor)
          else {
            observer.unobserve(anchor)
            observer.observe(anchor)
          }
        }
      }
      let scanning = false
      let closed = false
      const mutations = new MutationObserver((records) => {
        for (const { type, target } of records) {
          if (type !== "attributes" || !seen.delete(target as Element)) continue
          observer.unobserve(target as Element)
          visibleQueue.remove(target as Element)
        }
        if (scanning) return
        scanning = true
        requestAnimationFrame(() => {
          scanning = false
          if (!closed) scan(scope)
        })
      })
      mutations.observe(roots ? root : document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href"],
      })
      cleanups.push(() => {
        closed = true
        observer.disconnect()
        mutations.disconnect()
      })
    }
  }

  return {
    visibleQueue,
    chunkQueue,
    hoverTimers,
    clearHoverTimers,
    prefetchChunkGraph,
    observeAgain: (anchors: Element[]) => observeAgain(anchors),
    watchLinks,
  }
}

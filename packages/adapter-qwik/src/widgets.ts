import {
  createAnnouncer,
  createLoadingIndicator,
  createRouteAnnouncer,
  hideAnnouncer,
  paintLoadingIndicator,
  writeRouteAnnouncer,
} from "hamur/adapter"
import type { ClientContext, LoadingIndicatorOptions, RouteAnnouncerPoliteness } from "hamur/adapter"

/** The attributes `LoadingIndicator`, `RouteAnnouncer` and `Announcer` mark their element with, for the client module to find. */
export const LOADING_INDICATOR = "data-hamur-loading-indicator"
export const ROUTE_ANNOUNCER = "data-hamur-route-announcer"
export const ANNOUNCER = "data-hamur-announcer"
/** The key a `RouteAnnouncer` claimed with, which the client holds for one the server rendered. */
export const ROUTE_ANNOUNCER_CLAIM = "data-hamur-claim"

const SELECTOR = `[${LOADING_INDICATOR}], [${ROUTE_ANNOUNCER}], [${ANNOUNCER}]`

const connected = new Map<Element, () => void>()

const numberOf = (element: Element, name: string): number | undefined => {
  const value = element.getAttribute(name)
  return value === null || value === "" ? undefined : Number(value)
}

/** Qwik's server render writes `class=""` and `style=""` for a prop that was not given, so an empty attribute is none. */
const unstyled = (element: Element) => !element.getAttribute("class") && !element.getAttribute("style")

function connect(element: HTMLElement, ctx: ClientContext, served: boolean): () => void {
  if (element.hasAttribute(LOADING_INDICATOR)) {
    const options: LoadingIndicatorOptions = {}
    const duration = numberOf(element, "data-duration")
    const throttle = numberOf(element, "data-throttle")
    if (duration !== undefined) options.duration = duration
    if (throttle !== undefined) options.throttle = throttle
    const look = {
      color: element.getAttribute("data-color") ?? undefined,
      errorColor: element.getAttribute("data-error-color") ?? undefined,
      height: numberOf(element, "data-height"),
    }
    const store = createLoadingIndicator(ctx.app, options)
    const paint = () => paintLoadingIndicator(element, store.get(), look)
    paint()
    const unsubscribe = store.subscribe(paint)
    const unfollow = store.follow(ctx.navigator)
    return () => {
      unsubscribe()
      unfollow()
    }
  }
  if (element.hasAttribute(ROUTE_ANNOUNCER)) {
    const store = createRouteAnnouncer(ctx.app)
    if (unstyled(element)) hideAnnouncer(element)
    const unmount = store.mount()
    const claim = element.getAttribute(ROUTE_ANNOUNCER_CLAIM) ?? element
    if (served) store.claim(claim)
    const write = () => {
      const { message, politeness } = store.get()
      const pinned = (element.getAttribute(ROUTE_ANNOUNCER) || undefined) as RouteAnnouncerPoliteness | undefined
      writeRouteAnnouncer(element, { message, politeness: pinned ?? politeness })
    }
    const unsubscribe = store.subscribe(write)
    return () => {
      unsubscribe()
      unmount()
      if (served) store.release(claim)
    }
  }
  const kind = element.getAttribute(ANNOUNCER) === "assertive" ? "assertive" : "polite"
  const store = createAnnouncer(ctx.app)
  hideAnnouncer(element)
  const unmount = store.mount()
  const write = () => void (element.textContent = store.get().regions[kind])
  const unsubscribe = store.subscribe(write)
  return () => {
    unsubscribe()
    unmount()
  }
}

/**
 * Binds each `LoadingIndicator`, `RouteAnnouncer` and `Announcer` of the root to Hamur's stores, and unbinds those that left
 * the document: the client module does it when it starts and after each render, so no Qwik code loads for them. `served` marks
 * the start of a server-rendered page: its `RouteAnnouncer` holds the claim, so one a component renders later is inert.
 */
export function connectWidgets(ctx: ClientContext, served = false): void {
  for (const [element, disconnect] of connected)
    if (!element.isConnected) {
      disconnect()
      connected.delete(element)
    }
  for (const element of ctx.root.querySelectorAll<HTMLElement>(SELECTOR))
    if (!connected.has(element)) connected.set(element, connect(element, ctx, served))
}

const watched = new WeakSet<Element>()

const holdsWidget = (node: Node): boolean =>
  node instanceof Element && (node.matches(SELECTOR) || node.querySelector(SELECTOR) !== null)

/** Connects the widgets a component's own render inserts into the root, and disconnects those it removes, which no navigation reports. */
export function watchWidgets(ctx: ClientContext): void {
  if (watched.has(ctx.root) || typeof MutationObserver !== "function") return
  watched.add(ctx.root)
  let scheduled = false
  new MutationObserver((records) => {
    if (scheduled || !records.some((record) => [...record.addedNodes, ...record.removedNodes].some(holdsWidget))) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      connectWidgets(ctx)
    })
  }).observe(ctx.root, { childList: true, subtree: true })
}

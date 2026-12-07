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

const SELECTOR = `[${LOADING_INDICATOR}], [${ROUTE_ANNOUNCER}], [${ANNOUNCER}]`

const connected = new Map<Element, () => void>()

const numberOf = (element: Element, name: string): number | undefined => {
  const value = element.getAttribute(name)
  return value === null || value === "" ? undefined : Number(value)
}

const unstyled = (element: Element) => !element.hasAttribute("class") && !element.hasAttribute("style")

function connect(element: HTMLElement, ctx: ClientContext): () => void {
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
    const pinned = (element.getAttribute(ROUTE_ANNOUNCER) || undefined) as RouteAnnouncerPoliteness | undefined
    if (unstyled(element)) hideAnnouncer(element)
    const unmount = store.mount()
    const write = () => {
      const { message, politeness } = store.get()
      writeRouteAnnouncer(element, { message, politeness: pinned ?? politeness })
    }
    const unsubscribe = store.subscribe(write)
    return () => {
      unsubscribe()
      unmount()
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
 * the document: the client module does it when it starts and after each render, so no Qwik code loads for them.
 */
export function connectWidgets(ctx: ClientContext): void {
  for (const [element, disconnect] of connected)
    if (!element.isConnected) {
      disconnect()
      connected.delete(element)
    }
  for (const element of ctx.root.querySelectorAll<HTMLElement>(SELECTOR))
    if (!connected.has(element)) connected.set(element, connect(element, ctx))
}

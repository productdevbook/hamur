import type { ResolvedRoute } from "../../adapter/types.ts"
import { stripBase } from "../../shared/url.ts"
import { reloadsOnNavigate } from "../app-update.ts"
import { peekChunk } from "../chunk.ts"
import { hasRedirectRule, ruleRewrite, type ClientPaths, type PageProbe } from "../client-paths.ts"
import { logClient } from "../client-log.ts"
import { anchorLike, decideIntercept } from "../intercept.ts"
import { linkHref, linkOption, navigationOptions, type LinkElement } from "../anchor.ts"
import { linkBeforeNavigateOf, linkStateOf } from "../link.ts"
import { withoutHash } from "../reload.ts"
import type { createPayload } from "./payload.ts"
import type { createPrefetch } from "./prefetch.ts"
import type { GoOptions, Intercepted, NavigatorOptions } from "./index.ts"
import { appRootOf, layoutName, toResolvedRoute, type LayoutMap, type LazyRoute, type TableMatch } from "../routes.ts"
import type { NavigatorState } from "./state.ts"

/** Runs `fn` in the next task, with no frame wait; a discrete event's priority does not follow it there. */
function nextTask(fn: () => void): void {
  if (typeof MessageChannel !== "function") return void setTimeout(fn, 0)
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => {
    port1.close()
    fn()
  }
  port2.postMessage(null)
}

/** What link clicks read of `createNavigator`'s closure: `routes`, `counter`, `navigations` and `destroyed` on the navigator state. */
export interface ClicksState {
  readonly app: NavigatorOptions["app"]
  readonly origin: string
  readonly baseURL: string
  readonly browser: boolean
  readonly hashed: boolean
  readonly hasReroute: boolean
  readonly discovery: NavigatorOptions["discovery"]
  readonly paths: ClientPaths
  readonly matchPage: PageProbe
  readonly layouts: LayoutMap
  readonly appRoot: NavigatorOptions["appRoot"]
  readonly navigation: NavigatorOptions["navigation"]
  readonly hoverTimers: ReturnType<typeof createPrefetch>["hoverTimers"]

  readonly state: NavigatorState

  anchorOf(event: Event): LinkElement | undefined
  appLocation(): string
  pageURL(): URL
  pageOf(href: string): string
  checkedState<T extends Record<string, unknown> | undefined>(state: T): T
  checkedTarget(to: string, external?: boolean): string
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  go(to: string, options: GoOptions, popstate: boolean): Promise<unknown>
  trimmedTarget(to: string): Promise<string>
  dropSharedPrefetches(page: string): void
  matchPath(pathname: string): TableMatch | undefined
  interceptOf(match: TableMatch): Intercepted | undefined
  /** `match` holds a route with `fixedParams: "document"` whose params are not those the server answered this document for. */
  opensDocument(match: TableMatch): boolean
  missingFeatures(to: ResolvedRoute, call: unknown): Record<"transitions" | "viewTransitions" | "keepAlive", boolean>
  heldCss(chain: LazyRoute[], layout: string | undefined): string[] | undefined
  stylesheet(url: string): Element | undefined
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
  readonly heldModules: ReturnType<typeof createPayload>["heldModules"]
  readonly heldData: ReturnType<typeof createPayload>["heldData"]
}

export function createClicks(parent: ClicksState) {
  const {
    app,
    origin,
    baseURL,
    browser,
    hashed,
    hasReroute,
    discovery,
    paths,
    matchPage,
    layouts,
    appRoot,
    navigation,
    hoverTimers,
    anchorOf,
    appLocation,
    pageURL,
    pageOf,
    checkedState,
    checkedTarget,
    loadDocument,
    go,
    trimmedTarget,
    dropSharedPrefetches,
    matchPath,
    interceptOf,
    opensDocument,
    missingFeatures,
    heldCss,
    stylesheet,
    loaderChain,
    heldModules,
    heldData,
    state,
  } = parent
  let clickCounter = 0
  let clickPage = ""

  /**
   * Whether a navigation to `to` needs nothing fetched, known now without awaiting: its route is discovered and not
   * redirected, rewritten or loaded as a document, every module it imports is held, and its data is held. Any doubt is false.
   */
  function heldNavigation(to: URL, call?: unknown): boolean {
    try {
      if (to.origin !== origin || hasReroute || reloadsOnNavigate(app)) return false
      const below = stripBase(to.pathname, baseURL)
      if (below === undefined || (discovery && (discovery.routes !== state.routes || discovery.unread(below))))
        return false
      if (hasRedirectRule(below, paths, to) || ruleRewrite(below, "", paths) !== undefined) return false
      const match = matchPath(to.pathname)
      if (
        !match ||
        match.slots?.length ||
        hasRedirectRule(match.path, paths, to) ||
        match.chain.at(-1)!.islands ||
        opensDocument(match) ||
        match.chain.some((record) => record.serverOnly) ||
        interceptOf(match)
      )
        return false
      const modules = heldModules(match.chain)
      if (!modules) return false
      const route = toResolvedRoute(to, match, modules)
      if (route.meta.scripts === false || route.meta.serverOnly === true) return false
      const layout = layoutName(route.meta, layouts)
      const coverings = [
        layout === undefined ? undefined : layouts[layout],
        appRootOf(appRoot, route.meta),
        ...match.chain.flatMap((record) => [record.error, record.notFound, record.template]),
      ]
      if (coverings.some((load) => load !== undefined && peekChunk(load) === undefined)) return false
      if (Object.values(missingFeatures(route, call)).some(Boolean)) return false
      const css = heldCss(match.chain, layout)
      if (!css || css.some((url) => !(stylesheet(url) as HTMLLinkElement | undefined)?.sheet)) return false
      const loaders = loaderChain(match.chain, route.meta)
      if (loaders.some((record) => record.sharedLoader && peekChunk(record.sharedLoader) === undefined)) return false
      return heldData(to, match, route, loaders)
    } catch {
      return false
    }
  }

  /** The URL of a `data-hamur-reload` link to a `#hash` of the page on screen, where the browser would only scroll; a container's attribute leaves the hash links inside it alone. */
  const reloadsPage = (anchor: LinkElement): string | undefined => {
    const to = linkHref(anchor)
    if (!browser || !to?.includes("#") || !anchor.hasAttribute("data-hamur-reload")) return undefined
    const { href } = new URL(to, location.href)
    return withoutHash(href) === withoutHash(location.href) ? href : undefined
  }

  const takeClick = (event: MouseEvent): boolean => {
    const anchor = anchorOf(event)
    if (!anchor) return false
    clearTimeout(hoverTimers.get(anchor))
    hoverTimers.delete(anchor)
    let linkState = linkStateOf(anchor)
    const linkBefore = linkBeforeNavigateOf(anchor)
    const like = anchorLike(anchor)
    const takesHash =
      like.replace || linkOption(anchor, "data-hamur-scroll") === "false" || !!linkState || linkBefore !== undefined
    const decision = decideIntercept(
      event,
      { ...like, takesHash },
      { current: appLocation(), baseURL, paths, matchPage, hash: hashed },
    )
    if (!decision.intercept) {
      const href = decision.reason === "reload" && reloadsPage(anchor)
      if (!href) return false
      event.preventDefault()
      loadDocument(href, like.replace ? "replace" : "assign")
      return true
    }
    event.preventDefault()
    try {
      checkedState(linkState)
    } catch (error) {
      logClient("error", error)
      linkState = undefined
    }
    let mask: string | undefined
    try {
      const attribute = anchor.getAttribute("data-hamur-mask")
      if (attribute !== null) mask = checkedTarget(attribute)
    } catch (error) {
      logClient("error", error)
    }
    const target = new URL(decision.to, pageURL().href)
    const samePage = mask === undefined && pageOf(target.href) === pageOf(pageURL().href)
    const hashOnly = samePage && takesHash && !hashed && target.hash !== ""
    const options: GoOptions = {
      replace: decision.replace,
      type: "link" as const,
      ...navigationOptions((name) => linkOption(anchor, name)),
      ...(linkBefore ? { linkBefore } : {}),
      ...(linkState ? { state: linkState } : {}),
      ...(hashOnly ? { hashOnly } : {}),
      ...(mask === undefined ? {} : { mask, unmaskOnReload: anchor.getAttribute("data-hamur-unmask") !== "false" }),
    }
    const begin = () => {
      if (!anchor.hasAttribute("data-hamur-trim")) return void go(decision.to, options, false)
      const started = state.counter
      void trimmedTarget(decision.to)
        .catch(() => decision.to)
        .then((to) => {
          if (state.counter === started) void go(to, options, false)
        })
    }
    const hashJump = hashOnly || (samePage && target.hash !== pageURL().hash)
    if (navigation?.repaint === false || typeof requestAnimationFrame !== "function" || hashJump) {
      begin()
      return true
    }
    const click = ++clickCounter
    const page = pageOf(target.href)
    clickPage = page
    const abandon = () => {
      if (state.destroyed || clickPage !== page) dropSharedPrefetches(page)
    }
    if (
      options.mask === undefined &&
      !anchor.hasAttribute("data-hamur-trim") &&
      heldNavigation(new URL(decision.to, appLocation()), options.viewTransition)
    ) {
      const seen = state.navigations
      nextTask(() => {
        if (state.destroyed || click !== clickCounter) return abandon()
        if (seen !== state.navigations) return dropSharedPrefetches(page)
        begin()
      })
      return true
    }
    void new Promise<void>((resolve) => requestAnimationFrame(() => void setTimeout(resolve, 0))).then(() => {
      if (state.destroyed || click !== clickCounter) return abandon()
      begin()
    })
    return true
  }

  return { takeClick }
}

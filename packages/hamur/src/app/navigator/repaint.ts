import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import type { AppErrorSource } from "../../shared/client-reports.ts"
import type { Head, HeadInput } from "../head.ts"
import type { BaseFunctions, NavigatorHost } from "./host.ts"
import type { Attempt, Navigator, NavigatorOptions } from "./types.ts"
import type { Covering, LayoutMap, LazyRoute, LoadedSlot, PageModule, ResolvedLayout, TableMatch } from "../routes.ts"
import type { NavigatorState } from "./state.ts"

/** What repainting the page on screen and rebuilding a resumed one read of `createNavigator`'s closure: the navigator state, which they read and write. */
export interface RepaintContext extends Pick<
  BaseFunctions,
  | "runtimeConfigOf"
  | "logRenderFailure"
  | "logShownError"
  | "chainHeads"
  | "setRouteHeads"
  | "toPageError"
  | "createRouteContextValues"
  | "appRootOf"
  | "loadAppRoot"
  | "startBoundaries"
  | "loadLayout"
  | "loadSlots"
  | "loadTemplates"
  | "metaHeads"
  | "renderTree"
  | "resolveSearch"
  | "toResolvedRoute"
> {
  readonly app: NavigatorOptions["app"]
  readonly navigator: Navigator
  readonly layouts: LayoutMap
  readonly appRoot: NavigatorOptions["appRoot"]
  readonly root: Element
  readonly setRootHTML: (html: string) => void
  readonly contextBase: string
  readonly contextHref: NavigatorHost["contextHref"]
  readonly loadErrorPage: NavigatorOptions["loadErrorPage"]
  readonly startURL: URL

  readonly state: NavigatorState

  noop(): void
  pageURL(): URL
  matchPath(pathname: string): TableMatch | undefined
  loaderChain(chain: LazyRoute[], meta: ResolvedRoute["meta"] | undefined): LazyRoute[]
  loadModules(chain: LazyRoute[], retry?: boolean): Promise<PageModule[]>
  readonly syncHead: NavigatorHost["syncHead"]
  readonly outlets: NavigatorHost["outlets"]
  readonly runUpdate: NavigatorHost["runUpdate"]
  appError(error: unknown, source: AppErrorSource): void
  showErrorPage(raw: unknown, url: URL): boolean
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  navigationError(raw: unknown, source: AppErrorSource, to: ResolvedRoute | undefined): void
}

export function createRepaint(parent: RepaintContext) {
  const {
    app,
    layouts,
    appRoot,
    root,
    setRootHTML,
    contextBase,
    contextHref,
    loadErrorPage,
    startURL,
    noop,
    pageURL,
    matchPath,
    loaderChain,
    loadModules,
    syncHead,
    outlets,
    runUpdate,
    appError,
    showErrorPage,
    loadDocument,
    navigationError,
    runtimeConfigOf,
    logRenderFailure,
    logShownError,
    chainHeads,
    setRouteHeads,
    toPageError,
    createRouteContextValues,
    appRootOf,
    loadAppRoot,
    startBoundaries,
    loadLayout,
    loadSlots,
    loadTemplates,
    metaHeads,
    renderTree,
    resolveSearch,
    toResolvedRoute,
    state,
  } = parent
  /** The rebuild of the resumed page's route every caller of `resumeShown` awaits; `undefined` in it when no route was rebuilt. */
  let resuming: Promise<{ shown: ResolvedRoute; route: ResolvedRoute } | undefined> | undefined

  /** Loads the resumed page's modules and the error page, then sets the route, hook chain and route heads a hydrating start would have set; `record`'s `from` becomes that route. */
  async function resumeShown(record?: Attempt): Promise<void> {
    if (!state.resumePending) return
    resuming ??= rebuildShown().catch((error: unknown) => {
      resuming = undefined
      throw error
    })
    const rebuilt = await resuming
    if (rebuilt && record && record.from === rebuilt.shown) {
      record.from = rebuilt.route
      record.nav.from = rebuilt.route
    }
  }
  async function rebuildShown(): Promise<{ shown: ResolvedRoute; route: ResolvedRoute } | undefined> {
    const chain = state.resumedChain
    const [modules, page] = await Promise.all([chain ? loadModules(chain.records) : [], loadErrorPage?.()])
    if (loadErrorPage) {
      state.errorPage ??= (page as PageModule | undefined)?.default
      state.errorPageMeta ??= (page as PageModule | undefined)?.meta
    }
    const shown = state.currentRoute
    const match = matchPath(startURL.pathname)
    if (!chain || !shown || !match || state.errorPageRendered || chain !== state.hookChain) {
      state.resumePending = false
      return undefined
    }
    const built = await resolveSearch(toResolvedRoute(startURL, match, modules), modules)
    const meta = shown.meta.layout === undefined ? built.meta : { ...built.meta, layout: shown.meta.layout }
    const route: ResolvedRoute = { ...shown, params: built.params, search: built.search, meta, matched: built.matched }
    const heads = [
      ...metaHeads(route),
      ...(await screenHeads(match, route, startURL, (state.shownPayload.data ?? {}) as Record<string, unknown>)),
    ]
    state.resumePending = false
    if (state.currentRoute !== shown || state.errorPageRendered) return undefined
    state.currentRoute = route
    chain.modules = modules
    chain.route = route
    if (state.paintedPage) state.paintedPage = { ...state.paintedPage, meta: route.meta }
    setRouteHeads(app.head as Partial<Head> | undefined, heads)
    return { shown, route }
  }

  /** Repaints the page on screen with `next` through the adapter's `update`: same route, same tree, no history entry, no scroll. */
  async function repaint(
    stale: () => boolean,
    next: Payload,
    committed?: () => void,
    changed?: ResolvedRoute["meta"],
  ): Promise<boolean> {
    const url = pageURL()
    const match = matchPath(url.pathname)
    const route = state.currentRoute
    if (!match || !route) return false
    const meta = changed ?? route.meta
    let modules: PageModule[]
    let extras: [ResolvedLayout | undefined, unknown, (Covering | undefined)[], unknown[], LoadedSlot[]]
    let loadHeads: HeadInput[] = []
    try {
      modules = await loadModules(match.chain)
      extras = await Promise.all([
        loadLayout(meta, layouts),
        loadAppRoot(appRootOf(appRoot, meta)),
        startBoundaries(match.chain),
        loadTemplates(match.chain),
        loadSlots(match, true, startBoundaries),
      ])
      loadHeads = await screenHeads(
        match,
        changed ? { ...route, meta } : route,
        url,
        (next.data ?? {}) as Record<string, unknown>,
      )
    } catch (error) {
      if (!stale()) pageFailed(error)
      return false
    }
    if (stale()) return false
    state.shownPayload = next
    committed?.()
    const headChanged = syncHead(
      url,
      [...metaHeads(route), ...loadHeads],
      next.boundary !== undefined,
      match.chain.at(-1)?.files,
    )
    state.shownDuringUpdate = undefined
    try {
      const tree = outlets(
        renderTree(match, modules, extras[0], extras[1], extras[2], extras[3], route),
        match,
        extras[4],
        route,
        next,
      )
      const painted = runUpdate(
        {
          url,
          route,
          tree,
          payload: next,
          head: app.head,
          app,
          navigator: parent.navigator,
          baseURL: contextBase,
          href: contextHref,
          root,
          setRootHTML,
        },
        false,
      )
      if (state.shownDuringUpdate) throw state.shownDuringUpdate
      if (painted) await painted
    } catch (error) {
      const deliberate = error === state.shownDuringUpdate
      state.shownDuringUpdate = undefined
      appError(error, "render")
      if (!deliberate) logRenderFailure(error)
      if (!showErrorPage(error, url)) loadDocument(url.href)
      return false
    }
    if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
    return !stale()
  }

  /** The load heads of the page on screen for `route`, from `data`. */
  async function screenHeads(
    match: NonNullable<ReturnType<typeof matchPath>>,
    route: ResolvedRoute,
    url: URL,
    data: Record<string, unknown>,
  ): Promise<HeadInput[]> {
    const loaders = loaderChain(match.chain, route.meta)
    if (!loaders.some((record) => record.hasLoader && record.sharedLoader)) return []
    return chainHeads(loaders, data, {
      params: route.params,
      query: route.query,
      search: route.search,
      url,
      route,
      setHeaders: noop,
      runtimeConfig: runtimeConfigOf(app) as never,
      signal: new AbortController().signal,
      context: createRouteContextValues(),
    })
  }

  /** A refresh that failed shows the error page at the current URL with no history entry. */
  function pageFailed(raw: unknown): void {
    const error = toPageError(raw)
    navigationError(error, "navigation", undefined)
    logShownError(error)
    showErrorPage(error, pageURL())
  }

  return { repaint, screenHeads, pageFailed, resumeShown }
}

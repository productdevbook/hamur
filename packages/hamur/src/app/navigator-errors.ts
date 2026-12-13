import type { AdapterClientEntry, Payload, RenderTree, ResolvedRoute } from "../adapter/types.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import { isReporting, logRenderFailure, markShown } from "./client-error.ts"
import { logClient } from "./client-log.ts"
import { toPageError, type ErrorPageProps, type ErrorStore, type HamurError } from "./error.ts"
import type { Head, HeadInput } from "./head.ts"
import type { createHref } from "./location.ts"
import type { GoOptions, HookChain, Navigator, NavigatorOptions } from "./navigator.ts"
import {
  boundaryTree,
  errorRoute,
  errorTree,
  failureId,
  matchedRouteName,
  metaHeads,
  type Covering,
  type PageModule,
  type ResolvedLayout,
  type RouteTable,
  type TableMatch,
} from "./routes.ts"

/** What the error page and route boundaries read of `createNavigator`'s closure: its state through getters, the state they write through setters. */
export interface ErrorsState {
  readonly app: NavigatorOptions["app"]
  readonly table: RouteTable
  readonly payload: Payload
  readonly root: NavigatorOptions["root"]
  readonly setRootHTML: (html: string) => void
  readonly contextBase: string
  readonly contextHref: ReturnType<typeof createHref>
  readonly loadErrorPage: NavigatorOptions["loadErrorPage"]
  readonly initialError: NavigatorOptions["error"]

  readonly navigator: Navigator
  readonly renders: number
  readonly counter: number
  readonly navigated: boolean
  readonly updating: boolean
  readonly resumePending: boolean
  errorPage: NavigatorOptions["errorPage"]
  interception: { owner: string; slot: string; tree: RenderTree; data: Record<string, unknown> } | undefined
  currentRoute: ResolvedRoute | undefined
  rendered: string
  errorPageRendered: boolean
  shownPayload: Payload
  shownDuringUpdate: HamurError | undefined

  appPathname(url: URL): string
  syncHead(url: URL, loadHeads: HeadInput[], error?: boolean, files?: HeadInput): boolean
  pushErrorTitle(error: HamurError): void
  dropErrorTitle(): void
  withEntry(route: ResolvedRoute): ResolvedRoute
  withoutFormState(payload: Payload): Payload
  runUpdate(context: Parameters<AdapterClientEntry["update"]>[0]): ReturnType<AdapterClientEntry["update"]>
  routeHooks(next: HookChain | undefined): void
  settleStyles(id: number, urls: string[]): void
  appError(error: unknown, source: AppErrorSource): void
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  pageURL(): URL
  checkedTarget(to: string, external?: boolean): string
  go(to: string, options: GoOptions, popstate: boolean): Promise<void>
}

export function createErrors(state: ErrorsState) {
  const {
    app,
    table,
    payload,
    root,
    setRootHTML,
    contextBase,
    contextHref,
    loadErrorPage,
    appPathname,
    syncHead,
    pushErrorTitle,
    dropErrorTitle,
    withEntry,
    withoutFormState,
    runUpdate,
    routeHooks,
    settleStyles,
    appError,
    loadDocument,
    pageURL,
    checkedTarget,
    go,
  } = state
  let errorValue = state.initialError
  const errorListeners = new Set<() => void>()

  function setError(next: ErrorPageProps | undefined): void {
    if (errorValue === next) return
    errorValue = next
    for (const listener of [...errorListeners]) listener()
  }

  /** Renders the error page at `url` without touching history; false when the app has no error page. */
  function renderError(raw: unknown, url: URL): boolean {
    const error = toPageError(raw)
    void app.hooks?.callHook("page:error", error).catch((hookError) => logClient("error", hookError))
    if (state.errorPage === undefined) return false
    const route = matchedRouteName(table, url.pathname)
    const props: ErrorPageProps = {
      ...error.toJSON(),
      url: appPathname(url),
      ...(route === undefined ? {} : { route }),
    }
    syncHead(url, [], true)
    pushErrorTitle(error)
    ;(app.head as Partial<Head> | undefined)?.apply?.()
    setError(props)
    state.interception = undefined
    state.currentRoute = withEntry(errorRoute(url))
    const painted = runUpdate({
      url,
      route: state.currentRoute,
      tree: errorTree(state.errorPage, error, props, errorStore.clear),
      payload: {
        ...payload,
        handlerState: undefined,
        route: "error",
        data: {},
        error: props,
        serverRendered: false,
        status: undefined,
        prerendered: undefined,
        boundary: undefined,
      },
      head: app.head,
      app,
      navigator: state.navigator,
      baseURL: contextBase,
      href: contextHref,
      root,
      setRootHTML,
    })
    if (painted) void Promise.resolve(painted).catch((paintError) => logClient("error", paintError))
    state.rendered = `${url.pathname}${url.search}`
    state.errorPageRendered = true
    routeHooks(undefined)
    return true
  }

  /** The committed navigation to `url` failed in the route at `failing`: its boundary renders in its place, below the routes above it. */
  async function showBoundary(
    url: URL,
    route: ResolvedRoute,
    match: TableMatch,
    modules: PageModule[],
    [layout, rootComponent, boundaries]: [ResolvedLayout | undefined, unknown, (Covering | undefined)[]],
    failing: number,
    raw: unknown,
    data: Record<string, unknown>,
    loadHeads: HeadInput[],
    css: string[],
    id: number,
  ): Promise<void> {
    const error = toPageError(raw)
    void app.hooks?.callHook("page:error", error).catch((hookError) => logClient("error", hookError))
    const props: ErrorPageProps = { ...error.toJSON(), url: appPathname(url), route: route.name }
    const boundary = { id: failureId(match.chain, failing, error.status), error: props }
    state.shownPayload = withoutFormState({
      ...payload,
      route: route.name,
      data,
      serverRendered: false,
      status: error.status,
      prerendered: undefined,
      boundary,
    })
    const headChanged = syncHead(url, [...metaHeads(route), ...loadHeads], true, match.chain.at(-1)?.files)
    state.shownDuringUpdate = undefined
    state.rendered = `${url.pathname}${url.search}`
    state.errorPageRendered = true
    let painted: ReturnType<AdapterClientEntry["update"]>
    try {
      painted = runUpdate({
        url,
        route,
        tree: boundaryTree(match, modules, layout, rootComponent, boundaries, failing, props, errorStore.clear),
        payload: state.shownPayload,
        head: app.head,
        app,
        navigator: state.navigator,
        baseURL: contextBase,
        href: contextHref,
        root,
        setRootHTML,
      })
      if (state.shownDuringUpdate) throw state.shownDuringUpdate
    } catch (paintError) {
      state.shownDuringUpdate = undefined
      return boundaryFailed(paintError, url)
    }
    if (painted) {
      const mine = state.renders
      const superseded = () => id !== state.counter || state.renders !== mine
      try {
        await painted
      } catch (paintError) {
        if (!superseded()) boundaryFailed(paintError, url)
        return
      }
      if (superseded()) return
    }
    if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
    settleStyles(id, css)
    setError(undefined)
    dropErrorTitle()
    routeHooks(undefined)
  }

  /** An error thrown while a boundary renders shows the app error page. */
  function boundaryFailed(error: unknown, url: URL): void {
    appError(error, "render")
    logRenderFailure(error)
    if (!showErrorPage(error, url)) loadDocument(url.href)
  }

  // Never a full load on the first URL of the document: it would reload forever.
  function showErrorPage(raw: unknown, url: URL): boolean {
    try {
      return renderError(raw, url)
    } catch (pageError) {
      logClient("error", pageError)
      if (state.navigated) loadDocument(url.href)
      return true
    }
  }

  function renderFailure(error: unknown, url: URL): void {
    logRenderFailure(error)
    if ((state.errorPageRendered || !showErrorPage(error, url)) && state.navigated) loadDocument(url.href)
  }

  const errorStore: ErrorStore = {
    get: () => errorValue,
    subscribe(listener) {
      errorListeners.add(listener)
      return () => errorListeners.delete(listener)
    },
    show(error) {
      if (state.updating) {
        state.shownDuringUpdate = toPageError(error)
        markShown(state.shownDuringUpdate)
        throw state.shownDuringUpdate
      }
      if (!isReporting()) appError(error, "navigation")
      const url = pageURL()
      if (state.errorPage === undefined && state.resumePending && loadErrorPage) {
        void loadErrorPage().then(
          (page) => {
            state.errorPage ??= (page as { default?: unknown } | undefined)?.default
            if (!showErrorPage(error, url)) logClient("error", error)
          },
          (pageError: unknown) => logClient("error", pageError),
        )
        return
      }
      if (!showErrorPage(error, url)) logClient("error", error)
    },
    async clear(options = {}) {
      const { redirect } = options
      await (redirect
        ? go(checkedTarget(redirect), {}, false)
        : go(pageURL().href, { replace: true, scroll: false }, false))
      if (errorValue === undefined)
        await app.hooks?.callHook("app:error:cleared", options).catch((error) => logClient("error", error))
    },
  }

  return { setError, showBoundary, showErrorPage, renderFailure, errorStore }
}

import type { AdapterClientEntry, Payload, ResolvedRoute } from "../../adapter/types.ts"
import type { AppErrorSource } from "../../shared/client-reports.ts"
import { isReporting, logRenderFailure, markShown } from "../client-error.ts"
import { logClient } from "../client-log.ts"
import { toPageError, type ErrorPageProps, type ErrorStore, type HamurError } from "../error.ts"
import type { Head, HeadInput } from "../head.ts"
import type { createHref } from "../location.ts"
import type { GoOptions, HookChain, Navigator, NavigatorOptions } from "./index.ts"
import { errorRoute, errorTree, matchedRouteName, type PageModule, type RouteTable } from "../routes.ts"
import type { NavigatorState } from "./state.ts"

/** What the error page reads of `createNavigator`'s closure: the navigator state, which it reads and writes. */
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
  readonly state: NavigatorState

  appPathname(url: URL): string
  syncHead(url: URL, loadHeads: HeadInput[], error?: boolean, files?: HeadInput): boolean
  pushErrorTitle(error: HamurError): void
  withEntry(route: ResolvedRoute): ResolvedRoute
  runUpdate(
    context: Parameters<AdapterClientEntry["update"]>[0],
    leaving?: boolean,
  ): ReturnType<AdapterClientEntry["update"]>
  routeHooks(next: HookChain | undefined): void
  appError(error: unknown, source: AppErrorSource): void
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  pageURL(): URL
  checkedTarget(to: string, external?: boolean): string
  go(to: string, options: GoOptions, popstate: boolean): Promise<unknown>
  pageShown(page?: string): void
  /** Ends what the reads of the page before the error page still wait for. */
  endReads(): void
}

export function createErrors(context: ErrorsState) {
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
    withEntry,
    runUpdate,
    routeHooks,
    appError,
    loadDocument,
    pageURL,
    checkedTarget,
    go,
    pageShown,
    endReads,
    state,
  } = context
  let errorValue = context.initialError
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
    const painted = runUpdate(
      {
        url,
        route: state.currentRoute,
        tree: errorTree(state.errorPage, error, props, errorStore.clear),
        payload: {
          ...payload,
          handlerState: undefined,
          route: "error",
          data: {},
          reads: undefined,
          error: props,
          serverRendered: false,
          status: undefined,
          prerendered: undefined,
          boundary: undefined,
          slotErrors: undefined,
        },
        head: app.head,
        app,
        navigator: context.navigator,
        baseURL: contextBase,
        href: contextHref,
        root,
        setRootHTML,
      },
      true,
    )
    const { renders } = state
    if (painted)
      void Promise.resolve(painted).then(
        () => (state.renders === renders ? pageShown() : undefined),
        (paintError) => logClient("error", paintError),
      )
    else pageShown()
    state.rendered = `${url.pathname}${url.search}`
    state.errorPageRendered = true
    state.slotLoading?.abort()
    endReads()
    routeHooks(undefined)
    return true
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
            state.errorPage ??= (page as PageModule | undefined)?.default
            state.errorPageMeta ??= (page as PageModule | undefined)?.meta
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

  return { setError, showErrorPage, renderFailure, errorStore }
}

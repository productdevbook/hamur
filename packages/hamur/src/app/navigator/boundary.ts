import type { AdapterClientEntry, Payload, ResolvedRoute } from "../../adapter/types.ts"
import type { AppErrorSource } from "../../shared/client-reports.ts"
import type { ErrorPageProps, ErrorStore } from "../error.ts"
import type { Head, HeadInput } from "../head.ts"
import type { createHref } from "../location.ts"
import type { Covering, PageModule, ResolvedLayout, TableMatch } from "../routes.ts"
import type { BaseFunctions } from "./host.ts"
import type { NavigatorState } from "./state.ts"
import type { HookChain, Navigator, NavigatorOptions } from "./types.ts"

/** What a route boundary shown by a navigation reads of `createNavigator`'s closure: the navigator state, which it reads and writes. */
export interface BoundaryContext extends Pick<
  BaseFunctions,
  "toPageError" | "logClient" | "logRenderFailure" | "metaHeads" | "failureId" | "boundaryTree"
> {
  readonly app: NavigatorOptions["app"]
  readonly payload: Payload
  readonly root: NavigatorOptions["root"]
  readonly setRootHTML: (html: string) => void
  readonly contextBase: string
  readonly contextHref: ReturnType<typeof createHref>
  readonly navigator: Navigator
  readonly errorStore: ErrorStore
  readonly state: NavigatorState

  appPathname(url: URL): string
  syncHead(url: URL, loadHeads: HeadInput[], error?: boolean, files?: HeadInput): boolean
  dropErrorTitle(): void
  setError(next: ErrorPageProps | undefined): void
  withoutFormState(payload: Payload): Payload
  runUpdate(
    context: Parameters<AdapterClientEntry["update"]>[0],
    leaving?: boolean,
  ): ReturnType<AdapterClientEntry["update"]>
  routeHooks(next: HookChain | undefined): void
  settleStyles(id: number, urls: string[]): void
  appError(error: unknown, source: AppErrorSource): void
  showErrorPage(raw: unknown, url: URL): boolean
  loadDocument(href: string, how?: "assign" | "replace" | "reload"): void
  pageShown(page?: string): void
}

export function createBoundary(context: BoundaryContext) {
  const {
    app,
    payload,
    root,
    setRootHTML,
    contextBase,
    contextHref,
    errorStore,
    appPathname,
    syncHead,
    dropErrorTitle,
    setError,
    withoutFormState,
    runUpdate,
    routeHooks,
    settleStyles,
    appError,
    showErrorPage,
    loadDocument,
    pageShown,
    toPageError,
    logClient,
    logRenderFailure,
    metaHeads,
    failureId,
    boundaryTree,
    state,
  } = context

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
    reads?: Record<string, unknown>,
  ): Promise<void> {
    const error = toPageError(raw)
    void app.hooks?.callHook("page:error", error).catch((hookError) => logClient("error", hookError))
    const props: ErrorPageProps = { ...error.toJSON(), url: appPathname(url), route: route.name }
    const boundary = { id: failureId(match.chain, failing, error.status, boundaries[failing]), error: props }
    state.shownPayload = withoutFormState({
      ...payload,
      route: route.name,
      data,
      reads,
      serverRendered: false,
      status: error.status,
      prerendered: undefined,
      boundary,
      slotErrors: undefined,
    })
    const headChanged = syncHead(url, [...metaHeads(route), ...loadHeads], true, match.chain.at(-1)?.files)
    state.shownDuringUpdate = undefined
    state.rendered = `${url.pathname}${url.search}`
    state.errorPageRendered = true
    state.slotLoading?.abort()
    let painted: ReturnType<AdapterClientEntry["update"]>
    try {
      painted = runUpdate(
        {
          url,
          route,
          tree: boundaryTree(match, modules, layout, rootComponent, boundaries, failing, props, errorStore.clear),
          payload: state.shownPayload,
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
      if (superseded()) {
        if (state.renders === mine && !state.destroyed) pageShown()
        return
      }
    }
    if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
    settleStyles(id, css)
    setError(undefined)
    dropErrorTitle()
    routeHooks(undefined)
    pageShown()
  }

  /** An error thrown while a boundary renders shows the app error page. */
  function boundaryFailed(error: unknown, url: URL): void {
    appError(error, "render")
    logRenderFailure(error)
    if (!showErrorPage(error, url)) loadDocument(url.href)
  }

  return { showBoundary }
}

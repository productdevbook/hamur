import type { ResolvedRoute } from "../../adapter/types.ts"
import type { HeadInput, Head } from "../head.ts"
import type { Covering, LoadedSlot, PageModule, ResolvedLayout, TableMatch } from "../routes.ts"
import type { Attempt, NavigatorHost } from "./host.ts"

/** New query and hash for the page on screen, through the adapter's `update`, without middleware, loaders, hooks, requests or scroll. */
export type Shallow = (
  id: number,
  url: URL,
  match: TableMatch,
  commit?: () => void,
  cancel?: (route: ResolvedRoute) => Promise<boolean>,
  failed?: (error: unknown) => void,
  done?: () => void,
  direction?: string,
  record?: Attempt,
) => Promise<void>

export function createShallow(host: NavigatorHost): Shallow {
  const {
    app,
    features,
    layouts,
    appRoot,
    root,
    setRootHTML,
    contextBase,
    contextHref,
    shallowEntries,
    loadDocument,
    logClient,
    resumeShown,
    loadModules,
    resolveSearch,
    toResolvedRoute,
    loadLayout,
    loadAppRoot,
    appRootOf,
    startBoundaries,
    loadTemplates,
    loadSlots,
    featuresFor,
    screenHeads,
    withEntry,
    sameState,
    pageOf,
    withoutFormState,
    syncHead,
    metaHeads,
    outlets,
    renderTree,
    viewTransitionFor,
    runUpdate,
    appError,
    logRenderFailure,
    showErrorPage,
    routeHooks,
    pageReads,
    state,
  } = host

  return async function shallow(id, url, match, commit, cancel, failed, done, direction, record) {
    const stale = () => id !== state.counter
    const reload = (error: unknown) => {
      if (stale()) return
      logClient("error", error)
      loadDocument(url.href)
    }
    let modules: PageModule[]
    let route: ResolvedRoute
    let extras: [ResolvedLayout | undefined, unknown, (Covering | undefined)[], unknown[], LoadedSlot[]]
    let loadHeads: HeadInput[] = []
    try {
      await resumeShown(record)
      modules = await loadModules(match.chain)
      route = await resolveSearch(toResolvedRoute(url, match, modules), modules)
      const [layout, rootComponent, boundaries, templates, slots] = await Promise.all([
        loadLayout(route.meta, layouts),
        loadAppRoot(appRootOf(appRoot, route.meta)),
        startBoundaries(match.chain),
        loadTemplates(match.chain),
        loadSlots(match, true, startBoundaries),
        direction ? featuresFor(route, undefined) : undefined,
      ])
      extras = [layout, rootComponent, boundaries, templates, slots]
      loadHeads = await screenHeads(match, route, url, (state.shownPayload.data ?? {}) as Record<string, unknown>)
    } catch (error) {
      return reload(error)
    }
    if (stale() || (cancel && (await cancel(route))) || stale()) return
    commit?.()
    shallowEntries.set(state.key, state.loadedPage)
    route = withEntry(route)
    const previous = state.currentRoute
    if (
      route.fullPath === state.currentRoute?.fullPath &&
      sameState(route.state, state.currentRoute.state) &&
      !state.interception
    ) {
      state.currentRoute = route
      return done?.()
    }
    state.currentRoute = route
    if (pageOf(url.href) !== state.rendered) state.shownPayload = withoutFormState(state.shownPayload)
    state.rendered = pageOf(url.href)
    state.shownDuringUpdate = undefined
    const headChanged = syncHead(url, [...metaHeads(route), ...loadHeads], false, match.chain.at(-1)?.files)
    if (state.interception) pageReads()?.uncovered()
    state.interception = undefined
    try {
      const tree = outlets(
        renderTree(match, modules, extras[0], extras[1], extras[2], extras[3], route),
        match,
        extras[4],
        route,
        state.shownPayload,
      )
      const view = direction ? viewTransitionFor(route, previous, {}) : undefined
      let painting: Promise<void> | undefined
      const paintOnce = () =>
        (painting ??= (async () => {
          const painted = runUpdate(
            {
              url,
              route,
              tree,
              payload: state.shownPayload,
              head: app.head,
              app,
              navigator: host.navigator,
              baseURL: contextBase,
              href: contextHref,
              root,
              setRootHTML,
            },
            false,
          )
          if (painted) await painted
        })())
      if (view) features.viewTransitions!.startViewTransition(document, paintOnce, view.types, direction!)
      await paintOnce()
    } catch (error) {
      const deliberate = error === state.shownDuringUpdate
      state.shownDuringUpdate = undefined
      failed?.(error)
      appError(error, "render")
      if (!deliberate) logRenderFailure(error)
      if (!showErrorPage(error, url)) loadDocument(url.href)
      return
    }
    if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
    done?.()
    routeHooks({ records: match.chain, modules, route, search: url.search })
  }
}

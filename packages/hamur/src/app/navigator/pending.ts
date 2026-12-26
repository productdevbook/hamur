import type { ResolvedRoute } from "../../adapter/types.ts"
import type { Covering, PageModule, ResolvedLayout, TableMatch } from "../routes.ts"
import type { NavigatorHost, PendingStart } from "./host.ts"

/** Paints the pending tree once `PENDING_MS` passed and its chunks loaded, while `live()`; the layout must be the one on screen. */
export type ShowPending = (
  start: PendingStart,
  id: number,
  match: TableMatch,
  modules: PageModule[],
  route: ResolvedRoute,
  prefetchStyles: (urls: string[]) => void,
  live: () => boolean,
) => Promise<void>

export function createPending(host: NavigatorHost): ShowPending {
  const {
    app,
    layouts,
    appRoot,
    cssURL,
    root,
    setRootHTML,
    contextBase,
    contextHref,
    layoutName,
    loadLayout,
    loadAppRoot,
    appRootOf,
    startBoundaries,
    loadTemplates,
    addStyles,
    dropStyles,
    runUpdate,
    pageURL,
    pendingTree,
    logClient,
    state,
  } = host

  return async function showPending(
    { screen: shown, at, component, elapsed },
    id,
    match,
    modules,
    route,
    prefetchStyles,
    live,
  ) {
    try {
      if (layoutName(route.meta, layouts) !== layoutName(shown.meta, layouts)) return
    } catch {
      return
    }
    const above = match.chain.slice(0, at)
    let loaded: [
      unknown,
      ResolvedLayout | undefined,
      unknown,
      (Covering | undefined)[],
      unknown[],
      string | undefined,
      void,
    ]
    try {
      loaded = await Promise.all([
        component,
        loadLayout(route.meta, layouts),
        loadAppRoot(appRootOf(appRoot, route.meta)),
        startBoundaries(above),
        loadTemplates(above),
        cssURL?.(`pending/${match.chain[at]!.name}`).then((url) => {
          if (url && live()) prefetchStyles([url])
          return url
        }),
        elapsed,
      ])
    } catch {
      return
    }
    const [pending, layout, rootComponent, boundaries, templates, css] = loaded
    if (pending === undefined || !live()) return
    let added: Element[] | undefined
    try {
      if (css) added = await addStyles(id, [css])
    } catch {
      return
    }
    const screen = state.currentRoute
    if (!screen || !live()) return void (added && dropStyles(id, added))
    state.shownDuringUpdate = undefined
    try {
      const painted = runUpdate(
        {
          url: pageURL(),
          route: screen,
          tree: pendingTree(match, modules, layout, rootComponent, boundaries, templates, route, at, pending),
          payload: state.shownPayload,
          head: app.head,
          app,
          navigator: host.navigator,
          baseURL: contextBase,
          href: contextHref,
          root,
          setRootHTML,
        },
        true,
      )
      if (painted) void Promise.resolve(painted).catch((error) => logClient("error", error))
    } catch (error) {
      logClient("error", error)
    }
    state.shownDuringUpdate = undefined
  }
}

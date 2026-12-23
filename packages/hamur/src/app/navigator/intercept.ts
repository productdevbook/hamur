import type { RenderTree } from "../../adapter/types.ts"
import type { PageReads } from "../reads.ts"
import type { EarlyReads, NavigatorReads } from "./reads.ts"
import { pagePayload } from "./state.ts"
import { slotTree, type ShownFailure } from "../routes.ts"
import type { Attempt, EntryState, GoOptions, Intercepted, NavigatorHost } from "./host.ts"

export * as slots from "./slots.ts"

/**
 * A navigation to `url` that keeps the page on screen and puts the intercepting chain in its owner's slot, with
 * `route` the intercepted route; its `load`s run here. A pop (`pop`) writes no entry; a failure loads `url` as a document.
 */
export type ShowIntercept = (
  id: number,
  url: URL,
  target: Intercepted,
  record: Attempt,
  options: GoOptions,
  pop: EntryState | undefined,
  current: AbortController,
  early?: EarlyReads,
) => Promise<void>

/** What an intercepted navigation puts in the slot. */
interface Taken {
  tree: RenderTree
  data: Record<string, unknown>
  reads?: Record<string, Record<string, unknown>>
  failure?: { error: unknown }
}

export function createIntercept(host: NavigatorHost): ShowIntercept {
  const {
    app,
    entries,
    middleware,
    guards,
    deciding,
    named,
    baseURL,
    base,
    createRouteContextValues,
    toPageError,
    navigationError,
    logShownError,
    loadDocument,
    go,
    setState,
    loadModules,
    resolveSearch,
    toResolvedRoute,
    beforeNavigate,
    blocked,
    settle,
    runMiddleware,
    isLocation,
    redirectTo,
    isRewrite,
    assertSameOrigin,
    resolveRedirect,
    startBoundaries,
    loadTemplates,
    localData,
    pageReads,
    cacheTimes,
    appTarget,
    slotFailure,
    appPathname,
    errorStore,
    logClient,
    addStyles,
    targetCss,
    writeEntry,
    withEntry,
    repaint,
    afterNavigate,
    state,
  } = host

  return async function showIntercept(id, url, target, record, options, pop, current, early) {
    const stale = () => current.signal.aborted || id !== state.counter || state.destroyed
    const { match } = target
    const context = createRouteContextValues()
    const leave = (error?: unknown) => {
      if (stale()) return
      if (error !== undefined) {
        record.error = toPageError(error)
        navigationError(error, "navigation", record.to)
        logShownError(error)
      }
      state.unloading = true
      return pop ? loadDocument(entries.location, "reload") : loadDocument(url.href)
    }
    const follow = (next: string) => {
      record.done = true
      if (state.attempt === record) state.attempt = undefined
      return void go(
        next,
        { replace: entered || pop !== undefined || options.replace, type: "goto", parent: record },
        false,
      )
    }
    setState({
      state: "loading",
      to: `${url.pathname}${url.search}${url.hash}`,
      type: record.nav.type,
      from: record.from,
      complete: record.nav.complete,
    })
    let entered = false
    let reads: PageReads | undefined
    let rounds: ReturnType<NavigatorReads["readRounds"]> | undefined
    let taken: Taken | undefined
    /** What the slot shows of the load files and the reads as they are now; `undefined` when the navigation went elsewhere. */
    let take: () => Promise<Taken | undefined>
    try {
      const modules = await loadModules(match.chain)
      const route = (record.to = record.nav.to = await resolveSearch(toResolvedRoute(url, match, modules), modules))
      await pageReads()?.seeded()
      if (stale()) return
      if (!pop && (beforeNavigate(record) || (await blocked(record, stale, undefined))))
        return void (stale() || settle(record, { failure: { type: "cancelled" } }))
      let redirect = await runMiddleware(middleware, modules, route, state.currentRoute, {
        state: app.state,
        app,
        context,
      })
      for (const { fn } of redirect === undefined ? [...guards] : []) {
        const answer = await deciding(() => fn(route, record.from))
        if (answer === false) redirect = false
        else if (typeof answer === "string" || isLocation(answer)) redirect = redirectTo(answer)
        if (redirect !== undefined) break
      }
      if (stale()) return
      if (redirect === false) {
        early?.end()
        return void settle(record, { failure: { type: "cancelled" } })
      }
      if (isRewrite(redirect)) return leave()
      if (redirect) return follow(assertSameOrigin(resolveRedirect(redirect, named, baseURL, url), base).to)
      const [boundaries, templates] = await Promise.all([startBoundaries(match.chain), loadTemplates(match.chain)])
      const reading = pageReads()
      rounds = reading?.readRounds(() => reads?.outdated())
      const loading = localData(match.chain, url, route, new Set(), () => undefined, current.signal, context)
      reads = reading?.open({
        chain: match.chain,
        modules,
        match,
        route,
        url,
        shown: url,
        signal: current.signal,
        reuse: !options.refreshAll,
        fresh: options.refreshAll === true,
        historyKey: pop?.hamurKey,
        times: { staleTime: cacheTimes(route.meta).staleTime, background: false },
        early,
      })
      const page = { slot: { owner: 0, name: target.slot, match }, modules, boundaries, templates }
      take = async () => {
        const data = reads ? await reads.join(await loading) : await loading
        if (data.type === "redirect") return void (stale() || follow(appTarget(data.to, true)))
        if (data.type !== "data" && data.type !== "error") return void leave()
        let shown: ShownFailure | undefined
        if (data.type === "error") {
          const index = match.chain.findIndex((entry) => entry.name === data.route)
          shown = await slotFailure(page, index, data.error, appPathname(url))
          if (!shown) return void leave(data.error)
        }
        return {
          tree: { ...slotTree(match, page, route, shown, errorStore.clear), route },
          data: data.data ?? {},
          ...(data.reads ? { reads: data.reads } : {}),
          ...(data.type === "error" ? { failure: { error: data.error } } : {}),
        }
      }
      taken = await take()
      if (!taken) return
      await addStyles(id, await targetCss(match.chain, undefined))
      while (!stale() && rounds?.again()) {
        taken = await take()
        if (!taken) return
      }
    } catch (error) {
      return leave(error)
    }
    if (stale()) return
    pageReads()?.leave(early)
    state.navigated = true
    if (pop) {
      state.key = pop.hamurKey ?? state.key
      state.index = pop.hamurIndex ?? state.index
      state.entryType = "pop"
    } else writeEntry(url.href, options.replace, options.state, { hamurBackground: state.rendered })
    entered = true
    state.currentRoute = withEntry(state.currentRoute!)
    let shows = false
    const show = ({ reads: values, failure }: Taken) => {
      shows = true
      const onScreen = { reads: { ...(state.shownPayload.reads as Record<string, unknown> | undefined), ...values } }
      if (reads) pageReads()?.show([reads], onScreen, record.to!.meta)
      if (!failure) return
      navigationError(failure.error, "navigation", record.to)
      logShownError(failure.error)
      void app.hooks
        ?.callHook("page:error", toPageError(failure.error))
        .catch((hookError) => logClient("error", hookError))
    }
    for (;;) {
      const next = taken
      state.shownPayload = pagePayload(state)
      state.interception = {
        owner: target.owner,
        slot: target.slot,
        tree: next.tree,
        data: next.data,
        ...(next.reads ? { reads: next.reads } : {}),
      }
      const painted = await repaint(
        () => stale() || (!shows && !!rounds?.due()),
        state.shownPayload,
        () => show(next),
      )
      if (painted) break
      if (shows || stale() || !rounds?.again()) return
      try {
        taken = await take()
      } catch (error) {
        return leave(error)
      }
      if (!taken || stale()) return
    }
    record.committed = true
    setState({ state: "idle" })
    afterNavigate(record.nav)
    settle(record, { commit: true })
  }
}

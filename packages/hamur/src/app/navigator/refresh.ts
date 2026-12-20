import type { HandlerReference } from "../async-data.ts"
import type { DataResult } from "../data.ts"
import type { HamurRedirect, HamurRewrite } from "../redirect.ts"
import type { LazyRoute, PageModule } from "../routes.ts"
import type { TakenPrefetch } from "./data-request.ts"
import type { NavigatorHost } from "./host.ts"

/** A `refresh()` call that waited for this code. */
export interface AskedRefresh {
  target: string | readonly string[] | HandlerReference | undefined
  input: unknown
  /** The call came during a navigation, after which the refresh runs. */
  during: boolean
  /** `state.navigations` at the call. */
  navigations: number
}

/** The navigator's data refresh: `refresh()`, `refresh(key)`, the re-run of marked routes, and the focus and reconnect refreshes. */
export interface Refresh {
  /** `navigator.refresh` after its `app:data:refresh` hook. */
  refresh(target?: string | readonly string[] | HandlerReference, input?: unknown): Promise<void>
  /** Runs a refresh asked before this code was there, whose drops and marks were made at its call. */
  resume(asked: AskedRefresh): Promise<void>
  /**
   * Re-runs the marked routes on screen once no other page work runs; one run at a time. `prefetched` is the answer to show
   * for them, unless a mark or a drop came after its `mark`.
   */
  rerunMarked(prefetched?: TakenPrefetch): Promise<void>
}

export function createRefresh(host: NavigatorHost): Refresh {
  const {
    app,
    marks,
    dataCache,
    settled,
    untilSettled,
    navigationEnded,
    pageURL,
    matchPath,
    loaderChain,
    pageModules,
    askPage,
    pageFailed,
    isPrerenderedData,
    needsNoFile,
    clearDirty,
    dropPage,
    pageDropped,
    waitsForCode,
    markChanged,
    dropAll,
    now,
    pageHook,
    repaint,
    createRouteContextValues,
    runMiddleware,
    middleware,
    isRewrite,
    loadDocument,
    entries,
    assertSameOrigin,
    resolveRedirect,
    named,
    baseURL,
    base,
    go,
    fetchData,
    payloadURL,
    fetcher,
    readPart,
    localData,
    logClient,
    appError,
    logShownError,
    reloadApp,
    browser,
    appTarget,
    commitRoutes,
    cacheTimes,
    endHydration,
    refreshHooks,
    asyncDataKeys,
    stringMatcher,
    isAutomatic,
    automatically,
    isOnline,
    nextId,
    setState,
    listen,
    dom,
    dataOptions,
    cleanups,
    state,
  } = host
  const primedKeys = new Set<string>()

  /** Refreshes every live entry but the ones the load just committed primed. */
  async function refreshAsync(): Promise<void> {
    if (!app.asyncData) return
    const keys = app.asyncData.hookedKeys().filter((key) => !primedKeys.has(key))
    primedKeys.clear()
    await refreshHooks(keys).catch((error) => logClient("error", error))
  }

  /** The named entries of `refresh(target, input)`; one a component no longer holds a hook for re-runs its own handler. */
  async function refreshEntries(target: string | readonly string[] | HandlerReference, input: unknown): Promise<void> {
    const store = app.asyncData
    if (!store) return
    const keys = typeof target === "function" ? asyncDataKeys(store, target, input) : [target].flat()
    await Promise.all(keys.map((key) => (store.refreshHook(key) ?? (() => store.refresh(key)))()))
  }

  /**
   * Runs `run` now, or once no page work runs. It does not wait for a running navigation: a route middleware or a guard
   * that awaits this would wait on itself.
   */
  function whenSettled(run: () => Promise<void>): Promise<void> {
    if (settled()) return run()
    void untilSettled()
      .then(() => (state.destroyed || state.errorPageRendered ? undefined : run()))
      .catch((error) => logClient("error", error))
    return Promise.resolve()
  }

  /**
   * Runs the `load` files of the page on screen, or reads its payload file on static output, unless every route
   * with a load keeps its data by `shouldRefresh`, and commits it in place. `only` names the routes to run: every
   * other one is kept, and `shouldRefresh` is not asked. `"left"`: its answer was a redirect, which it followed.
   */
  async function revalidate(
    stale: () => boolean,
    signal: AbortSignal,
    only?: ReadonlySet<string>,
    automatic = false,
    prefetched?: TakenPrefetch,
  ): Promise<boolean | "left"> {
    primedKeys.clear()
    const url = pageURL()
    const shown = new URL(entries.location)
    const match = matchPath(url.pathname)
    const route = state.currentRoute
    if (!match || !route) return false
    let chain = loaderChain(match.chain, route.meta)
    const marked = state.markCount
    let kept = new Set<string>()
    let modules: Map<LazyRoute, PageModule>
    const keptOf = (records: LazyRoute[]) => {
      const out = new Set<string>()
      for (const record of records) {
        if (!record.hasLoader) continue
        if (only) {
          if (!only.has(record.name)) out.add(record.name)
        } else if (
          askPage(modules.get(record), { currentUrl: url, nextUrl: url, defaultShouldRefresh: true }) === false &&
          Object.hasOwn((state.shownPayload.data ?? {}) as object, record.name)
        )
          out.add(record.name)
      }
      return out
    }
    try {
      modules = await pageModules(chain)
      if (stale()) return false
      kept = keptOf(chain)
    } catch (error) {
      if (!stale()) pageFailed(error)
      return false
    }
    const fromFile = isPrerenderedData() && !(await needsNoFile(match, chain))
    if (stale()) return false
    if (!fromFile && !chain.some((record) => record.hasLoader && !kept.has(record.name))) {
      if (!only) clearDirty(kept, marked)
      if (only || automatic) return true
      // A page with no load still renders again, so what its components read outside the payload (the locale) shows
      const startTime = now()
      pageHook("page:start", route, { refresh: true, action: "refresh", startTime })
      if (!(await repaint(stale, { ...state.shownPayload }))) return false
      pageHook("page:finish", route, { refresh: true, action: "refresh", startTime, duration: now() - startTime })
      return true
    }
    const context = createRouteContextValues()
    if (!fromFile) {
      let target: HamurRedirect | HamurRewrite | false | undefined
      let next: HamurRedirect | undefined
      try {
        target = await runMiddleware(
          middleware,
          match.chain.map((record) => modules.get(record)!),
          route,
          route,
          { state: app.state, app, context },
        )
        if (isRewrite(target)) {
          loadDocument(entries.location)
          return false
        }
        if (target) next = assertSameOrigin(resolveRedirect(target, named, baseURL, shown), base)
      } catch (error) {
        if (!stale()) pageFailed(error)
        return false
      }
      if (stale() || target === false) return false
      if (next) {
        await go(next.to, { replace: true, fresh: true, ...(next.document ? { document: true } : {}) }, false)
        return "left"
      }
      const chosen = loaderChain(match.chain, route.meta)
      if (chosen.length !== chain.length || chosen[0] !== chain[0]) {
        chain = chosen
        kept = keptOf(chain)
      }
    }
    const startTime = now()
    pageHook("page:start", route, { refresh: true, action: "refresh", startTime })
    let data: DataResult
    const taken = prefetched?.mark === state.markCount ? prefetched : undefined
    if (!taken) prefetched?.run.abort()
    const sent = taken?.sent ?? now()
    const sentMark = state.markCount
    try {
      const held = (state.shownPayload.data ?? {}) as Record<string, unknown>
      const load = () => localData(chain, url, route, kept, (name) => held[name], signal, context, shown)
      data = fromFile
        ? await fetchData(payloadURL(baseURL, match.path), signal, fetcher, "no-store", readPart)
        : await (taken ? taken.answer(load, stale) : load())
    } catch (error) {
      if (stale()) return false
      if (automatic) {
        networkFailures++
        logClient("warn", error)
        return false
      }
      appError(error, "navigation")
      logShownError(error)
      loadDocument(url.href)
      return false
    }
    if (stale()) return false
    if (data.type === "reload" && browser) {
      reloadApp({ path: url.href })
      return false
    }
    if (data.type === "reload" || data.type === "rewrite") {
      loadDocument(data.type === "rewrite" ? entries.location : url.href)
      return false
    }
    if (data.type === "redirect") {
      let next
      try {
        next = appTarget(data.to, true)
      } catch (error) {
        pageFailed(error)
        return false
      }
      await go(next, { replace: true, fresh: true, ...(data.document ? { document: true } : {}) }, false)
      return "left"
    }
    if (data.type === "error") {
      pageFailed(data.error)
      return false
    }
    const previous = (state.shownPayload.data ?? {}) as Record<string, unknown>
    const next = { ...data.data }
    for (const name of kept) {
      if (name in previous) next[name] = previous[name]
      else delete next[name]
    }
    const primed = !fromFile && data.async && Object.keys(data.async).length && app.asyncData ? data.async : undefined
    const hydration = {}
    if (primed) {
      state.hydratingFor ??= hydration
      app.asyncData!.restore(primed, sent)
      for (const key of Object.keys(primed)) primedKeys.add(key)
    }
    const { status } = data
    const deps = data.deps ?? {}
    const { urlReads } = data
    const repainted = await repaint(stale, { ...state.shownPayload, data: next, status }, () => {
      commitRoutes(chain, match.params, url.search, (name) => !kept.has(name), deps, marked, {
        data: next,
        ...(urlReads ? { urlReads } : {}),
        sent,
        sentMark,
        gcTime: cacheTimes(route.meta).gcTime,
        ...(status !== undefined ? { status } : {}),
      })
      if (!only) clearDirty(kept, marked)
    })
    endHydration(hydration)
    if (!repainted) return false
    pageHook("page:finish", route, { refresh: true, action: "refresh", startTime, duration: now() - startTime })
    return true
  }

  let refreshing: Promise<void> | undefined
  /** True until the microtask after `refreshing` started: calls made in that tick share it, a later one may stand for a mutation that finished after it read its data. */
  let refreshOpen = false
  /** The one refresh that follows the running one. */
  let refreshNext: Promise<void> | undefined
  /** A refresh waits for the running navigation. */
  let refreshAfterPage = false
  /** One of the calls that wait for it was not automatic. */
  let afterByUser = false
  /** One of those calls was a `refresh()`, not a run that ended. */
  let afterCall = false
  let rerunning: Promise<void> | undefined
  let given: TakenPrefetch | undefined
  /** A `refresh(key)` no poll tick, focus or reconnect started came since the last run of the marked routes began. */
  let rerunByUser = false
  /** `state.navigations` at the last `refresh(key)` of those. */
  let rerunAsked = 0
  /** Automatic refreshes that failed, so a focus run that failed lets the next focus try again. */
  let networkFailures = 0

  /** `refresh(key)` tests asked while page work ran: a navigation's routes have their dependencies only once it commits, and a load that started before the call must not stay on screen. */
  const laterTests: Array<(dependency: string) => boolean> = []

  /** Marks the routes on screen with a matching dependency and re-runs them once no other page work runs. */
  function rerun(test: (dependency: string) => boolean): Promise<void> {
    if (state.destroyed) return Promise.resolve()
    dataCache.clear()
    const busy = state.navigationState.state !== "idle"
    if (busy) laterTests.push(test)
    if (!markChanged(test) && !busy) return Promise.resolve()
    return runMarks(state.navigations)
  }

  /** Runs the marked routes for a `refresh(key)` asked when `state.navigations` was `asked`. */
  function runMarks(asked: number): Promise<void> {
    if (!isAutomatic()) {
      rerunByUser = true
      rerunAsked = asked
    }
    return (rerunning ??= runMarked())
  }

  /** Whether a navigation runs that a refresh asked when `state.navigations` was `asked` must not end: one that loads, waits for its own code, or started since. */
  const underWay = (asked: number): boolean =>
    state.navigationState.state !== "idle" ||
    waitsForCode() ||
    (state.attempt !== undefined && state.navigations !== asked)

  function giveAnswer(prefetched: TakenPrefetch | undefined): void {
    given?.run.abort()
    given = prefetched
  }

  /** The answer `rerunMarked` was given, when nothing was marked or dropped since; used once. */
  function takeGiven(): TakenPrefetch | undefined {
    const prefetched = given
    given = undefined
    if (!prefetched || (prefetched.mark === state.markCount && !prefetched.run.signal.aborted)) return prefetched
    prefetched.run.abort()
    return undefined
  }

  /** The marked routes of the chain on screen. */
  function markedOnScreen(): Set<string> {
    const names = new Set<string>()
    if (state.destroyed || state.errorPageRendered) return names
    for (const name of marks.keys()) if (name in state.shownDeps || name in state.shownLoads) names.add(name)
    return names
  }

  /**
   * Runs the marked routes as `refresh()` runs the page: after any navigation or refresh, and again after one that
   * interrupted it, until no route on screen is marked. A mark is dropped by any commit that ran its route, so the loop
   * also ends when other work loaded them.
   */
  async function runMarked(): Promise<void> {
    for (;;) {
      await untilSettled()
      if (!settled() && !state.destroyed) continue
      // A hook's navigation may still look for its route with an idle state; a run of its own here would end it.
      if ((!rerunByUser || underWay(rerunAsked)) && state.attempt && !state.destroyed) {
        rerunning = undefined
        return navigationEnded().then(() => (rerunning ??= runMarked()))
      }
      for (const test of laterTests.splice(0)) markChanged(test)
      const only = markedOnScreen()
      const prefetched = takeGiven()
      if (!only.size) {
        prefetched?.run.abort()
        rerunning = undefined
        rerunByUser = false
        return
      }
      const id = nextId()
      state.controller?.abort()
      const current = (state.controller = new AbortController())
      const stale = () => current.signal.aborted || id !== state.counter || state.destroyed
      if (prefetched) current.signal.addEventListener("abort", () => prefetched.run.abort(), { once: true })
      const marked = state.markCount
      const automatic = !rerunByUser
      rerunByUser = false
      setState({ state: "idle", revalidation: "loading" })
      try {
        if ((await revalidate(stale, current.signal, only, automatic, prefetched)) !== true) prefetched?.run.abort()
      } finally {
        if (id === state.counter && state.navigationState.revalidation) setState({ state: "idle" })
      }
      // A run that was not interrupted ends its marks even when it failed: the error page or a document load replaced the page.
      if (!stale()) for (const name of only) if ((marks.get(name) ?? 0) <= marked) marks.delete(name)
    }
  }

  function refreshKeys(
    keys: string | readonly string[],
    run: (test: (dependency: string) => boolean) => Promise<void>,
  ): Promise<void> {
    const entries = whenSettled(() => refreshEntries(keys, undefined))
    const changed = [keys].flat().map(stringMatcher)
    return Promise.all([run((dependency) => changed.some((test) => test(dependency))), entries]).then(() => {})
  }

  /**
   * The refresh once the navigation under way ended: the page's run when that navigation left a route `dropPage` marked, else the
   * live entries alone. It does not wait, as a guard of that navigation may await it. `called`: for a `refresh()`, not a run that ended.
   */
  function refreshAfter(automatic = isAutomatic(), called = true): Promise<void> {
    if (!automatic) afterByUser = true
    if (called) afterCall = true
    if (refreshAfterPage) return Promise.resolve()
    refreshAfterPage = true
    void navigationEnded()
      .then(() => {
        const byUser = afterByUser
        const last = !afterCall
        refreshAfterPage = afterByUser = afterCall = false
        if (state.destroyed || state.errorPageRendered || state.unloading) return
        if (!pageDropped()) return refreshAsync()
        return refreshing ?? (byUser ? runPage(last) : automatically(() => runPage(last)))
      })
      .catch((error) => logClient("error", error))
    return Promise.resolve()
  }

  function refreshRun(
    target?: string | readonly string[] | HandlerReference,
    input?: unknown,
    asked = state.navigations,
  ): Promise<void> {
    if (typeof target === "string" || typeof target === "function" || Array.isArray(target)) {
      if (state.destroyed || state.errorPageRendered) return Promise.resolve()
      return typeof target === "function"
        ? whenSettled(() => refreshEntries(target, input))
        : refreshKeys(target as string | readonly string[], rerun)
    }
    if (state.destroyed) return Promise.resolve()
    if (state.errorPageRendered) {
      dropAll()
      return Promise.resolve()
    }
    if (underWay(asked)) {
      dropPage()
      return refreshAfter()
    }
    if (refreshing && !refreshOpen) {
      return (refreshNext ??= refreshing
        .catch(() => {})
        .then(() => {
          refreshNext = undefined
          return refreshRun(undefined, undefined, asked)
        }))
    }
    if (refreshing) return refreshing
    dropPage()
    return runPage()
  }

  /** The run of `refresh()`, once `dropPage` marked the page. No run follows a `last` one that ended: its own `load` may start the navigation that ends it, every time. */
  function runPage(last = false): Promise<void> {
    const automatic = isAutomatic()
    /** A navigation ended this run before its data showed. */
    let ended = false
    refreshOpen = true
    queueMicrotask(() => void (refreshOpen = false))
    refreshing = (async () => {
      const id = nextId()
      state.controller?.abort()
      const current = (state.controller = new AbortController())
      const stale = () => current.signal.aborted || id !== state.counter
      setState({ state: "idle", revalidation: "loading" })
      let loaded: boolean | "left" = false
      try {
        loaded = await revalidate(stale, current.signal, undefined, automatic)
      } finally {
        if (id === state.counter && state.navigationState.revalidation) setState({ state: "idle" })
      }
      if (loaded === "left") return
      if (stale()) ended = true
      else if (loaded) await refreshAsync()
    })().finally(() => {
      refreshing = undefined
      if (ended && !last) void refreshAfter(automatic, false)
    })
    return refreshing
  }

  function resume({ target, input, during, navigations }: AskedRefresh): Promise<void> {
    if (state.destroyed || state.errorPageRendered) return Promise.resolve()
    if (typeof target === "function") return whenSettled(() => refreshEntries(target, input))
    if (target !== undefined)
      return refreshKeys(target, (test) => {
        if (during) laterTests.push(test)
        else if (!markedOnScreen().size) return Promise.resolve()
        return runMarks(navigations)
      })
    return during || navigations !== state.navigations || underWay(navigations)
      ? refreshAfter()
      : (refreshing ?? runPage())
  }

  const focusWindow = dataOptions.refreshOnFocus
  let focusedAt = -Infinity
  if (typeof focusWindow === "number") {
    listen("visibilitychange", () => {
      if (
        document.visibilityState === "hidden" ||
        state.navigationState.state !== "idle" ||
        !isOnline() ||
        now() - focusedAt < focusWindow
      )
        return
      focusedAt = now()
      const failures = networkFailures
      void automatically(refreshRun)
        .then(() => {
          if (networkFailures !== failures) focusedAt = -Infinity
        })
        .catch((error) => logClient("error", error))
    })
  }
  if (dom && dataOptions.refreshOnReconnect) {
    const onOnline = () => {
      if (state.navigationState.state === "idle")
        void automatically(refreshRun).catch((error) => logClient("error", error))
    }
    addEventListener("online", onOnline)
    cleanups.push(() => removeEventListener("online", onOnline))
  }

  return {
    refresh: refreshRun,
    resume,
    rerunMarked(prefetched) {
      giveAnswer(prefetched)
      return (rerunning ??= runMarked())
    },
  }
}

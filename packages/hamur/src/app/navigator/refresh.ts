import type { HandlerReference, ReadFunction, RefreshTarget } from "../async-data.ts"
import type { DataResult } from "../data.ts"
import type { LazyRead } from "../reads.ts"
import type { GivenRead } from "./component-reads.ts"
import type { HamurRedirect, HamurRewrite } from "../redirect.ts"
import type { LazyRoute, PageModule } from "../routes.ts"
import type { TakenPrefetch } from "./data-request.ts"
import type { NavigatorHost } from "./host.ts"
import type { NavigatorReads, RefreshedReads, ReadsRefresh } from "./reads.ts"

/** A `refresh()` call that waited for this code. */
export interface AskedRefresh {
  target: RefreshTarget | undefined
  input: unknown
  /** The call came during a navigation, after which the refresh runs. */
  during: boolean
  /** `state.navigations` at the call. */
  navigations: number
}

/** The navigator's data refresh: `refresh()`, `refresh(key)`, the re-run of marked routes, and the focus and reconnect refreshes. */
export interface Refresh {
  /** `navigator.refresh` after its `app:data:refresh` hook. */
  refresh(target?: RefreshTarget, input?: unknown): Promise<void>
  /** Runs a refresh asked before this code was there, whose drops and marks were made at its call. */
  resume(asked: AskedRefresh): Promise<void>
  /**
   * Re-runs the marked routes on screen once no other page work runs; one run at a time. `prefetched` is the answer to show
   * for them, unless a mark or a drop came after its `mark`.
   */
  rerunMarked(prefetched?: TakenPrefetch): Promise<void>
  /** The reads on screen with the key of `given` show its value, with no request. */
  give(given: GivenRead): Promise<void>
}

const NO_DATA: DataResult = { type: "data", data: {} }

const isHandler = (fn: ReadFunction): fn is HandlerReference => "id" in fn && typeof fn.id === "string"

export function createRefresh(host: NavigatorHost): Refresh {
  const {
    app,
    features,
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
    functionsOf,
    pastCache,
    pageReads,
    loadReads,
    resumeShown,
    navigationError,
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
    waiters,
    state,
  } = host
  /** The keys whose entry a refresh of the page gives its value. */
  const primedKeys = new Set<string>()
  /** What ends once those that follow a read have its value. */
  let following: Array<Promise<void> | undefined> = []

  const follows = (key: string): boolean => app.asyncData?.follows(key) === true

  /** Ends once the entry of `key` has made its data of the value it was given. */
  const entryEnd = (key: string): Promise<void> | undefined => app.asyncData?.get(key)?.promise

  /** Refreshes every live entry but the ones the load just committed primed or a read of the page gave a value. */
  async function refreshAsync(): Promise<void> {
    if (!app.asyncData) return
    const keys = app.asyncData.hookedKeys().filter((key) => !primedKeys.has(key))
    primedKeys.clear()
    const ends = following
    following = []
    await Promise.all([refreshHooks(keys).catch((error) => logClient("error", error)), ...ends])
  }

  /** The named entries of `refresh(target, input)`; one a component no longer holds a hook for re-runs its own handler. */
  async function refreshEntries(keys: readonly string[]): Promise<void> {
    const store = app.asyncData
    if (!store) return
    await Promise.all(keys.map((key) => pastCache(() => (store.refreshHook(key) ?? (() => store.refresh(key)))())))
  }

  /**
   * The entries of `keys`, which the reads gave no value, run their own handlers. Once `gone` says the page was left, that is for the
   * components that stay, but for a key the next page reads too, and nothing waits for it.
   */
  function refreshOwn(keys: readonly string[], gone: () => boolean): Promise<void> {
    if (!gone()) return refreshEntries(keys)
    void refreshHooks(keys.filter((key) => !pageReads()?.has(key))).catch((error) => logClient("error", error))
    return Promise.resolve()
  }

  /** The reads that failed and left their value on screen. */
  function readsFailed(errors: readonly unknown[], automatic: boolean): void {
    if (automatic && errors.length) networkFailures++
    for (const error of errors) {
      if (automatic) {
        logClient("warn", error)
        continue
      }
      navigationError(error, "navigation", undefined)
      logShownError(error)
    }
  }

  /** Follows `result` where it is no data for the page on screen: `"left"` for a redirect, `false` for any other. */
  async function leavesWith(result: DataResult, href: string): Promise<false | "left" | undefined> {
    if (result.type === "data") return undefined
    if (result.type === "reload" && browser) {
      reloadApp({ path: href })
      return false
    }
    if (result.type === "reload" || result.type === "rewrite") {
      loadDocument(result.type === "rewrite" ? entries.location : href)
      return false
    }
    if (result.type === "error") {
      pageFailed(result.error)
      return false
    }
    let next
    try {
      next = appTarget(result.to, true)
    } catch (error) {
      pageFailed(error)
      return false
    }
    await go(next, { replace: true, fresh: true, ...(result.document ? { document: true } : {}) }, false)
    return "left"
  }

  /** Tells, when it is called later, whether the page now on screen left it. */
  function leaving(): () => boolean {
    const shownId = state.committedId
    return () => state.destroyed || state.unloading || state.errorPageRendered || state.committedId !== shownId
  }

  /** Sends `lazy` of `asked`, or without it the others, and shows what they give, unless `gone` says that another page shows by then: the keys that have a new value on screen. */
  async function showReads(
    asked: ReadsRefresh,
    url: URL,
    lazy: LazyRead | undefined,
    gone: () => boolean,
    automatic: boolean,
    file?: DataResult,
  ): Promise<readonly string[]> {
    if (gone()) return []
    const controller = new AbortController()
    const leave = () => (gone() ? controller.abort() : undefined)
    waiters.add(leave)
    try {
      const group = asked.send({ shown: new URL(entries.location), signal: controller.signal, file, lazy })
      if (!group) return []
      const rounds = pageReads()!.readRounds(group.outdated)
      let result = await group.join(NO_DATA)
      while (!gone()) {
        await untilSettled()
        await state.swapping?.entered
        if (gone()) return []
        if (!settled()) continue
        if (rounds.again(result)) {
          result = await group.join(NO_DATA)
          continue
        }
        if (result.type !== "data") {
          await leavesWith(result, url.href)
          return []
        }
        const { counter, shownPayload } = state
        const moved = () => counter !== state.counter || shownPayload !== state.shownPayload || rounds.due()
        let committed = false
        const next = group.payload(shownPayload)
        await repaint(
          () => gone() || (committed ? counter !== state.counter : moved()),
          next,
          () => {
            committed = true
            group.commit(next, state.currentRoute!.meta)
            readsFailed(group.failed(), automatic)
          },
        )
        if (committed) return group.given()
        if (!moved()) return []
      }
      return []
    } catch (error) {
      if (gone()) return []
      throw error
    } finally {
      waiters.delete(leave)
      controller.abort()
    }
  }

  /** The reads on screen `named` names, to send again; `undefined` when the page was left. */
  async function readsOnScreen(
    named: Pick<Parameters<NavigatorReads["refresh"]>[0], "functions" | "input" | "given">,
    gone: () => boolean,
  ): Promise<{ asked: ReadsRefresh; url: URL } | undefined> {
    const reads = await loadReads()
    if (!reads || gone()) return undefined
    if (state.resumePending) await resumeShown()
    const url = pageURL()
    const match = matchPath(url.pathname)
    if (!match || gone()) return undefined
    return { asked: await reads.refresh({ match, url, ...named, ask: () => undefined }), url }
  }

  /** Each lazy read of `asked` apart from the others, which are one. */
  const partsOf = ({ lazy, keys }: ReadsRefresh): Array<{ lazy: LazyRead | undefined; keys: readonly string[] }> => [
    { lazy: undefined, keys },
    ...lazy.map((each) => ({ lazy: each, keys: [each.key] })),
  ]

  /**
   * `refresh` of functions: the reads on screen and the entries of each. An entry with the key of a read takes the read's value, and
   * runs its own handler where the read gives none.
   */
  function refreshFunctions(functions: readonly ReadFunction[], input: unknown): Promise<void> {
    const start = async (automatic: boolean) => {
      const store = app.asyncData
      const keys = new Set(store ? functions.filter(isHandler).flatMap((fn) => asyncDataKeys(store, fn, input)) : [])
      const asking = (run: () => Promise<void>) => (automatic ? automatically(run) : run())
      const entries = (own: Iterable<string>) => asking(() => refreshEntries([...own]))
      if (!features.readsChunk && !features.reads) return entries(keys)
      const gone = leaving()
      let found: Awaited<ReturnType<typeof readsOnScreen>>
      try {
        found = await readsOnScreen({ functions, input }, gone)
      } finally {
        if (!found) await entries(keys)
      }
      if (!found) return
      const { asked, url } = found
      const parts = partsOf(asked)
      const shared = new Set(parts.flatMap((part) => part.keys).filter((key) => keys.has(key) && follows(key)))
      await Promise.all([
        entries([...keys].filter((key) => !shared.has(key))),
        ...parts.map(async ({ lazy, keys: read }) => {
          const given = await showReads(asked, url, lazy, gone, automatic)
          const own = read.filter((key) => shared.has(key))
          await Promise.all([
            asking(() =>
              refreshOwn(
                own.filter((key) => !given.includes(key)),
                gone,
              ),
            ),
            ...own.filter((key) => given.includes(key)).map(entryEnd),
          ])
        }),
      ])
    }
    const automatic = isAutomatic()
    return whenSettled(() => start(automatic))
  }

  async function give(given: GivenRead): Promise<void> {
    const left = leaving()
    const gone = () => left() || !given.fits()
    if (state.resumePending) return
    const found = await readsOnScreen({ given }, gone)
    if (!found) return
    const { asked, url } = found
    await Promise.all(partsOf(asked).map(({ lazy }) => showReads(asked, url, lazy, gone, true)))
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
   * Runs the `load` files and the reads of the page on screen, or reads its payload file on static output, unless every route
   * with a load or reads keeps its data by `shouldRefresh`, and commits it in place. `only` names the routes to run: every
   * other one is kept with the reads, and `shouldRefresh` is not asked. `"left"`: its answer was a redirect, which it followed.
   */
  async function revalidate(
    stale: () => boolean,
    signal: AbortSignal,
    only?: ReadonlySet<string>,
    automatic = false,
    prefetched?: TakenPrefetch,
  ): Promise<boolean | "left"> {
    primedKeys.clear()
    following = []
    let reading = only ? undefined : await loadReads()
    if (reading && state.resumePending) await resumeShown()
    const asksReads = !!(await reading?.shows(state.currentRoute))
    if (stale()) return false
    const url = pageURL()
    const shown = new URL(entries.location)
    const match = matchPath(url.pathname)
    const route = state.currentRoute
    if (!match || !route) return false
    let chain = loaderChain(match.chain, route.meta)
    const marked = state.markCount
    let kept = new Set<string>()
    let modules: Map<LazyRoute, PageModule>
    const answers = new Map<PageModule | undefined, boolean | undefined>()
    /** What `shouldRefresh` of `page` answers, asked once for its load and its reads. */
    const ask = (page: PageModule | undefined) => {
      if (!answers.has(page))
        answers.set(page, askPage(page, { currentUrl: url, nextUrl: url, defaultShouldRefresh: true }))
      return answers.get(page)
    }
    const keptOf = (records: LazyRoute[]) => {
      const out = new Set<string>()
      for (const record of records) {
        if (!record.hasLoader) continue
        if (only) {
          if (!only.has(record.name)) out.add(record.name)
        } else if (
          ask(modules.get(record)) === false &&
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
    const loads = fromFile || chain.some((record) => record.hasLoader && !kept.has(record.name))
    if (!loads && !asksReads) {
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
    /** The page as it shows once this is committed: until then the screen keeps the layout it has. */
    let to = route
    if (!fromFile) {
      const { layout } = route.meta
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
      } finally {
        if (route.meta.layout !== layout) {
          to = { ...route, meta: { ...route.meta } }
          if (layout === undefined) delete route.meta.layout
          else route.meta.layout = layout
        }
      }
      if (stale() || target === false) return false
      if (next) {
        await go(next.to, { replace: true, fresh: true, ...(next.document ? { document: true } : {}) }, false)
        return "left"
      }
      const chosen = loaderChain(match.chain, to.meta)
      if (chosen.length !== chain.length || chosen[0] !== chain[0]) {
        chain = chosen
        kept = keptOf(chain)
      }
      if (only && to !== route) {
        reading = await loadReads()
        if (stale()) return false
      }
    }
    const startTime = now()
    pageHook("page:start", to, { refresh: true, action: "refresh", startTime })
    const sendReads = async (file?: DataResult) => {
      const gone = leaving()
      if (!reading || !(await reading.shows(to))) return undefined
      const asked = await reading.refresh({ match, url, route: to, ask, ...(only ? { functions: [] } : {}) })
      const inFile = file?.type === "data" ? file.reads : undefined
      // They show when they are there, and the refresh waits only for the entry of a component that follows one.
      for (const lazy of asked.lazy) {
        if (Object.hasOwn(inFile?.[lazy.level] ?? {}, lazy.name)) continue
        const shared = follows(lazy.key)
        const shown = showReads(asked, url, lazy, gone, automatic, file)
          .then((given) =>
            !shared ? undefined : given.includes(lazy.key) ? entryEnd(lazy.key) : refreshOwn([lazy.key], gone),
          )
          .catch((error) => logClient("error", error))
        if (!shared) continue
        primedKeys.add(lazy.key)
        following.push(shown)
      }
      return asked.send({ shown, signal, file })
    }
    const sending = fromFile ? undefined : sendReads()
    sending?.catch(() => {})
    let data: DataResult
    let result: DataResult
    let group: RefreshedReads | undefined
    const taken = prefetched?.mark === state.markCount ? prefetched : undefined
    if (!taken) prefetched?.run.abort()
    const sent = taken?.sent ?? now()
    const sentMark = state.markCount
    try {
      const held = (state.shownPayload.data ?? {}) as Record<string, unknown>
      const load = () => localData(chain, url, to, kept, (name) => held[name], signal, context, shown)
      data = fromFile
        ? await fetchData(payloadURL(baseURL, match.path), signal, fetcher, "no-store", readPart)
        : await (taken ? taken.answer(load, stale) : loads ? load() : NO_DATA)
      if (stale()) return false
      if (fromFile && reading) {
        data = await reading.own(data, match, url, route)
        if (stale()) return false
      }
      group = await (fromFile ? sendReads(data) : sending)
      result = group ? await group.join(data) : data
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
    const rounds = group && reading?.readRounds(group.outdated)
    const settledReads = async () => {
      while (group && !stale() && rounds?.again(result)) result = await group.join(data)
    }
    try {
      await settledReads()
    } catch (error) {
      if (!stale()) pageFailed(error)
      return false
    }
    if (stale()) return false
    /** An automatic run that has no value for the layout it would show leaves the page as it is. */
    const keepsPage = () => {
      const missed = automatic ? group?.missed() : undefined
      if (missed) readsFailed([missed.error], automatic)
      return missed !== undefined
    }
    if (keepsPage()) return false
    const left = await leavesWith(result, url.href)
    if (left !== undefined || data.type !== "data") return left ?? false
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
    const keptStatus = loads || reading?.gaveStatus(match) ? undefined : state.shownPayload.status
    const deps = data.deps ?? {}
    const { urlReads } = data
    let repainted = false
    let committed = false
    while (result.type === "data") {
      const { shownPayload } = state
      const page = { ...shownPayload, data: next, status: group ? shownPayload.status : (result.status ?? keptStatus) }
      const payload = group ? group.payload(page, loads ? data : undefined) : page
      const { status } = payload
      const moved = () => shownPayload !== state.shownPayload || !!rounds?.due()
      repainted = await repaint(
        () => stale() || (!committed && moved()),
        payload,
        () => {
          committed = true
          if (to !== route) state.currentRoute!.meta.layout = to.meta.layout
          if (loads)
            commitRoutes(chain, match.params, url.search, (name) => !kept.has(name), deps, marked, {
              data: next,
              ...(urlReads ? { urlReads } : {}),
              sent,
              sentMark,
              gcTime: cacheTimes(route.meta).gcTime,
              ...(typeof status === "number" ? { status } : {}),
            })
          group?.commit(payload, route.meta)
          for (const key of group?.given() ?? [])
            if (follows(key)) {
              primedKeys.add(key)
              following.push(entryEnd(key))
            }
          readsFailed(group?.failed() ?? [], automatic)
          if (!only) clearDirty(kept, marked)
        },
        to === route ? undefined : to.meta,
      )
      if (repainted || committed || stale() || !moved()) break
      try {
        await settledReads()
      } catch (error) {
        if (!stale()) pageFailed(error)
        break
      }
    }
    if (!repainted && !committed && !stale()) {
      if (keepsPage()) {
        endHydration(hydration)
        return false
      }
      const left = await leavesWith(result, url.href)
      if (left !== undefined) {
        endHydration(hydration)
        return left
      }
    }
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
    const entries = whenSettled(() => refreshEntries([keys].flat()))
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
      .then(async () => {
        // Until the values of the first page are taken, `due` knows none of them.
        try {
          await (await loadReads())?.seeded()
        } catch (error) {
          logClient("error", error)
        }
        await navigationEnded()
      })
      .then(() => {
        const byUser = afterByUser
        const last = !afterCall
        refreshAfterPage = afterByUser = afterCall = false
        if (state.destroyed || state.errorPageRendered || state.unloading) return
        if (!pageDropped() && !pageReads()?.due()) return refreshAsync()
        return refreshing ?? (byUser ? runPage(last) : automatically(() => runPage(last)))
      })
      .catch((error) => logClient("error", error))
    return Promise.resolve()
  }

  function refreshRun(target?: RefreshTarget, input?: unknown, asked = state.navigations): Promise<void> {
    if (target !== undefined) {
      if (state.destroyed || state.errorPageRendered) return Promise.resolve()
      const functions = functionsOf(target)
      return functions ? refreshFunctions(functions, input) : refreshKeys(target as string | readonly string[], rerun)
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
      dropPage()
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
    const functions = functionsOf(target)
    if (functions) return refreshFunctions(functions, input)
    if (target !== undefined)
      return refreshKeys(target as string | readonly string[], (test) => {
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
    give,
  }
}

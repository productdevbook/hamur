import { deepActive, focusAfterNavigation, isTextEntry } from "../focus.ts"
import type { ResolvedRoute } from "../../adapter/types.ts"
import { HAMUR_E2109 } from "../../shared/diagnostics/server/HAMUR_E2109.ts"
import type { DataResult } from "../data.ts"
import type { Head } from "../head.ts"
import type { NavigateState } from "./navigate-state.ts"
import type { EntryState } from "./history.ts"
import { commitOnceNavigation, visitOnceNavigation } from "../once.ts"
import type { HookChain, Attempt, GoOptions, PopControl } from "./index.ts"
import type { PageReads } from "../reads.ts"
import type { EarlyReads } from "./reads.ts"
import type { HamurRedirect, HamurRewrite, RedirectFlags } from "../redirect.ts"
import type {
  PageModule,
  ResolvedLayout,
  Covering,
  LoadedSlot,
  ShownFailure,
  SlotErrors,
  SlotPage,
  SlotWait,
  TableMatch,
} from "../routes.ts"
import type { Leaving } from "../swap-targets.ts"
import type { Swap } from "../transition.ts"
import type { ViewTransitionHandle } from "../view-transition-option.ts"

/** What `navigate` tells `go` about the navigation it ran. */
export interface Run {
  attempt: Attempt
  ended: AbortController
}

/** A redirect after a rewrite leaves the URL asked for, so the rewrite's mask goes with it. */
function unrewritten(options: GoOptions): GoOptions {
  if (!options.rewrite) return options
  const kept = { ...options }
  delete kept.mask
  delete kept.rewrite
  return kept
}

export function createNavigate(context: NavigateState) {
  const {
    app,
    adapter,
    root,
    setRootHTML,
    payload,
    baseURL,
    fixedParams,
    fetcher,
    paths,
    middleware,
    layouts,
    appRoot,
    entries,
    named,
    origin,
    base,
    browser,
    dom,
    hasReroute,
    contextBase,
    contextHref,
    focusMode,
    rewrittenEntries,
    guards,
    deciding,
    heldPayloads,
    routeAnnouncer,
    blocked,
    routeGuardSteps,
    visibleQueue,
    clearHoverTimers,
    viewTransitionFor,
    startView,
    scrolls,
    pathKeyed,
    scrollSlot,
    saveScroll,
    scrollFor,
    now,
    noop,
    isLocation,
    sameState,
    withoutFormState,
    appLocation,
    readPayloadList,
    settle,
    beforeNavigate,
    discover,
    canonicalSlash,
    onScreen,
    shallow,
    writeEntry,
    go,
    navigationError,
    loadDocument,
    showErrorPage,
    pageOf,
    setState,
    pageURL,
    withEntry,
    showEntryState,
    rerouteOf,
    matchPath,
    interceptOf,
    opensDocument,
    showIntercept,
    openPending,
    startPending,
    holdPending,
    showPending,
    prefetchStyles,
    preloadRender,
    preloadIslands,
    loadDocuments,
    loadModules,
    resumeShown,
    pageReads,
    layoutOf,
    otherFile,
    primesAsync,
    payloadSource,
    staticSource,
    readFile,
    cacheTimes,
    refreshHooks,
    announceSkipped,
    pageHook,
    pageShown,
    onNavigateHooks,
    afterNavigate,
    routeHooks,
    openAttempt,
    featuresFor,
    slotNames,
    outlets,
    targetCss,
    addStyles,
    dropStyles,
    settleStyles,
    syncHead,
    showBoundary,
    setError,
    dropErrorTitle,
    endHydration,
    runUpdate,
    transitionFor,
    swapLevel,
    collectTargets,
    beginSwap,
    abortSwap,
    watchRoot,
    stopWatching,
    frame,
    dropped,
    DiagnosticError,
    rewriteQuery,
    stripBase,
    rewriteTarget,
    appTarget,
    pageAnnouncement,
    reloadsOnNavigate,
    CHUNK_FAILED_MESSAGE,
    reloadedRecently,
    chunkErrorsMode,
    reserveChunkReload,
    callChunkError,
    isChunkError,
    logShownError,
    logRenderFailure,
    logClient,
    hasRedirectRule,
    ruleRewrite,
    isPrerenderedData,
    noteBlocked,
    hashId,
    toPageError,
    createError,
    withBase,
    runMiddleware,
    setNavigationTiming,
    assertSameOrigin,
    resolveRedirect,
    redirectLoop,
    MAX_REWRITES,
    rewriteLoopError,
    rewriteAppPath,
    redirectTo,
    isRewrite,
    reloadApp,
    saveReloadState,
    createRouteContextValues,
    boundaryCatch,
    refuseUnlisted,
    resolveSearch,
    toResolvedRoute,
    layoutName,
    loadLayout,
    loadAppRoot,
    appRootOf,
    startBoundaries,
    settleBoundary,
    loadTemplates,
    loadSlots,
    slotsWithReads,
    slotInput,
    slotKey,
    slotFailure,
    loadPending,
    repaint,
    pageFailed,
    settled,
    untilSettled,
    appPathname,
    metaHeads,
    ownsDocument,
    renderTree,
    fetchServerPage,
    setServerPageHTML,
    leavingFrom,
    state,
  } = context

  /** The navigations that move no focus: the options that say so, a shallow or refreshing one, and one that keeps the page on screen. */
  function focusSkipped(options: GoOptions, to: ResolvedRoute, from: ResolvedRoute): boolean {
    if (options.keepFocus || options.scroll === false || options.shallow || (options.refreshAll && !options.redirected))
      return true
    return !state.errorPageRendered && swapLevel(to, from) === undefined
  }

  /** Leaves a text-entry control that still has the focus, and an element the app focused itself during the update. */
  function moveFocus(entering: Element[], hash: string, before: Element | null): void {
    const active = deepActive()
    if (active && isTextEntry(active)) return
    if (active && active !== before && active !== document.body) return
    focusAfterNavigation({ mode: focusMode === "root" ? "root" : "heading", id: hashId(hash), entering, root })
  }

  /** What the outlet of `slot` shows for its failed read, `undefined` when the app error page does. */
  function shownSlotError(
    slots: LoadedSlot[],
    slot: SlotPage,
    failed: Extract<DataResult, { type: "error" }>,
    url: URL,
  ): Promise<ShownFailure | undefined> {
    return slotFailure(
      slots.find((loaded) => loaded.slot === slot)!,
      slot.match.chain.findIndex((record) => record.name === failed.route),
      failed.error,
      appPathname(url),
    )
  }

  function slotFailed(error: unknown, to: ResolvedRoute | undefined): void {
    navigationError(error, "navigation", to)
    logShownError(error)
    void app.hooks?.callHook("page:error", toPageError(error)).catch((hookError) => logClient("error", hookError))
  }

  /**
   * Paints `slot` once its data came after the page of navigation `id`, or the page without `slot`, when no other page work runs; a
   * newer page drops it. `reads` are joined again when the cache was dropped since they ended. Without `waited` the values
   * renew those on screen. `covering` gives what paints the page with the component that shows a failure without `slot`, `undefined`
   * when the app error page does.
   */
  async function land(
    id: number,
    match: TableMatch,
    slots: LoadedSlot[],
    slot: SlotPage | undefined,
    first: DataResult,
    to: ResolvedRoute | undefined,
    painting: {
      waited: boolean
      reads: PageReads | undefined
      committed(): void
      covering(failed: Extract<DataResult, { type: "error" }>): Promise<(() => Promise<void>) | undefined>
    },
  ): Promise<void> {
    const { reads, waited } = painting
    let result = first
    const key = slot && slotKey(match, slot)
    const gone = () =>
      state.committedId !== id ||
      state.destroyed ||
      state.unloading ||
      state.errorPageRendered ||
      (waited && !state.slotWaits.has(key!))
    const rounds = reads && pageReads()?.readRounds(() => reads.outdated())
    const slotError = () =>
      slot && result.type === "error" ? shownSlotError(slots, slot, result, pageURL()) : undefined
    let shown = await slotError()
    while (!gone()) {
      await untilSettled()
      await state.swapping?.entered
      if (gone()) return
      if (!settled()) continue
      if (reads && rounds?.again(result)) {
        try {
          result = await reads.join()
        } catch (error) {
          result = { type: "error", error }
        }
        shown = await slotError()
        continue
      }
      if (result.type === "error" && !shown) {
        const { counter, shownPayload, currentRoute } = state
        let { error } = result
        let paint: (() => Promise<void>) | undefined
        try {
          if (!slot)
            paint = await painting.covering({
              ...result,
              ...(reads ? { reads: reads.onto(state.shownPayload.reads) } : {}),
            })
        } catch (failure) {
          error = failure
        }
        if (gone()) return
        if (
          counter !== state.counter ||
          shownPayload !== state.shownPayload ||
          currentRoute !== state.currentRoute ||
          rounds?.due()
        )
          continue
        if (!paint) return pageFailed(error)
        navigationError(error, "navigation", to)
        logShownError(error)
        return paint()
      }
      if (result.type === "redirect") {
        let next: string
        try {
          next = appTarget(result.to, true)
        } catch (error) {
          return pageFailed(error)
        }
        await go(next, { replace: true, fresh: true, ...(result.document ? { document: true } : {}) }, false)
        return
      }
      if (result.type === "reload" && browser) return void reloadApp({ path: pageURL().href })
      if (result.type === "reload" || result.type === "rewrite") return loadDocument(entries.location)
      const { counter, shownPayload } = state
      const values = result.reads
      const failure = result.type === "error" ? result : undefined
      const above = { ...(shownPayload.reads as Record<string, unknown> | undefined) }
      if (failure && slot) {
        const { chain } = slot.match
        const failed = chain.findIndex(({ name }) => name === failure.route)
        for (const { name } of chain.slice(Math.max(0, failed))) delete above[name]
      }
      const moved = () => shownPayload !== state.shownPayload || !!rounds?.due()
      let committed = false
      await repaint(
        () => counter !== state.counter || gone() || (!committed && moved()),
        {
          ...shownPayload,
          ...(values || failure ? { reads: reads ? reads.onto(above) : { ...above, ...values } } : {}),
          ...(reads?.over && !slot ? { status: pageReads()!.statusWith(reads, match, shownPayload) } : {}),
          ...(shown ? { slotErrors: { ...(shownPayload.slotErrors as SlotErrors | undefined), [key!]: shown } } : {}),
        },
        () => {
          committed = true
          if (key !== undefined) state.slotWaits.delete(key)
          painting.committed()
          if (failure) slotFailed(failure.error, to)
          for (const error of reads?.failed() ?? []) {
            navigationError(error, "navigation", to)
            logShownError(error)
          }
        },
      )
      if (committed || (counter === state.counter && !moved())) return
    }
  }

  return async function navigate(
    id: number,
    to: string,
    options: GoOptions,
    popstate: boolean,
    pop: EntryState | undefined,
    hops: number,
    run: Run,
  ): Promise<unknown> {
    const url = new URL(to, appLocation())
    const record = run.attempt
    let { from } = record
    let target: ResolvedRoute | undefined
    let undone: Promise<void> | undefined
    const undoPop = () => {
      if (!undone && popstate && pop?.hamurIndex !== undefined && pop.hamurIndex !== state.index) {
        state.restoreLanded?.()
        undone = new Promise<void>((landed) => (state.restoreLanded = landed))
        state.restoring = state.index
        entries.go(state.index - pop.hamurIndex)
      }
    }
    const popControl: PopControl | undefined = popstate
      ? {
          undo: undoPop,
          async replay(stale) {
            if (!undone) return
            await undone
            undone = undefined
            if (stale()) return
            await new Promise<void>((landed) => {
              state.replaying = { index: pop!.hamurIndex!, landed }
              entries.go(pop!.hamurIndex! - state.index)
            })
          },
        }
      : undefined
    const cancelled = () => {
      settle(record, { failure: { type: "cancelled" } })
      undoPop()
    }
    const leaving = async () => {
      record.nav.willUnload = true
      if (beforeNavigate(record)) return (cancelled(), false)
      if (await blocked(record, () => id !== state.counter, popControl)) {
        if (id === state.counter) cancelled()
        return false
      }
      state.unloading = true
      return true
    }
    /** The URL the address bar shows for this navigation; a rewrite keeps the one asked for. */
    const addressURL = options.rewrite
      ? new URL(`${url.origin}${baseURL.replace(/\/+$/, "")}${options.rewrite[0]!}`)
      : url
    let discoveryFailure: { error: unknown } | undefined
    const asked = `${url.pathname}${url.search}`
    if (!popstate && url.origin === origin) {
      // canonicalSlash matches the target, so its segment's file comes first
      const early = discover(url.pathname)
      if (early) {
        discoveryFailure = await early.then(
          () => undefined,
          (error: unknown) => ({ error }),
        )
        if (id !== state.counter) return
      }
      canonicalSlash(url)
    }
    if (!popstate && !options.shallow && !options.hashOnly && url.href === appLocation() && !state.errorPageRendered)
      options = { ...options, replace: true, scroll: options.scroll === true }
    const same = options.shallow && !popstate && options.mask === undefined ? onScreen(url) : undefined
    if (same) {
      state.controller?.abort()
      let redirecting: Promise<unknown> | undefined
      await shallow(
        id,
        url,
        same,
        () => {
          state.navigated = true
          writeEntry(url.href, options.replace, options.state)
        },
        async (route) => {
          record.nav.to = route
          const stale = () => id !== state.counter
          try {
            let answer: HamurRedirect | false | undefined = false
            if (!beforeNavigate(record) && !(await blocked(record, stale, undefined)))
              answer = await routeGuardSteps(record, same.chain, route, url.search, stale)
            if (stale()) return true
            if (answer === undefined) return false
            if (answer === false) return (cancelled(), true)
            const next = assertSameOrigin(resolveRedirect(answer, named, baseURL, addressURL), base).to
            const loop = redirectLoop(next, url, hops)
            if (loop) throw loop
            record.done = true
            if (state.attempt === record) state.attempt = undefined
            redirecting = go(
              next,
              { ...options, shallow: false, type: "goto", parent: record },
              false,
              undefined,
              hops + 1,
            )
          } catch (error) {
            if (stale()) return true
            record.error = toPageError(error)
            navigationError(error, "navigation", route)
            logShownError(error)
            if (state.errorPage === undefined || ownsDocument(state.errorPageMeta)) {
              state.unloading = true
              loadDocument(url.href)
              return true
            }
            state.navigated = true
            writeEntry(url.href, options.replace, options.state)
            showErrorPage(error, url)
          }
          return true
        },
        (error) => void (record.error = toPageError(error)),
        () => settle(record, { commit: true }),
        undefined,
        record,
      ).catch((error) => void (record.error = toPageError(error)))
      return redirecting
    }
    state.controller?.abort()
    const current = (state.controller = new AbortController())
    const fullLoad = () => {
      state.unloading = true
      return popstate
        ? loadDocument(entries.location, "reload")
        : loadDocument(options.rewrite ? options.mask! : url.href, options.replace ? "replace" : "assign")
    }

    const staleLoad = () => {
      if (!browser || options.rewrite) return fullLoad()
      state.unloading = true
      if (reloadApp({ path: url.href })) return
      state.unloading = false
      const error = createError({ status: 503, message: CHUNK_FAILED_MESSAGE })
      if (state.errorPage !== undefined) return failToErrorPage(error)
      record.error = error
      navigationError(error, "chunk", target)
      logShownError(error)
      setState({ state: "idle" })
    }

    const hashOnly = pageOf(url.href) === state.rendered && (options.hashOnly || url.hash !== pageURL().hash)
    const updated = reloadsOnNavigate(app) && !hashOnly && !(browser && reloadedRecently(url.href))
    if (url.origin !== origin || options.document || updated) {
      if (!(await leaving())) return
      if (updated) state.unloading = true
      if (
        updated &&
        browser &&
        !options.replace &&
        url.origin === origin &&
        !options.document &&
        reloadApp({ path: url.href })
      )
        return
      return popstate
        ? loadDocument(entries.location, "reload")
        : options.replace
          ? loadDocument(url.href, "replace")
          : loadDocument(url.href)
    }
    if (!popstate && !options.refreshAll && options.mask === undefined && !state.interception && hashOnly) {
      const shown = state.errorPageRendered ? undefined : state.currentRoute
      const route = shown && { ...shown, hash: url.hash, fullPath: `${shown.path}${url.search}${url.hash}` }
      if (record.linkBefore) {
        record.nav.to = route ?? null
        const stopped = beforeNavigate(record, true)
        record.nav.to = null
        if (id !== state.counter) return
        if (stopped) return cancelled()
      }
      state.navigated = true
      saveScroll()
      writeEntry(url.href, options.replace, options.state)
      if (shown && route) {
        state.currentRoute = withEntry(route)
        if (!sameState(shown.state, state.currentRoute.state)) await showEntryState()
      }
      void scrollFor(
        state.currentRoute ?? from,
        from,
        { scroll: options.scroll, hash: url.hash, popstate: false },
        () => id === state.counter,
      )
      settle(record, { commit: true })
      return
    }
    let committing = false
    /** The hold is decided: a pending tree that has not painted by then would only flash before the page. */
    let holdDecided = false

    const stale = () => current.signal.aborted || id !== state.counter
    const fail = (error: unknown) => {
      if (stale()) return
      record.error = toPageError(error)
      navigationError(error, "navigation", target)
      logShownError(error)
      setState({ state: "idle" })
      return fullLoad()
    }

    let early: EarlyReads | undefined
    // A slot that waits and the old values read again outlive the commit: the next one ends them, or an error in the page's place.
    const slotLoading = new AbortController()
    const endUncommitted = () => {
      if (state.committedId !== id) slotLoading.abort()
    }
    current.signal.addEventListener("abort", endUncommitted)
    run.ended.signal.addEventListener("abort", endUncommitted, { once: true })
    const commitHistory = () => {
      commitOnceNavigation(app, record.once)
      // The page is about to show, and code of the app may run from here on: a slot that still waits sends its own reads.
      pageReads()?.leave(early)
      if (!state.unpainted && state.key === state.screenKey) saveScroll()
      state.visibleFiles = 0
      state.committedId = id
      state.slotLoading?.abort()
      state.slotLoading = slotLoading
      state.slotWaits = new Map()
      committing = true
      state.navigated = true
      state.unpainted = true
      state.interception = undefined
      if (!popstate) {
        writeEntry(
          options.mask ?? url.href,
          options.replace,
          options.state,
          options.mask === undefined || options.rewrite
            ? undefined
            : { hamurMask: { to: url.href, unmaskOnReload: options.unmaskOnReload !== false } },
        )
        if (options.rewrite) rewrittenEntries.add(state.key)
        return
      }
      state.key = state.screenKey = pop?.hamurKey ?? state.key
      rewrittenEntries.delete(state.key)
      state.index = pop?.hamurIndex ?? state.index
      state.entryType = "pop"
    }
    const failToErrorPage = (error: unknown) => {
      if (stale()) return
      if (state.errorPage === undefined || ownsDocument(state.errorPageMeta)) return fail(error)
      record.error = toPageError(error)
      navigationError(error, "navigation", target)
      logShownError(error)
      commitHistory()
      showErrorPage(error, url)
      setState({ state: "idle" })
    }
    /** Renders `to`, an app path, under the URL asked for, as a masked navigation that writes no `hamurMask`. */
    const followRewrite = (to: string) => {
      const chain = options.rewrite ?? [`${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}`]
      let path = ""
      let next = ""
      try {
        path = rewriteQuery(rewriteTarget(to), url.search)
        next = `${withBase(path, baseURL)}${url.hash}`
        const resolved = new URL(next, url)
        if (resolved.origin !== url.origin || stripBase(resolved.pathname, baseURL) === undefined)
          throw new DiagnosticError(HAMUR_E2109, { path, baseURL })
      } catch (error) {
        return failToErrorPage(error)
      }
      if (chain.includes(path) || chain.length > MAX_REWRITES)
        return failToErrorPage(rewriteLoopError([...chain, path], 500))
      record.done = true
      if (state.attempt === record) state.attempt = undefined
      return go(
        next,
        {
          ...(popstate ? { replace: true } : options),
          mask: options.mask ?? url.href,
          rewrite: [...chain, path],
          type: "goto",
          parent: record,
        },
        false,
        undefined,
        hops,
      )
    }
    const resolvedRewrite = (value: HamurRewrite) => {
      let to
      try {
        to = rewriteAppPath(value, named)
      } catch (error) {
        return failToErrorPage(error)
      }
      return followRewrite(to)
    }
    const chunkFail = async (error: Error) => {
      if (stale()) return
      const reload = chunkErrorsMode() !== "manual" && reserveChunkReload(url.href)
      await callChunkError(app.hooks, { error, url: url.href, stage: "navigation", reload })
      if (stale()) return
      if (reload) {
        saveReloadState(url.href)
        return fail(error)
      }
      if (state.errorPage !== undefined)
        return failToErrorPage(createError({ status: 503, message: CHUNK_FAILED_MESSAGE, cause: error }))
      record.error = toPageError(error)
      navigationError(error, "chunk", target)
      logShownError(error)
      setState({ state: "idle" })
    }

    const discovering = discoveryFailure ? Promise.reject(discoveryFailure.error) : discover(url.pathname)
    if (discovering) {
      try {
        await discovering
      } catch (error) {
        return chunkFail(error instanceof Error ? error : new Error(String(error)))
      }
      if (stale()) return
    }
    dropped.push(...visibleQueue.clear())
    clearHoverTimers()
    const below = stripBase(url.pathname, baseURL)
    if (hasReroute && !options.rewrite && below !== undefined) {
      let mapped: string | undefined
      try {
        const answer = rerouteOf(url)
        const path = answer instanceof Promise ? await answer : answer
        if (path !== undefined && rewriteQuery(rewriteTarget(path), url.search) !== `${below}${url.search}`)
          mapped = path
      } catch (error) {
        if (stale()) return
        logClient("error", error)
        current.abort()
        return cancelled()
      }
      if (stale()) return
      if (mapped !== undefined) return followRewrite(mapped)
    }
    const redirects = (path: string) => !options.rewrite && hasRedirectRule(path, paths, url)
    let ruled: string | null | undefined
    try {
      ruled = below === undefined || redirects(below) ? undefined : ruleRewrite(below, "", paths)
    } catch {
      ruled = null
    }
    if (ruled === null) {
      if (!(await leaving())) return
      return fullLoad()
    }
    if (ruled !== undefined) return followRewrite(ruled)
    const match = matchPath(url.pathname)
    if (!match) {
      if (!(await leaving())) return
      return fullLoad()
    }
    const background = popstate ? pop?.hamurBackground : ""
    const intercepted =
      options.mask === undefined &&
      background !== undefined &&
      (!background || pageOf(new URL(background, appLocation()).href) === state.rendered)
        ? interceptOf(match)
        : undefined
    if (redirects(match.path) || (!intercepted && (match.chain.at(-1)!.islands || opensDocument(match)))) {
      if (!(await leaving())) return
      return fullLoad()
    }

    if (!popstate) saveScroll()
    const reuse = !(options.fresh || options.refreshAll || (!popstate && pageOf(url.href) === state.rendered))
    early = pageReads()?.start({
      match: intercepted?.match ?? match,
      url,
      hooked: record.linkBefore !== undefined,
      alone: !!intercepted,
      reuse: intercepted ? !options.refreshAll : reuse,
      fresh: options.refreshAll === true,
      signals: [current.signal, run.ended.signal],
    })
    const redirectFrom =
      (parent: Attempt, at: URL, how: GoOptions) =>
      async (next: string, flags: RedirectFlags, entered = false) => {
        const requested = how.rewrite ? new URL(withBase(how.rewrite[0]!, baseURL), at) : at
        const loop = redirectLoop(next, at, hops) ?? redirectLoop(next, requested, hops)
        if (loop) {
          if (parent === record) return failToErrorPage(loop)
          throw loop
        }
        parent.done = true
        if (state.attempt === parent) state.attempt = undefined
        await go(
          next,
          {
            ...(popstate ? { replace: true } : unrewritten(how)),
            ...(entered || flags.replace ? { replace: true } : {}),
            ...(flags.document ? { document: true } : {}),
            type: "goto",
            parent,
          },
          false,
          undefined,
          hops + 1,
        )
      }
    const follow = redirectFrom(record, url, options)
    if (intercepted)
      return showIntercept(id, url, intercepted, record, options, popstate ? pop : undefined, current, follow, early)
    setState({
      state: "loading",
      to: `${url.pathname}${url.search}${url.hash}`,
      requested: options.rewrite && options.mask ? pageOf(new URL(options.mask, url).href) : asked,
      type: record.nav.type,
      from,
      complete: record.nav.complete,
      pending: state.navigationState.pending,
    })
    const waitStart = now()
    let prefetchedData = false
    const gate = openPending(Date.now(), () => !stale() && !committing && !run.ended.signal.aborted, [
      current.signal,
      run.ended.signal,
    ])
    const pending = startPending(match, gate)

    let modules: PageModule[]
    const chunkStart = now()
    void readPayloadList()
    preloadRender(match.chain)
    const started = startBoundaries(match.chain)
    try {
      ;[modules] = await Promise.all([loadModules(match.chain), resumeShown(record)])
    } catch (error) {
      return isChunkError(error) ? chunkFail(error) : fail(error)
    }
    record.chunkMs += now() - chunkStart
    if (stale()) return
    from = record.from
    const reading = pageReads()
    const seeding = reading?.seeded()
    if (seeding) {
      await seeding
      if (stale()) return
    }
    let route: ResolvedRoute
    let redirect: HamurRedirect | HamurRewrite | false | undefined
    const navigationContext = createRouteContextValues()
    const caught = boundaryCatch(match.chain)
    try {
      await refuseUnlisted(match, fixedParams, caught)
      route = target = await resolveSearch(toResolvedRoute(url, match, modules), modules, caught)
      if (stale()) return
      preloadRender(undefined, layoutOf(route))
      record.nav.to = route
      gate.setMs(route.meta.pendingMs)
      if (route.meta.scripts === false || (route.meta.serverOnly === true && !match.chain.at(-1)!.serverOnly)) {
        if (!(await leaving())) return
        return fullLoad()
      }
      record.to = route
      if (beforeNavigate(record) || (await blocked(record, stale, popControl, gate))) redirect = false
      else {
        if (pending)
          void showPending(
            pending,
            id,
            match,
            modules,
            route,
            prefetchStyles,
            () => !stale() && !committing && !holdDecided && !state.unloading && !run.ended.signal.aborted,
          )
        redirect = await routeGuardSteps(record, match.chain, route, url.search, stale)
      }
      if (redirect === undefined && !stale())
        redirect = await runMiddleware(
          middleware,
          modules,
          route,
          state.currentRoute,
          { state: app.state, app, context: navigationContext },
          caught,
          record.once,
        )
    } catch (error) {
      return failToErrorPage(error)
    }
    if (stale()) return
    try {
      for (const { fn } of redirect === undefined ? [...guards] : []) {
        const answer = await deciding(() => fn(route, from))
        if (stale()) return
        if (answer === false) redirect = false
        else if (typeof answer === "string" || isLocation(answer)) redirect = redirectTo(answer)
        if (redirect !== undefined) break
      }
    } catch (error) {
      return failToErrorPage(error)
    }
    if (redirect === false) {
      current.abort()
      return cancelled()
    }
    if (isRewrite(redirect)) return resolvedRewrite(redirect)
    if (redirect) {
      let target
      try {
        target = assertSameOrigin(resolveRedirect(redirect, named, baseURL, addressURL), base)
      } catch (error) {
        return failToErrorPage(error)
      }
      return follow(target.to, target)
    }
    const chain = caught.failure ? match.chain.slice(0, caught.failure.index) : match.chain
    const restoreKey = popstate && reuse ? pop?.hamurKey : undefined
    const asksFile = reuse && !caught.failure && otherFile(url, match.chain)
    const pageFile = asksFile || (reuse && reading) ? await payloadSource(url, match) : undefined
    const payloadPath = asksFile ? pageFile : undefined
    if (stale()) return
    const times = cacheTimes(route.meta)
    const action = popstate ? "pop" : options.replace ? "replace" : "push"
    const direction = popstate && pop?.hamurIndex !== undefined && pop.hamurIndex < state.index ? "back" : "forward"
    const announcing = !!routeAnnouncer?.enabled && !announceSkipped(options, route, from)
    const leave = visitOnceNavigation(app, record.once)
    pageHook("page:start", route, { action, startTime: record.started })
    leave()
    if (announcing) record.announcing = routeAnnouncer!.begin()

    const serverPage = match.chain.at(-1)!.serverOnly && !caught.failure ? match.chain.at(-1)! : undefined
    const pageDocument =
      serverPage && fetchServerPage(url.href.split("#")[0]!, serverPage.name, current.signal, fetcher)
    pageDocument?.catch(() => {})
    if (state.seedingSlots) {
      await state.seedingSlots
      state.seedingSlots = undefined
      if (stale()) return
    }
    let css: string[] = []
    let cssTargets: Promise<string[]>
    let cssLayout: string | undefined
    try {
      const waiting = slotsWithReads(match).flatMap((slot) => {
        const first = slot.match.chain.find((record) => reading?.needs([record]))
        return first?.pending ? [`pending/${first.name}`] : []
      })
      cssLayout = layoutName(route.meta, layouts)
      cssTargets = targetCss(match.chain, cssLayout, [...slotNames(match), ...waiting])
    } catch {
      cssTargets = Promise.resolve([])
    }
    const cssLoad = cssTargets.then(
      (urls): Element[] | Promise<Element[]> => (stale() ? [] : addStyles(id, (css = urls), cssLayout)),
      (): Element[] => [],
    )
    const layoutStart = now()
    const layoutLoad = Promise.all([
      loadLayout(route.meta, layouts),
      loadAppRoot(appRootOf(appRoot, route.meta)),
      started,
      loadTemplates(match.chain),
      loadSlots(match, true, startBoundaries),
      featuresFor(route, options.viewTransition),
      cssTargets,
    ]).then(
      (value) => ((record.chunkMs += now() - layoutStart), { ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error }),
    )
    let file: DataResult | undefined
    if (typeof payloadPath === "object") file = payloadPath
    else if (payloadPath !== undefined) {
      const fileStart = now()
      const prefetched = heldPayloads.has(payloadPath)
      const answer = await readFile(payloadPath)
      record.dataMs += now() - fileStart
      if (stale()) return dropStyles(id, await cssLoad)
      preloadIslands(answer)
      if (answer.type === "data") {
        file = reading ? await reading.own(answer, match, url, route) : answer
        if (stale()) return dropStyles(id, await cssLoad)
        if (prefetched) prefetchedData = true
      }
    }
    const fromFile = isPrerenderedData() || file !== undefined
    let data: DataResult
    /** What the page has beside its reads, which alone run again. */
    let known: DataResult | undefined
    const sameChain =
      chain.length === state.shownChain.length && chain.every((record, at) => record === state.shownChain[at])
    const keptStatus = (): { status?: number } => {
      const status = !sameChain || reading?.gaveStatus(match) ? undefined : state.shownPayload.status
      return typeof status === "number" ? { status } : {}
    }
    let hooked = false
    let layout: ResolvedLayout | undefined
    let rootComponent: unknown
    let boundaries: (Covering | undefined)[] = []
    let templates: unknown[] = []
    let slots: LoadedSlot[] = []
    /** What the static build wrote for the page. */
    const readStatic = async (): Promise<DataResult> => {
      const source = await staticSource(match)
      if (typeof source === "object") return source
      if (heldPayloads.has(source)) prefetchedData = true
      const dataStart = now()
      const answer = await readFile(source)
      record.dataMs += now() - dataStart
      preloadIslands(answer)
      return reading ? reading.own(answer, match, url, route) : answer
    }
    let staticData: Promise<DataResult> | undefined
    const openReads = (
      part: Pick<
        Parameters<NonNullable<typeof reading>["open"]>[0],
        "chain" | "modules" | "layout" | "match" | "route"
      >,
      signal: AbortSignal,
      answer: DataResult | undefined,
    ) =>
      reading?.open({
        ...part,
        url,
        shown: addressURL,
        signal,
        renews: slotLoading.signal,
        file: answer,
        covered: pageFile !== undefined,
        reuse,
        fresh: options.refreshAll === true,
        historyKey: restoreKey,
        times,
        early,
      })
    const slotRuns = slotsWithReads(match, caught.failure?.index)
      .filter((slot) => reading?.needs(slot.match.chain))
      .map((slot) => {
        const { chain } = slot.match
        const at = chain.findIndex((record) => reading!.needs([record]))
        const load = async (): Promise<DataResult> => {
          const input = await slotInput(url, slot.match)
          const part = { chain, modules: await loadModules(chain), match: slot.match, route: input }
          const answer = isPrerenderedData() ? await (staticData ??= readStatic()) : file
          run.reads = openReads(part, slotLoading.signal, answer)
          return run.reads ? run.reads.join() : { type: "data" }
        }
        const run: {
          slot: SlotPage
          at: number
          ended: boolean
          pending: Promise<unknown> | undefined
          result: Promise<DataResult>
          reads?: PageReads | undefined
        } = {
          slot,
          at,
          ended: false,
          pending: chain[at]?.pending && loadPending(chain[at]).catch(() => undefined),
          result: Promise.resolve({ type: "data" }),
        }
        run.result = load()
        const end = () => {
          run.ended = true
        }
        run.result.then(end, end)
        return run
      })
    const readsPart = { chain, modules, layout: cssLayout, match, route }
    let mainReads = isPrerenderedData() ? undefined : openReads(readsPart, current.signal, file)
    const failedBefore = caught.failure
    let reads: Record<string, unknown> = {}
    let shownRuns: typeof slotRuns = []
    let waits = new Map<(typeof slotRuns)[number], SlotWait>()
    let slotErrors: SlotErrors = {}
    let slotFailures: unknown[] = []
    /** Shows `error` in the component of the route at `index`, with what `values` has for the reads of the levels above it. */
    const showCaught = async (
      { index, error }: { index: number; error: unknown },
      values: Record<string, unknown> | undefined,
      at: { id: number; url: URL; route: ResolvedRoute; layout: ResolvedLayout | undefined },
    ) => {
      const below = new Set(match.chain.slice(index).map(({ name }) => name))
      const shownReads = Object.fromEntries(Object.entries(values ?? {}).filter(([level]) => !below.has(level)))
      await showBoundary(
        at.url,
        at.route,
        match,
        modules,
        [at.layout, rootComponent, boundaries],
        index,
        error,
        css,
        at.id,
        Object.keys(shownReads).length ? shownReads : undefined,
      )
      if (state.committedId === id) reading?.show([], {}, route.meta)
    }
    const outdated = () => mainReads?.outdated() || shownRuns.some((run) => !waits.has(run) && run.reads?.outdated())
    const rounds = reading?.readRounds(outdated)
    for (;;) {
      if (failedBefore) caught.failure = failedBefore
      else delete caught.failure
      try {
        known ??= file ?? (fromFile ? await (staticData ??= readStatic()) : { type: "data", ...keptStatus() })
        if (isPrerenderedData() && known.type === "data") mainReads ??= openReads(readsPart, current.signal, known)
        data = known
        if (mainReads) {
          const readStart = now()
          data = await mainReads.join(known)
          record.dataMs += now() - readStart
        }
      } catch (error) {
        dropStyles(id, await cssLoad)
        return fail(error)
      }
      if (data.type === "error") {
        const failed = data
        if (
          caught.take(
            match.chain.findIndex((record) => record.name === failed.route),
            failed.error,
          )
        )
          data = { type: "data", ...(failed.reads ? { reads: failed.reads } : {}) }
      }
      const loadedLayout = await layoutLoad
      const addedCss = await cssLoad
      if (!stale() && loadedLayout.ok && mainReads?.outdated() && rounds?.again(data)) continue
      if (stale() || data.type !== "data" || !loadedLayout.ok) dropStyles(id, addedCss)
      if (stale()) return
      if (data.type === "redirect") {
        let next
        try {
          next = appTarget(data.to, true)
        } catch (error) {
          return failToErrorPage(error)
        }
        return follow(next, data)
      }
      if (data.type === "rewrite") return followRewrite(data.to)
      if (data.type === "reload") return staleLoad()
      if (data.type === "error") {
        // The reads of a layout whose chunk is lost fail with it, and that is a lost chunk.
        if (!loadedLayout.ok && isChunkError(loadedLayout.error)) return chunkFail(loadedLayout.error)
        return failToErrorPage(data.error)
      }
      if (!loadedLayout.ok)
        return isChunkError(loadedLayout.error) ? chunkFail(loadedLayout.error) : failToErrorPage(loadedLayout.error)
      ;[layout, rootComponent, boundaries, templates, slots] = loadedLayout.value
      if (!hooked) {
        hooked = true
        const waiting = onNavigateHooks(record.nav)
        if (waiting) {
          await waiting
          if (stale()) return dropStyles(id, await cssLoad)
        }
      }
      if (caught.failure) {
        const { index, error } = caught.failure
        const shownAt = await settleBoundary(boundaries, index, error)
        if (stale()) return dropStyles(id, await cssLoad)
        if (shownAt === undefined) {
          dropStyles(id, await cssLoad)
          return failToErrorPage(error)
        }
        caught.failure = { index: shownAt, error }
      }
      if (data.documentComponents) {
        await loadDocuments(data, current.signal)
        if (stale()) return dropStyles(id, await cssLoad)
      }

      reads = mainReads || isPrerenderedData() ? { ...data.reads } : {}
      shownRuns = slotRuns.filter(({ slot }) => !caught.failure || slot.owner < caught.failure.index)
      const covered = caught.failure ? [] : shownRuns.filter(({ pending }) => pending)
      waits = new Map()
      slotErrors = {}
      slotFailures = []
      const slotData: Array<{ slot: SlotPage; result: DataResult }> = []
      try {
        await Promise.all(shownRuns.filter((run) => !covered.includes(run)).map(({ result }) => result))
        for (const run of covered) {
          const component = run.ended ? undefined : await run.pending
          if (component !== undefined && !run.ended) waits.set(run, { at: run.at, component })
        }
        for (const run of shownRuns) {
          if (waits.has(run)) continue
          if (run.reads?.outdated()) run.result = run.reads.join()
          slotData.push({ slot: run.slot, result: await run.result })
        }
      } catch (error) {
        dropStyles(id, await cssLoad)
        return fail(error)
      }
      if (stale()) return dropStyles(id, await cssLoad)
      const ends = slotData.find(({ result }) => result.type !== "data")?.result
      if (rounds?.again(ends)) continue
      for (const { slot, result } of slotData) {
        if (result.type === "redirect") {
          dropStyles(id, await cssLoad)
          let next
          try {
            next = appTarget(result.to, true)
          } catch (error) {
            return failToErrorPage(error)
          }
          return follow(next, result)
        }
        if (result.type === "rewrite") {
          dropStyles(id, await cssLoad)
          return followRewrite(result.to)
        }
        if (result.type === "reload") return staleLoad()
        if (result.type === "error") {
          const shown = await shownSlotError(slots, slot, result, url)
          if (stale()) return dropStyles(id, await cssLoad)
          if (!shown) {
            dropStyles(id, await cssLoad)
            return failToErrorPage(result.error)
          }
          slotErrors[slotKey(match, slot)] = shown
          slotFailures.push(result.error)
        }
        Object.assign(reads, result.reads)
      }
      if (serverPage && !caught.failure) {
        let markup: string | undefined
        try {
          markup = await pageDocument
        } catch (error) {
          dropStyles(id, await cssLoad)
          return fail(error)
        }
        if (stale()) return dropStyles(id, await cssLoad)
        if (markup === undefined) {
          dropStyles(id, await cssLoad)
          return fullLoad()
        }
        setServerPageHTML(app, serverPage.name, markup)
      }
      const minimum = holdPending(route.meta.pendingMinMs, current.signal)
      if (!minimum) holdDecided = true
      if (minimum) {
        await minimum
        if (stale()) return dropStyles(id, await cssLoad)
      }
      // The last check of what the page shows: nothing waits between here and its commit.
      if (!rounds?.again()) break
    }
    if (caught.failure) {
      const { error } = caught.failure
      record.error = toPageError(error)
      navigationError(error, "navigation", target)
      logShownError(error)
      commitHistory()
      for (const failed of slotFailures) slotFailed(failed, target)
      state.currentRoute = route = withEntry(route)
      state.layoutRendered = true
      await showCaught(caught.failure, data.reads, { id, url, route, layout })
      if (id === state.counter) setState({ state: "idle" })
      return
    }
    if (import.meta.dev !== false && route.meta.instant === true && !pending) {
      const parts = [mainReads, ...shownRuns.filter((run) => !waits.has(run)).map((run) => run.reads)]
      const waited = parts.flatMap((part) => part?.wanted.flatMap(({ lazy, run }) => (lazy || !run ? [] : run)) ?? [])
      if ((!prefetchedData && !waited.length) || !waited.every((run) => run.ahead)) {
        const holding = match.chain.findLast((entry) => Object.values(entry.reads ?? {}).some(({ lazy }) => !lazy))
        noteBlocked({
          path: url.pathname,
          ms: now() - waitStart,
          file: holding?.file ?? match.chain.at(-1)?.file,
        })
      }
    }
    commitHistory()
    for (const [{ slot }, wait] of waits) state.slotWaits.set(slotKey(match, slot), wait)
    for (const error of slotFailures) slotFailed(error, target)
    state.currentRoute = route = withEntry(route)
    state.layoutRendered = true
    state.shownChain = match.chain
    if (file) {
      // State outlives the page, so the build's is left out and `useState` runs its `init` here.
      if (primesAsync(url, match.chain)) {
        state.hydratingFor = id
        app.asyncData?.prime(data.async ?? {})
      }
    } else if (fromFile) {
      for (const [name, value] of Object.entries(data.state ?? {})) if (!app.state.has(name)) app.state.set(name, value)
      if (app.asyncData) {
        state.hydratingFor = id
        app.asyncData.restore(data.async ?? {})
      }
    }
    state.shownDuringUpdate = undefined
    state.shownPayload = withoutFormState({
      ...payload,
      route: route.name,
      data: {},
      reads: Object.keys(reads).length ? reads : undefined,
      serverRendered: false,
      status: data.status,
      prerendered: fromFile ? true : undefined,
      boundary: undefined,
      slotErrors: slotFailures.length ? slotErrors : undefined,
    })
    const headChanged = syncHead(url, metaHeads(route), false, match.chain.at(-1)?.files)
    const renderStart = now()
    const view = viewTransitionFor(route, from, options)
    const plan = view || options.uaTransition ? undefined : transitionFor(route, from)
    abortSwap()
    let before: Leaving[] | undefined
    const paint: Parameters<typeof adapter.update>[0] = {
      url,
      route,
      tree: outlets(
        renderTree(match, modules, layout, rootComponent, boundaries, templates, route),
        match,
        slots,
        route,
        state.shownPayload,
      ),
      payload: state.shownPayload,
      head: app.head,
      app,
      navigator: context.navigator,
      baseURL: contextBase,
      href: contextHref,
      root,
      setRootHTML,
    }
    // After `outlets`, which puts the reads of a slot the page keeps in the payload.
    void app.hooks
      ?.callHook("page:data", {
        route,
        data: (state.shownPayload.reads ?? {}) as Record<string, Record<string, unknown>>,
      })
      .catch((error) => logClient("error", error))
    const shownNow = (groups: Array<PageReads | undefined>) =>
      reading?.show(
        groups.flatMap((group) => group ?? []),
        state.shownPayload,
        route.meta,
        { match, modules, route },
      )
    shownNow([mainReads, ...shownRuns.filter((run) => !waits.has(run)).map((run) => run.reads)])
    const covering = async (failed: Extract<DataResult, { type: "error" }>) => {
      const { error } = failed
      const taken = boundaryCatch(match.chain)
      if (
        !taken.take(
          match.chain.findIndex((entry) => entry.name === failed.route),
          error,
        )
      )
        return undefined
      const index = await settleBoundary(boundaries, taken.failure!.index, error)
      if (index === undefined) return undefined
      const at = { id: state.counter, url: pageURL(), route: state.currentRoute ?? route }
      const around = await loadLayout(at.route.meta, layouts)
      return () => showCaught({ index, error }, failed.reads, { ...at, layout: around })
    }
    let landing = Promise.resolve()
    const landLater = (
      slot: SlotPage | undefined,
      result: Promise<DataResult>,
      later: () => PageReads | undefined,
      waited = false,
    ) => {
      void result
        .catch((error: unknown): DataResult => ({ type: "error", error }))
        .then((data) => {
          const reads = later()
          const committed = () => {
            shownNow([reads])
            renewReads(slot, reads)
          }
          landing = landing.then(() =>
            land(id, match, slots, slot, data, target, { waited, reads, committed, covering }),
          )
          return landing
        })
        .catch((error) => logClient("error", error))
    }
    /** Reads the old values of `group`, which show, again. */
    function renewReads(slot: SlotPage | undefined, group: PageReads | undefined) {
      if (!group || state.committedId !== id) return
      group.renew(slotLoading.signal, (again) => landLater(slot, again.join(), () => again))
    }
    for (const run of waits.keys()) landLater(run.slot, run.result, () => run.reads, true)
    if (reading)
      run.ended.signal.addEventListener(
        "abort",
        () => {
          renewReads(undefined, mainReads)
          for (const slotRun of shownRuns) if (!waits.has(slotRun)) renewReads(slotRun.slot, slotRun.reads)
        },
        { once: true },
      )
    const entered: HookChain = { records: match.chain, modules, route, search: url.search }
    const newer = () => (view ? state.committedId !== id : id !== state.counter)
    const done: { swap?: Swap; left?: HookChain; scrollBefore?: { x: number; y: number }; entering?: Element[] } = {}
    const focusing = focusMode !== "none" && dom && !focusSkipped(options, route, from)
    const watchLevel =
      plan?.level ??
      ((focusing && focusMode === "heading") || announcing ? (swapLevel(route, from) ?? "page") : undefined)
    const activeBefore = focusing ? deepActive() : null
    const scroll = (): Promise<void> | undefined => {
      done.scrollBefore = dom ? { x: scrollX, y: scrollY } : undefined
      return record.keepScroll
        ? undefined
        : scrollFor(
            state.currentRoute ?? route,
            from,
            {
              scroll: options.scroll,
              hash: url.hash,
              saved: popstate || pathKeyed ? scrolls.get(scrollSlot(url.pathname)) : undefined,
              popstate,
            },
            () => !newer(),
          )
    }
    /** The update of a navigation: the tree, the head, the stylesheets, and inside a view transition the scroll; false when the navigation ended there. */
    const render = async (): Promise<boolean> => {
      let painted: ReturnType<typeof adapter.update>
      try {
        if (watchLevel && adapter.transitionTargets)
          before = leavingFrom(adapter.transitionTargets(paint)[watchLevel] ?? [])
        else if (watchLevel) watchRoot(id)
        painted = runUpdate(paint, true)
      } catch (error) {
        const deliberate = error === state.shownDuringUpdate
        state.shownDuringUpdate = undefined
        record.error = toPageError(error)
        navigationError(error, "render", target)
        if (!deliberate) logRenderFailure(error)
        if (!showErrorPage(error, url)) fullLoad()
        return false
      }
      if (state.shownDuringUpdate) {
        const shown = state.shownDuringUpdate
        state.shownDuringUpdate = undefined
        record.error = toPageError(shown)
        navigationError(shown, "render", target)
        if (!showErrorPage(shown, url)) fullLoad()
        return false
      }
      state.rendered = state.loadedPage = `${url.pathname}${url.search}`
      if (painted) {
        const mine = state.renders
        const superseded = () => newer() || state.renders !== mine
        try {
          await painted
        } catch (error) {
          if (superseded()) return false
          record.error = toPageError(error)
          navigationError(error, "render", target)
          logRenderFailure(error)
          if (!showErrorPage(error, url)) fullLoad()
          return false
        }
        if (superseded()) {
          // The newer navigation painted nothing yet, and may be cancelled: this page is the one on screen.
          if (state.renders === mine && !state.destroyed) pageShown(`${url.pathname}${url.search}`)
          return false
        }
      }
      record.renderMs = now() - renderStart
      const targets = watchLevel ? collectTargets(id, watchLevel, before, paint) : undefined
      done.entering = targets?.entering
      done.swap = plan && beginSwap(plan, route, targets)
      if (headChanged) (app.head as Partial<Head> | undefined)?.apply?.()
      settleStyles(id, css)
      state.errorPageRendered = false
      // Cleared only after the new tree replaced the error page, so a mounted error page never reads `undefined`.
      setError(undefined)
      dropErrorTitle()
      endHydration(id)
      if (!fromFile) app.asyncData?.renewPrimed()
      record.committed = true
      pageHook("page:finish", route, { action, startTime: record.started, duration: now() - record.started })
      pageShown(`${url.pathname}${url.search}`)
      if (options.refreshAll)
        void refreshHooks(
          (app.asyncData?.hookedKeys() ?? []).filter((key) => !(app.asyncData.follows(key) && reading?.gives(key))),
        ).catch((error) => logClient("error", error))
      if (!view) {
        done.left = state.hookChain
        state.guardChain = entered
      }
      if (view) {
        const scrolling = scroll()
        if (scrolling) await scrolling
      }
      return true
    }

    if (view) {
      state.rendered = state.loadedPage = `${url.pathname}${url.search}`
      done.left = state.hookChain
      state.guardChain = entered
    }
    let rendering: boolean
    let handle: ViewTransitionHandle | undefined
    if (view) {
      let begin!: () => Promise<boolean>
      const updated = new Promise<boolean>((resolve, reject) => {
        begin = () => {
          const run = newer() ? Promise.resolve(false) : render()
          run.then(resolve, reject)
          return run
        }
      })
      handle = startView(() => begin(), view.types, direction)
      rendering = handle ? await updated : await render()
    } else rendering = await render()
    if (!rendering) return void stopWatching(id)
    const { swap, left } = done
    const announced = () => {
      if (record.announcing === undefined) return
      const token = record.announcing
      record.announcing = undefined
      routeAnnouncer!.finish(token, () => pageAnnouncement(done.entering ?? [], root, url.pathname))
    }
    if (!view) {
      await frame()
      if (swap) await swap.left
    }
    if (state.destroyed) return
    // Superseded during the scroll frame: its commit still runs the route hooks, unless the newer one already did.
    if (newer()) {
      swap?.enter()
      announced()
      return void (state.hookChain === left && routeHooks(entered))
    }
    if (!view) {
      const scrolling = scroll()
      if (scrolling) {
        await scrolling
        if (newer()) {
          swap?.enter()
          announced()
          return void (state.hookChain === left && routeHooks(entered))
        }
      }
    }
    const { scrollBefore } = done
    if (swap) {
      swap.enter()
      void swap.entered
        .then(() => (swap.aborted ? undefined : app.hooks?.callHook("page:transition:finish", route)))
        .catch((error) => logClient("error", error))
    }
    if ((focusing || announcing) && handle) await handle.updateCallbackDone?.catch(noop)
    if (focusing && !newer()) moveFocus(done.entering ?? [], url.hash, activeBefore)
    announced()
    setState({ state: "idle" })
    const ms = (value: number) => Math.max(0, Math.round(value))
    setNavigationTiming(route, {
      from: record.fromPath,
      to: url.pathname,
      duration: ms(now() - record.started),
      dataMs: ms(record.dataMs),
      chunkMs: ms(record.chunkMs),
      renderMs: ms(record.renderMs),
    })
    void app.hooks?.callHook("page:rendered", route).catch((error) => logClient("error", error))
    afterNavigate(record.nav)
    // The scroll ran before onAfterNavigate, so a call there puts the position back in the same task, before a paint.
    if (record.keepScroll && scrollBefore && (scrollX !== scrollBefore.x || scrollY !== scrollBefore.y))
      scrollTo({ left: scrollBefore.x, top: scrollBefore.y, behavior: "instant" })
    settle(record, { commit: true })
    routeHooks(entered)
    if (options.intercept === undefined || id !== state.counter) return
    const shown = new URL(options.intercept, appLocation())
    const found = matchPath(shown.pathname)
    const over = found && interceptOf(found)
    if (over) {
      const slot = (state.attempt = openAttempt("popstate", pop, undefined))
      await showIntercept(id, shown, over, slot, {}, pop, current, redirectFrom(slot, shown, { replace: true }))
    } else void go(shown.href, {}, true, pop)
  }
}

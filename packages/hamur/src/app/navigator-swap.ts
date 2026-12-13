import type { ResolvedRoute } from "../adapter/types.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { logClient } from "./client-log.ts"
import {
  asksKeepAlive,
  asksTransition,
  asksViewTransition,
  featureOf,
  FEATURE_CHUNKS,
  keepAliveOf,
  type ClientFeatures,
} from "./features.ts"
import type { KeepAlive } from "./keepalive.ts"
import { KEEP_ALIVE_BASE, type KeepAliveOption } from "./keepalive-key.ts"
import type { NavigatorOptions } from "./navigator.ts"
import { appRootOf } from "./routes.ts"
import {
  outermost,
  SWAP_BASE,
  targetsFromList,
  targetsFromRecords,
  type Leaving,
  type SwapTargets,
} from "./swap-targets.ts"
import type { PageTransition, Swap, TransitionLevel } from "./transition.ts"
import type { NavigatorState } from "./navigator-state.ts"

export const sameParams = (a: ResolvedRoute["params"], b: ResolvedRoute["params"]) =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())

/**
 * What the page and layout swap and the features a navigation loads read of `createNavigator`'s closure:
 * `errorPageRendered`, `counter` and `destroyed` on the navigator state; the kept units are read back through a getter on what it returns.
 */
export interface SwapContext {
  readonly app: NavigatorOptions["app"]
  readonly adapter: NavigatorOptions["adapter"]
  readonly root: Element
  readonly dom: boolean
  readonly features: ClientFeatures
  readonly appRoot: NavigatorOptions["appRoot"]
  readonly pageTransition: false | PageTransition
  readonly layoutTransition: false | PageTransition
  readonly viewTransition: Exclude<NavigatorOptions["viewTransition"], undefined> | false
  readonly keepalive: KeepAliveOption | undefined
  readonly givenKeepAlive: KeepAlive | undefined
  readonly loadKeepAliveOutlet: NavigatorOptions["loadKeepAliveOutlet"]
  readonly hydrated: boolean
  readonly initialError: NavigatorOptions["error"]
  readonly state: NavigatorState
  layoutOf(route: ResolvedRoute): string | undefined
}

export function createSwap(context: SwapContext) {
  const {
    app,
    adapter,
    root,
    dom,
    features,
    appRoot,
    pageTransition,
    layoutTransition,
    viewTransition,
    keepalive,
    givenKeepAlive,
    loadKeepAliveOutlet,
    hydrated,
    initialError,
    layoutOf,
    state,
  } = context

  let swapping: Swap | undefined
  let keepAlive = givenKeepAlive
  let rootWatch: MutationObserver | undefined
  let watchedRecords: MutationRecord[] = []
  let watchOwner = -1
  const warnedTransitions = new Set<string>()

  function abortSwap(): void {
    swapping?.abort()
    swapping = undefined
  }

  /** Only the navigation that started the observer stops it; without an id it is stopped whoever owns it. */
  function stopWatching(owner?: number): void {
    if (owner !== undefined && owner !== watchOwner) return
    rootWatch?.disconnect()
    rootWatch = undefined
  }

  const devWarn = (key: string, message: string) => {
    if ((import.meta as { dev?: boolean }).dev !== true || warnedTransitions.has(key)) return
    warnedTransitions.add(key)
    logClient("warn", `[hamur] ${message}`)
  }

  const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

  /** `"layout"` when the layout or the app root changes, `undefined` when the page on screen stays (same records and params). */
  function swapLevel(to: ResolvedRoute, from: ResolvedRoute): TransitionLevel | undefined {
    const layoutSwap = layoutOf(to) !== layoutOf(from) || appRootOf(appRoot, to.meta) !== appRootOf(appRoot, from.meta)
    if (!layoutSwap && to.name === from.name && sameParams(to.params, from.params)) return undefined
    return layoutSwap ? "layout" : "page"
  }

  /** The transition a swap from `from` to `to` runs, or none; a layout swap runs the layout transition only. */
  function transitionFor(
    to: ResolvedRoute,
    from: ResolvedRoute | null | undefined,
  ): { transition: PageTransition; level: TransitionLevel } | undefined {
    const feature = features.transitions
    if (!dom || !from || state.errorPageRendered || !feature) return undefined
    const config = { pageTransition, layoutTransition }
    for (const key of ["pageTransition", "layoutTransition"] as const) {
      if ((import.meta as { dev?: boolean }).dev && !feature.isTransitionMeta(to.meta[key]))
        devWarn(
          `${key}:${to.name}`,
          diagnostic("HAMUR_W3001", `meta.${key} of ${to.name} is not false or { name, … }; ignored`),
        )
    }
    const level = swapLevel(to, from)
    if (!level) return undefined
    const transition = feature.resolveTransition(config, to.meta, level)
    if (!transition || reducedMotion()) return undefined
    return { transition, level }
  }

  /** What a navigation to `to` asks for that is not installed yet. */
  function missingFeatures(
    to: ResolvedRoute,
    call: unknown,
  ): Record<"transitions" | "viewTransitions" | "keepAlive", boolean> {
    return {
      transitions: dom && !features.transitions && asksTransition({ pageTransition, layoutTransition }, to.meta),
      viewTransitions:
        dom && !features.viewTransitions && asksViewTransition(viewTransition, to.meta.viewTransition, call),
      keepAlive: !keepAlive && asksKeepAlive(to.meta, keepalive),
    }
  }

  /** Loads what a navigation to `to` asks for and the entry did not install; `undefined` when it asks for nothing more, so it awaits nothing. */
  function featuresFor(to: ResolvedRoute, call: unknown): Promise<unknown> | undefined {
    const loads: Promise<unknown>[] = []
    const missing = missingFeatures(to, call)
    if (missing.transitions) loads.push(featureOf(features, "transitions", FEATURE_CHUNKS.transitions))
    if (missing.viewTransitions) loads.push(featureOf(features, "viewTransitions", FEATURE_CHUNKS.viewTransitions))
    if (missing.keepAlive)
      loads.push(
        Promise.resolve(keepAliveOf(features, adapter, loadKeepAliveOutlet)).then(
          (feature) =>
            void (keepAlive ??= feature.createKeepAlive(KEEP_ALIVE_BASE, keepalive, () => app.asyncData.retain())),
        ),
      )
    return loads.length ? Promise.all(loads) : undefined
  }

  /** The elements the update that just settled put on screen and took off it, from the adapter's `transitionTargets` or the observer `watchRoot` started; stops the observer. */
  function collectTargets(
    owner: number,
    level: TransitionLevel,
    before: Leaving[] | undefined,
    paint: Parameters<typeof adapter.update>[0],
  ): SwapTargets | undefined {
    let targets: SwapTargets | undefined
    if (before) targets = targetsFromList(before, adapter.transitionTargets?.(paint)[level] ?? [])
    else if (rootWatch && watchOwner === owner)
      targets = targetsFromRecords([...watchedRecords, ...rootWatch.takeRecords()])
    stopWatching(owner)
    return targets
  }

  /** Starts the leave and the enter of the update that just settled; none when it added and removed no element. */
  function beginSwap(
    plan: { transition: PageTransition; level: TransitionLevel },
    route: ResolvedRoute,
    targets: SwapTargets | undefined,
  ): Swap | undefined {
    if (!targets) return undefined
    if (!targets.leaving.length && !targets.entering.length) {
      if ((import.meta as { dev?: boolean }).dev)
        devWarn(
          `none:${plan.level}:${route.name}`,
          diagnostic(
            "HAMUR_W3002",
            `${plan.level}Transition on ${route.path} needs an element: the update added or removed none`,
          ),
        )
      return undefined
    }
    return (swapping = features.transitions!.startSwap(plan.transition, targets, SWAP_BASE))
  }

  function watchRoot(owner: number): void {
    stopWatching()
    if (typeof MutationObserver !== "function") return
    watchOwner = owner
    watchedRecords = []
    rootWatch = new MutationObserver((records) => watchedRecords.push(...records))
    rootWatch.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "style"],
      attributeOldValue: true,
    })
  }

  /** `appear`: the first mount (never a hydration) enters the element children of `root`. */
  function appear(route: ResolvedRoute): void {
    const config = { pageTransition, layoutTransition }
    if (
      !dom ||
      hydrated ||
      state.errorPageRendered ||
      initialError !== undefined ||
      !asksTransition(config, route.meta)
    )
      return
    const mark = state.counter
    void featureOf(features, "transitions", FEATURE_CHUNKS.transitions)
      .then((feature) => {
        const transition = feature.resolveTransition(config, route.meta, "page")
        if (!transition?.appear || reducedMotion()) return
        return feature.whenChildren(root).then((children) => {
          const entering = outermost(children)
          if (state.destroyed || state.counter !== mark || swapping || !entering.length) return
          const started = (swapping = feature.startSwap(
            { ...transition, mode: "default" },
            { leaving: [], entering },
            SWAP_BASE,
          ))
          return started.entered.then(() =>
            started.aborted ? undefined : app.hooks?.callHook("page:transition:finish", route),
          )
        })
      })
      .catch((error) => logClient("error", error))
  }

  return {
    abortSwap,
    stopWatching,
    devWarn,
    reducedMotion,
    swapLevel,
    transitionFor,
    missingFeatures,
    featuresFor,
    collectTargets,
    beginSwap,
    watchRoot,
    appear,
    get keepAlive() {
      return keepAlive
    },
  }
}

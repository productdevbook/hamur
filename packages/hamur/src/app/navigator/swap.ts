import type { ResolvedRoute } from "../../adapter/types.ts"
import { logClient } from "../client-log.ts"
import {
  asksKeepAlive,
  asksTransition,
  asksViewTransition,
  featureOf,
  FEATURE_CHUNKS,
  keepAliveOf,
  type ClientFeatures,
} from "../features.ts"
import type { KeepAlive } from "../keepalive.ts"
import { KEEP_ALIVE_BASE, type KeepAliveOption } from "../keepalive-key.ts"
import type { NavigatorOptions } from "./index.ts"
import { appRootOf } from "../routes.ts"
import { outermost, SWAP_BASE } from "../swap-targets.ts"
import type { PageTransition, TransitionLevel } from "../transition.ts"
import type { NavigatorState } from "./state.ts"

export const sameParams = (a: ResolvedRoute["params"], b: ResolvedRoute["params"]) =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())

/**
 * What the swap's start and the features a navigation loads read of `createNavigator`'s closure:
 * `errorPageRendered`, `counter`, `destroyed` and `swapping` on the navigator state; the kept units are read back through a getter on what it returns.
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

  let keepAlive = givenKeepAlive
  const warnedTransitions = new Set<string>()

  function abortSwap(): void {
    state.swapping?.abort()
    state.swapping = undefined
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
          if (state.destroyed || state.counter !== mark || state.swapping || !entering.length) return
          const started = (state.swapping = feature.startSwap(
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
    devWarn,
    reducedMotion,
    swapLevel,
    missingFeatures,
    featuresFor,
    appear,
    get keepAlive() {
      return keepAlive
    },
  }
}

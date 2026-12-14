import type { ResolvedRoute } from "../../adapter/types.ts"
import { HAMUR_W3002 } from "../../shared/diagnostics/client/HAMUR_W3002.ts"
import type { ClientFeatures } from "../features.ts"
import type { Leaving, SwapTargets } from "../swap-targets.ts"
import type { PageTransition, Swap, TransitionLevel } from "../transition.ts"
import type { BaseFunctions } from "./host.ts"
import type { NavigatorState } from "./state.ts"
import type { NavigatorOptions } from "./types.ts"

/** What the page and layout swap of a navigation reads of `createNavigator`'s closure: `errorPageRendered` and `swapping` on the navigator state. */
export interface SwapStepsContext extends Pick<
  BaseFunctions,
  "diagnostic" | "HAMUR_W3001" | "targetsFromList" | "targetsFromRecords" | "SWAP_BASE"
> {
  readonly adapter: NavigatorOptions["adapter"]
  readonly root: Element
  readonly dom: boolean
  readonly features: ClientFeatures
  readonly pageTransition: false | PageTransition
  readonly layoutTransition: false | PageTransition
  readonly state: NavigatorState
  devWarn(key: string, message: string): void
  reducedMotion(): boolean
  swapLevel(to: ResolvedRoute, from: ResolvedRoute): TransitionLevel | undefined
}

export function createSwapSteps(context: SwapStepsContext) {
  const {
    adapter,
    root,
    dom,
    features,
    pageTransition,
    layoutTransition,
    devWarn,
    reducedMotion,
    swapLevel,
    targetsFromList,
    targetsFromRecords,
    SWAP_BASE,
    state,
  } = context
  let rootWatch: MutationObserver | undefined
  let watchedRecords: MutationRecord[] = []
  let watchOwner = -1

  /** Only the navigation that started the observer stops it; without an id it is stopped whoever owns it. */
  function stopWatching(owner?: number): void {
    if (owner !== undefined && owner !== watchOwner) return
    rootWatch?.disconnect()
    rootWatch = undefined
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
          context.diagnostic(context.HAMUR_W3001, { key, to: to.name, forms: "false or { name, … }" }),
        )
    }
    const level = swapLevel(to, from)
    if (!level) return undefined
    const transition = feature.resolveTransition(config, to.meta, level)
    if (!transition || reducedMotion()) return undefined
    return { transition, level }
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
          context.diagnostic(HAMUR_W3002, { plan: plan.level, route: route.path }),
        )
      return undefined
    }
    return (state.swapping = features.transitions!.startSwap(plan.transition, targets, SWAP_BASE))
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

  return { stopWatching, transitionFor, collectTargets, beginSwap, watchRoot }
}

import { createAttemptSteps, type AttemptStepsContext } from "./attempt-steps.ts"
import { createBoundary, type BoundaryContext } from "./boundary.ts"
import { createDataRequest, type DataRequestContext } from "./data-request.ts"
import type { NavigatorHost } from "./host.ts"
import { createNavigate } from "./navigate.ts"
import type { NavigateState } from "./navigate-state.ts"
import { createPagePrefetch, type PagePrefetchContext } from "./page-prefetch.ts"
import { createPreloads, type PreloadsContext } from "./preloads.ts"
import { createRepaint, type RepaintContext } from "./repaint.ts"
import { createSwapSteps, type SwapStepsContext } from "./swap-steps.ts"

/** The parts of the navigator only a navigation, a page prefetch or a repaint runs, which the engine builds. */
export type EngineParts = ReturnType<typeof createPreloads> &
  ReturnType<typeof createAttemptSteps> &
  ReturnType<typeof createSwapSteps> &
  ReturnType<typeof createBoundary> &
  ReturnType<typeof createDataRequest>

/** What `createNavigator` hands the engine: its closure through `host`, and the functions of the base modules. */
export type EngineHost = NavigatorHost &
  Omit<NavigateState & RepaintContext & PagePrefetchContext, keyof EngineParts> &
  PreloadsContext &
  AttemptStepsContext &
  SwapStepsContext &
  BoundaryContext &
  DataRequestContext

/** The navigation, the repaint and the page prefetch, over `host` and the parts built here. */
export function createEngine(host: EngineHost) {
  const swap = createSwapSteps(host)
  const context: EngineHost & EngineParts = Object.assign(
    Object.create(host) as EngineHost,
    createPreloads(host),
    createAttemptSteps(host),
    swap,
    createBoundary(host),
    createDataRequest(host),
  )
  return {
    stopWatching: swap.stopWatching,
    navigate: createNavigate(context),
    repaint: createRepaint(context),
    prefetch: createPagePrefetch(context).prefetch,
  }
}

import type { ResolvedRoute } from "../../adapter/types.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W3001 } from "../../shared/diagnostics/client/HAMUR_W3001.ts"
import type { AppContext } from "../app.ts"
import { logClient } from "../client-log.ts"
import type { ClientFeatures } from "../features.ts"
import type { GoOptions } from "./index.ts"
import {
  isViewTransitionOption,
  resolveViewTransition,
  type ViewTransitionHandle,
  type ViewTransitionOption,
} from "../view-transition-option.ts"
import type { NavigatorState } from "./state.ts"

/** What view transitions read of `createNavigator`'s closure: `errorPageRendered` on the navigator state. */
export interface ViewTransitionState {
  readonly dom: boolean
  readonly app: AppContext
  readonly features: ClientFeatures
  readonly viewTransition: ViewTransitionOption
  readonly state: NavigatorState
  reducedMotion(): boolean
  devWarn(key: string, message: string): void
}

export function createViewTransitions(context: ViewTransitionState) {
  const { dom, app, features, viewTransition, reducedMotion, devWarn, state } = context
  let viewRunning: ViewTransitionHandle | undefined

  function skipView(): void {
    const running = viewRunning
    viewRunning = undefined
    try {
      running?.skipTransition()
    } catch {}
  }

  /** The view transition of a navigation to `to`, or none; when one runs, the class transition does not. */
  function viewTransitionFor(
    to: ResolvedRoute,
    from: ResolvedRoute | null | undefined,
    options: GoOptions,
  ): { types: string[] } | undefined {
    const feature = features.viewTransitions
    if (
      !dom ||
      !from ||
      state.errorPageRendered ||
      options.shallow ||
      options.uaTransition ||
      !feature?.viewTransitionSupported(document)
    )
      return undefined
    if ((import.meta as { dev?: boolean }).dev && !isViewTransitionOption(to.meta.viewTransition))
      devWarn(
        `viewTransition:${to.name}`,
        diagnostic(HAMUR_W3001, {
          key: "viewTransition",
          to: to.name,
          forms: 'true, false, "always" or { enabled, types? }',
        }),
      )
    const plan = resolveViewTransition(viewTransition, to.meta.viewTransition, options.viewTransition)
    return plan && (plan.always || !reducedMotion()) ? plan : undefined
  }

  /** Starts the view transition that runs `update`; the one running is skipped by the next navigation. */
  function startView(
    update: () => Promise<boolean>,
    types: string[],
    direction: string,
  ): ViewTransitionHandle | undefined {
    const handle = features.viewTransitions!.startViewTransition(document, update, types, direction)
    if (handle) {
      const started = (viewRunning = handle)
      const ended = () => void (viewRunning === started && (viewRunning = undefined))
      started.finished.then(ended, ended)
      void app.hooks?.callHook("page:view-transition:start", started).catch((error) => logClient("error", error))
    }
    return handle
  }

  return { skipView, viewTransitionFor, startView }
}

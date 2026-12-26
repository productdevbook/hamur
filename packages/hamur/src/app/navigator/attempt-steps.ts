import type { ResolvedRoute } from "../../adapter/types.ts"
import type { ClientFeatures } from "../features.ts"
import type { Navigation, NavigateHook } from "../navigation.ts"
import type { TableMatch } from "../routes.ts"
import type { BaseFunctions } from "./host.ts"
import type { NavigatorState } from "./state.ts"
import type { NavigationState, NavigatorOptions, PendingGate, PendingStart } from "./types.ts"

const DEFAULT_PENDING_MS = 1000
const DEFAULT_PENDING_MIN_MS = 500

const validMs = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0

/** What the `onNavigate` hooks and the pending state of a navigation read of `createNavigator`'s closure: the navigator state, which they read and write. */
export interface AttemptStepsContext extends Pick<BaseFunctions, "logClient" | "loadPending" | "ownParams"> {
  readonly features: ClientFeatures
  readonly navigation: NavigatorOptions["navigation"]
  readonly navigateHooks: ReadonlyArray<{ fn: NavigateHook }>
  readonly state: NavigatorState
  noop(): void
  setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void
  dispatchNavigation(name: "hamur:navigate", nav: Navigation): boolean
}

export function createAttemptSteps(context: AttemptStepsContext) {
  const {
    features,
    navigation,
    navigateHooks,
    noop,
    setState,
    dispatchNavigation,
    logClient,
    loadPending,
    ownParams,
    state,
  } = context

  /** Each `onNavigate`; a promise when one returned one. */
  function onNavigateHooks(nav: Navigation): Promise<unknown> | undefined {
    const waits: Promise<unknown>[] = []
    for (const { fn } of [...navigateHooks]) {
      try {
        const result = fn(nav)
        if (result && typeof (result as Promise<void>).then === "function")
          waits.push(Promise.resolve(result).catch((error) => logClient("error", error)))
      } catch (error) {
        logClient("error", error)
      }
    }
    dispatchNavigation("hamur:navigate", nav)
    return waits.length ? Promise.all(waits) : undefined
  }

  /** Started with a navigation to `match`; `undefined` without the pending-components feature, when its first page not on the painted page has no pending component, or the screen shows an error. */
  function startPending(match: TableMatch, gate: PendingGate): PendingStart | undefined {
    const screen = state.paintedPage
    if (!features.pendingComponents || !screen || state.errorPageRendered) return undefined
    const value = (params: ResolvedRoute["params"], name: string) => JSON.stringify(params[name] ?? null)
    const at = match.chain.findIndex(
      (record, index) =>
        record.name !== screen.names[index] ||
        ownParams(record).some((name) => value(match.params, name) !== value(screen.params, name)),
    )
    const record = match.chain[at]
    if (!record?.pending) return undefined
    return { screen, at, component: loadPending(record).catch(() => undefined), elapsed: gate.turned }
  }

  /** Turns `pending` true `pendingMs` after `started` while `live()`; the timer ends with any of `signals`. */
  function openPending(begin: number, live: () => boolean, signals: AbortSignal[]): PendingGate {
    const configured = navigation?.pendingMs
    let ms = validMs(configured) ? configured : DEFAULT_PENDING_MS
    let started = begin
    let paused = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let turn: () => void = noop
    const turned = new Promise<void>((resolve) => (turn = resolve))
    const fire = () => {
      timer = undefined
      if (!live() || paused || state.navigationState.state !== "loading") return
      if (!state.navigationState.pending) setState({ ...state.navigationState, pending: true })
      turn()
    }
    const arm = () => {
      clearTimeout(timer)
      timer = undefined
      if (!live() || paused) return
      const wait = started + ms - Date.now()
      if (wait <= 0) fire()
      else timer = setTimeout(fire, wait)
    }
    for (const signal of signals)
      signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer)
          turn()
        },
        { once: true },
      )
    arm()
    return {
      turned,
      setMs(value) {
        if (!validMs(value) || value === ms) return
        ms = value
        arm()
      },
      pause() {
        paused = true
        clearTimeout(timer)
        timer = undefined
      },
      resume() {
        paused = false
        started = Date.now()
        arm()
      },
    }
  }

  /** Resolves once `minMs` passed since `pending` turned true, or at once when it did not turn true, nothing shows the pending state or `signal` aborts. */
  function holdPending(minMs: unknown, signal: AbortSignal): Promise<void> | undefined {
    const since = state.pendingSince
    if (
      !state.navigationState.pending ||
      since === undefined ||
      signal.aborted ||
      !(state.pendingShown || state.pendingRead)
    )
      return undefined
    const wait = since + (validMs(minMs) ? minMs : (navigation?.pendingMinMs ?? DEFAULT_PENDING_MIN_MS)) - Date.now()
    if (wait <= 0) return undefined
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer)
        signal.removeEventListener("abort", done)
        resolve()
      }
      const timer = setTimeout(done, wait)
      signal.addEventListener("abort", done, { once: true })
    })
  }

  return { onNavigateHooks, startPending, openPending, holdPending }
}

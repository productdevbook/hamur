import type { AppContext } from "./app.ts"

/** What the bar shows: `progress` 0 to 100, `isLoading` while it is visible, `error` when the last navigation failed. */
export interface LoadingIndicatorState {
  progress: number
  isLoading: boolean
  error: boolean
}

export interface LoadingIndicatorOptions {
  /** Milliseconds the estimated progress takes to approach 100; 2000 when absent. */
  duration?: number
  /** Milliseconds a navigation runs before the bar shows; 200 when absent. */
  throttle?: number
  /** Milliseconds the bar holds 100 after the finish; 500 when absent. */
  hideDelay?: number
  /** Milliseconds between the bar hiding and its progress going back to 0; 400 when absent. */
  resetDelay?: number
  /** The progress (0 to 100) after `elapsed` ms of a `duration` ms estimate. */
  estimatedProgress?: (duration: number, elapsed: number) => number
}

export interface LoadingIndicatorFinish {
  /** Hide the bar at once instead of holding 100 for `hideDelay`. */
  force?: boolean
  error?: boolean
}

/** The part of the navigator the store follows (`useNavigation()` of the library reads the same). */
export interface LoadingIndicatorSource {
  get(): { state: string }
  /** The same state without counting as a read of `pending`; preferred when present. */
  peek?(): { state: string }
  subscribe(listener: () => void): () => void
}

export interface LoadingIndicatorStore {
  get(): LoadingIndicatorState
  subscribe(listener: () => void): () => void
  start(): void
  finish(options?: LoadingIndicatorFinish): void
  set(progress: number): void
  /** Stops every timer and resets the state. */
  clear(): void
  /**
   * Starts the store when `source.get().state` leaves `"idle"` and finishes it when it is `"idle"` again. Calls count: the first
   * binds, the last remover unbinds and clears, so an adapter calls it when a component mounts and removes it when it unmounts.
   */
  follow(source: LoadingIndicatorSource): () => void
}

/** The look of the bar that `LoadingIndicator` of every adapter takes. */
export interface LoadingIndicatorLook {
  color?: string
  errorColor?: string
  height?: number
}

/** The props of `LoadingIndicator` in every adapter. */
export type LoadingIndicatorProps = LoadingIndicatorLook &
  Pick<LoadingIndicatorOptions, "duration" | "throttle" | "estimatedProgress">

/** The methods `useLoadingIndicator()` returns next to the state, in every adapter. */
export type LoadingIndicatorActions = Pick<LoadingIndicatorStore, "start" | "finish" | "set" | "clear">

export const LOADING_INDICATOR_COLOR = "#2563eb"
export const LOADING_INDICATOR_ERROR_COLOR = "#dc2626"
export const LOADING_INDICATOR_HEIGHT = 3

/** Every prop of `LoadingIndicator`, for libraries that declare their props. */
export const LOADING_INDICATOR_PROPS = [
  "color",
  "errorColor",
  "height",
  "duration",
  "throttle",
  "estimatedProgress",
] as const satisfies readonly (keyof LoadingIndicatorLook | keyof LoadingIndicatorOptions)[]

const TICK = 50
const stores = new WeakMap<object, LoadingIndicatorStore>()

/** Default: `(2 / π) × 100 × atan(elapsed / duration × 100 / 50)`. */
export function defaultEstimatedProgress(duration: number, elapsed: number): number {
  return (2 / Math.PI) * 100 * Math.atan(((elapsed / duration) * 100) / 50)
}

/** The options a component takes from its props: the defined ones of `LoadingIndicatorOptions` only. */
export function loadingIndicatorOptions(props: LoadingIndicatorOptions): LoadingIndicatorOptions {
  const options: LoadingIndicatorOptions = {}
  if (props.duration !== undefined) options.duration = props.duration
  if (props.throttle !== undefined) options.throttle = props.throttle
  if (props.hideDelay !== undefined) options.hideDelay = props.hideDelay
  if (props.resetDelay !== undefined) options.resetDelay = props.resetDelay
  if (props.estimatedProgress !== undefined) options.estimatedProgress = props.estimatedProgress
  return options
}

/**
 * The loading indicator store of `app`. One store per app: the first call makes it with its `options`, later calls
 * return it and their options are ignored. On the server (`app.event` is set) the store is inert: no timers, no follow.
 */
export function createLoadingIndicator(app: AppContext, options: LoadingIndicatorOptions = {}): LoadingIndicatorStore {
  const existing = stores.get(app)
  if (existing) return existing
  const {
    duration = 2000,
    throttle = 200,
    hideDelay = 500,
    resetDelay = 400,
    estimatedProgress = defaultEstimatedProgress,
  } = options
  const server = app.event !== undefined
  const listeners = new Set<() => void>()
  let state: LoadingIndicatorState = { progress: 0, isLoading: false, error: false }
  let startedAt = 0
  let ticker: ReturnType<typeof setInterval> | undefined
  let throttleTimer: ReturnType<typeof setTimeout> | undefined
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  let resetTimer: ReturnType<typeof setTimeout> | undefined

  function change(next: Partial<LoadingIndicatorState>): void {
    const merged = { ...state, ...next }
    if (merged.progress === state.progress && merged.isLoading === state.isLoading && merged.error === state.error)
      return
    state = merged
    for (const listener of [...listeners]) listener()
  }

  function stopTimers(): void {
    clearInterval(ticker)
    clearTimeout(throttleTimer)
    clearTimeout(hideTimer)
    clearTimeout(resetTimer)
    ticker = throttleTimer = hideTimer = resetTimer = undefined
  }

  function show(): void {
    startedAt = Date.now()
    change({ isLoading: true })
    ticker = setInterval(
      () =>
        change({
          progress: Math.min(99, Math.max(state.progress, estimatedProgress(duration, Date.now() - startedAt))),
        }),
      TICK,
    )
  }

  function hide(): void {
    clearInterval(ticker)
    ticker = undefined
    hideTimer = setTimeout(() => {
      change({ isLoading: false })
      resetTimer = setTimeout(() => change({ progress: 0, error: false }), resetDelay)
    }, hideDelay)
  }

  const store: LoadingIndicatorStore = {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    start() {
      if (server) return
      stopTimers()
      change({ progress: 0, error: false, isLoading: false })
      if (throttle > 0) throttleTimer = setTimeout(show, throttle)
      else show()
    },
    finish({ force = false, error = false } = {}) {
      if (server) return
      const shown = state.isLoading
      stopTimers()
      if (force || !shown) {
        change({ progress: 0, isLoading: false, error })
        return
      }
      change({ progress: 100, error })
      hide()
    },
    set(progress) {
      if (server) return
      change({ progress: Math.max(0, Math.min(100, progress)) })
      if (state.progress >= 100 && state.isLoading) {
        stopTimers()
        hide()
      }
    },
    clear() {
      stopTimers()
      change({ progress: 0, isLoading: false, error: false })
    },
    follow,
  }

  let followers = 0
  let unfollow: (() => void) | undefined

  function follow(source: LoadingIndicatorSource): () => void {
    if (server) return () => {}
    if (followers++ === 0) {
      const read = () => source.peek?.() ?? source.get()
      let busy = read().state !== "idle"
      if (busy) store.start()
      const stop = source.subscribe(() => {
        const now = read().state !== "idle"
        if (now === busy) return
        busy = now
        if (now) store.start()
        else store.finish()
      })
      unfollow = () => {
        stop()
        store.clear()
      }
    }
    let removed = false
    return () => {
      if (removed) return
      removed = true
      if (--followers === 0) unfollow?.()
    }
  }

  stores.set(app, store)
  return store
}

/**
 * Writes the bar's look and `state` to `element` through `element.style`, which a CSP `style-src` does not govern: the
 * server renders the element with no `style` attribute. While the bar is not loading the width stays at `progress`
 * (0 after the reset) so a hiding bar fades instead of shrinking.
 */
export function paintLoadingIndicator(
  element: HTMLElement,
  state: LoadingIndicatorState,
  look: LoadingIndicatorLook = {},
): void {
  const {
    color = LOADING_INDICATOR_COLOR,
    errorColor = LOADING_INDICATOR_ERROR_COLOR,
    height = LOADING_INDICATOR_HEIGHT,
  } = look
  const style = element.style
  style.setProperty("position", "fixed")
  style.setProperty("top", "0")
  style.setProperty("left", "0")
  style.setProperty("right", "auto")
  style.setProperty("pointer-events", "none")
  style.setProperty("z-index", "999999")
  style.setProperty("height", `${height}px`)
  style.setProperty("background", state.error ? errorColor : color)
  style.setProperty("transition", "width 0.1s, height 0.4s, opacity 0.4s")
  style.setProperty("view-transition-name", "hamur-loading-indicator")
  style.setProperty("width", `${state.progress}%`)
  style.setProperty("opacity", state.isLoading ? "1" : "0")
}

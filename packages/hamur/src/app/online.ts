import type { OfflineRetry } from "./offline-retry.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3044 } from "../shared/diagnostics/client/HAMUR_E3044.ts"

/** The smallest `usePoll()` interval. */
export const MIN_POLL_INTERVAL = 1000

const hasDocument = () => typeof document !== "undefined" && typeof document.addEventListener === "function"
export const hasWindow = () => typeof addEventListener === "function" && typeof removeEventListener === "function"

/** Whether the document is shown; `true` where there is no document. */
export function isVisible(): boolean {
  return !hasDocument() || document.visibilityState !== "hidden"
}

/** `navigator.onLine` in the browser; `true` on the server and where the browser does not say. */
export function isOnline(): boolean {
  return (globalThis.navigator as { onLine?: unknown } | undefined)?.onLine !== false
}

/** Calls `listener` with the new state on every `online` and `offline` event; returns the unsubscribe function. On the server it does nothing. */
export function subscribeOnline(listener: (online: boolean) => void): () => void {
  if (!hasWindow()) return () => {}
  const online = () => listener(true)
  const offline = () => listener(false)
  addEventListener("online", online)
  addEventListener("offline", offline)
  return () => {
    removeEventListener("online", online)
    removeEventListener("offline", offline)
  }
}

/** `ms` when it is a number of at least 1000, else the `RangeError` `usePoll()` throws. */
export function pollInterval(ms: number): number {
  if (typeof ms !== "number" || !(ms >= MIN_POLL_INTERVAL))
    throw new DiagnosticError(HAMUR_E3044, { minimum: MIN_POLL_INTERVAL, value: String(ms) })
  return ms
}

let automatic = 0

/** Runs `fn` as a trigger no user started (a poll tick, focus, reconnect); a refresh it starts keeps the page when the network fails. */
export function automatically<T>(fn: () => T): T {
  automatic++
  try {
    return fn()
  } finally {
    automatic--
  }
}

/** Whether the code running now was started by `automatically`, up to its first `await`. */
export function isAutomatic(): boolean {
  return automatic > 0
}

/**
 * Calls `run` every `ms` while the document is visible and the browser online: hiding it stops the timer,
 * showing it starts a new one; a tick while offline is skipped. Returns the stop function. Where there is no document
 * (the server) it does nothing.
 */
export function startPoll(ms: number, run: () => unknown): () => void {
  pollInterval(ms)
  if (!hasDocument()) return () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  const schedule = () => {
    clearTimeout(timer)
    timer = isVisible() ? setTimeout(tick, ms) : undefined
  }
  const tick = () => {
    timer = undefined
    if (stopped) return
    if (isVisible() && isOnline()) {
      try {
        void Promise.resolve(automatically(run)).catch(() => {})
      } catch {}
    }
    schedule()
  }
  const onVisibility = () => !stopped && schedule()
  document.addEventListener("visibilitychange", onVisibility)
  schedule()
  return () => {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener("visibilitychange", onVisibility)
  }
}

let offlineRetry: OfflineRetry | undefined

/** Set by the client entry from `experimental.offlineRetry`: the waiting part, which the entry imports only when it is on. */
export function setOfflineRetry(retry: OfflineRetry | undefined): void {
  offlineRetry = retry
}

export function offlineRetryOf(): OfflineRetry | undefined {
  return offlineRetry
}

const networkErrors = new WeakSet<object>()

/** Marks `error` as a failure of the transport (`fetch` rejected), which `experimental.offlineRetry` waits out. */
export function markNetworkError(error: unknown): void {
  if (typeof error === "object" && error !== null) networkErrors.add(error)
}

/** Whether `markNetworkError` marked `error`. */
export function isNetworkError(error: unknown): boolean {
  return typeof error === "object" && error !== null && networkErrors.has(error)
}

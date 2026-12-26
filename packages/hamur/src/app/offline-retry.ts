import { hasWindow } from "./online.ts"

/** `app.offlineRetry`: the first wait, the longest wait and the time after which a request gives up. */
export const OFFLINE_RETRY = { first: 1000, max: 30_000, giveUp: 300_000 } as const

/** The waiting part of `app.offlineRetry`, which the client entry imports and hands to `start` only when it is on. */
export interface OfflineRetry {
  retryOffline: typeof retryOffline
}

/** Resolves after `ms`, or earlier on the `online` event; rejects with the abort reason when `signal` aborts. */
function waitOnline(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const done = () => {
      clearTimeout(timer)
      if (hasWindow()) removeEventListener("online", done)
      signal?.removeEventListener("abort", abort)
      resolve()
    }
    const abort = () => {
      clearTimeout(timer)
      if (hasWindow()) removeEventListener("online", done)
      reject(signal!.reason)
    }
    const timer = setTimeout(done, ms)
    if (hasWindow()) addEventListener("online", done)
    signal?.addEventListener("abort", abort, { once: true })
  })
}

/**
 * `app.offlineRetry`: runs `request`; when it fails with an error `isNetwork` accepts (and `signal` did not
 * abort), waits for the `online` event or the next delay (1, 2, 4 … 30 s) and runs it again, until it settles otherwise or
 * 5 min passed since the first failure, when the last error is thrown. An abort of `signal` ends the wait with its reason.
 */
export async function retryOffline<T>(
  request: () => Promise<T>,
  isNetwork: (error: unknown) => boolean,
  signal?: AbortSignal,
): Promise<T> {
  let delay: number = OFFLINE_RETRY.first
  let failedAt: number | undefined
  for (;;) {
    try {
      return await request()
    } catch (error) {
      if (signal?.aborted || !isNetwork(error)) throw error
      const now = Date.now()
      failedAt ??= now
      const left = failedAt + OFFLINE_RETRY.giveUp - now
      if (left <= 0) throw error
      await waitOnline(Math.min(delay, left), signal)
      signal?.throwIfAborted()
      if (Date.now() - failedAt >= OFFLINE_RETRY.giveUp) throw error
      delay = Math.min(delay * 2, OFFLINE_RETRY.max)
    }
  }
}

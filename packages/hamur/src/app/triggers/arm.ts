/** What a trigger watches: `watch` calls `fire` once its condition holds and returns what releases the watch. */
export type Watch = (fire: () => void) => () => void

/** Resolves once when `watch` fires, never rejects, and releases the watch on firing or on `signal`'s abort, leaving the promise pending. */
export function armTrigger(watch: Watch, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return new Promise<void>(() => {})
  return new Promise<void>((resolve) => {
    let active = true
    let stop: (() => void) | undefined
    const release = () => {
      if (!active) return
      active = false
      stop?.()
      signal?.removeEventListener("abort", release)
    }
    stop = watch(() => {
      if (!active) return
      release()
      resolve()
    })
    if (active) signal?.addEventListener("abort", release, { once: true })
    else stop()
  })
}

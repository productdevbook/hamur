import { armTrigger } from "./arm.ts"

const IDLE_TIMEOUT = 2000
const IDLE_FALLBACK = 200

/** `"idle"`: `requestIdleCallback` with `timeout`, else `setTimeout(…, 200)`. */
export function whenIdle({
  timeout = IDLE_TIMEOUT,
  signal,
}: { timeout?: number; signal?: AbortSignal } = {}): Promise<void> {
  return armTrigger((fire) => {
    if (typeof globalThis.requestIdleCallback === "function") {
      const id = globalThis.requestIdleCallback(fire, { timeout })
      return () => globalThis.cancelIdleCallback(id)
    }
    const id = setTimeout(fire, IDLE_FALLBACK)
    return () => clearTimeout(id)
  }, signal)
}

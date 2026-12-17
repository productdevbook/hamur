import type { AppContext } from "./app.ts"
import { logClient } from "./client-log.ts"

const mounted = new WeakSet<object>()
const IDLE_TIMEOUT = 2000

/** `createAppContext` calls it: the app counts as mounted from its first `app:mounted` on. */
export function trackMounted(app: AppContext): void {
  app.hooks.hookOnce("app:mounted", () => {
    mounted.add(app)
  })
}

function idle(run: () => void): void {
  if (typeof globalThis.requestIdleCallback === "function")
    globalThis.requestIdleCallback(run, { timeout: IDLE_TIMEOUT })
  else setTimeout(run, 1)
}

/** Runs `fn` once in the browser after `app:mounted`, when idle; at the next idle if the app is already mounted; nothing on the server. A throw or a rejection is logged. */
export function whenAppReady(app: AppContext, fn: () => void | Promise<unknown>): void {
  if (typeof window === "undefined") return
  const run = () =>
    idle(() => {
      try {
        Promise.resolve(fn()).catch((error: unknown) => logClient("error", error))
      } catch (error) {
        logClient("error", error)
      }
    })
  if (mounted.has(app)) run()
  else app.hooks.hookOnce("app:mounted", run)
}

import { appGlobal } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"

let current: ClientContext | undefined

export const setClientContext = (ctx: ClientContext): void => void (current = ctx)

/** The app context of the page once its client started, else `undefined`. */
export const startedClientContext = (): ClientContext | undefined => current

/**
 * The app context of the page, for a browser function that needs it before the client started: on a resumed page whose
 * client waits for its first event, it starts the client with `__<appId>_start()` first.
 */
export async function clientContext(): Promise<ClientContext> {
  if (!current) {
    const start = (globalThis as Record<string, unknown>)[appGlobal("_start")]
    if (typeof start === "function") await (start as () => Promise<void>)()
  }
  if (!current) throw new Error("@hamur/adapter-qwik: the app's client has not started on this page")
  return current
}

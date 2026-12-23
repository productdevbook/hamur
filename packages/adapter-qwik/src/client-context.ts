import { _getDomContainer, _waitUntilRendered } from "@qwik.dev/core/internal"
import { appGlobal } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"

let current: ClientContext | undefined
const first = Promise.withResolvers<void>()

export const setClientContext = (ctx: ClientContext): void => {
  current = ctx
  first.resolve()
}

/** Resolves once Qwik has written what it is rendering in the app at `root` to the page. */
export const rendered = (root: Element): Promise<void> =>
  _waitUntilRendered(_getDomContainer(root.querySelector("hamur-app") ?? root))

/** The app context of the page once its client started, else `undefined`. */
export const startedClientContext = (): ClientContext | undefined => current

/**
 * The app context of the page, for a browser function that needs it before the client started: on a resumed page whose
 * client waits for its first event, it starts the client with `__<appId>_start()` first; on one whose client starts on
 * load, it waits for that start, which qwikloader can run a `document-ready` task ahead of.
 */
export async function clientContext(): Promise<ClientContext> {
  if (current) return current
  const start = (globalThis as Record<string, unknown>)[appGlobal("_start")]
  if (typeof start !== "function") await first.promise
  else await (start as () => Promise<void>)()
  if (!current) throw new Error("@hamur/adapter-qwik: the app's client has not started on this page")
  return current
}

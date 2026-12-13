import { logClient } from "../app/client-log.ts"
import { islandFailed, noteIslandCall } from "../app/island-run.ts"
import { bounded, type SwapHost, type SwapRuntime } from "./islands.ts"

/**
 * The swap module's host on an island page, loaded with the swap module. A swap's payload becomes the page's; when the islands'
 * app was made, it takes the payload's route, module data and new state keys, and the islands that start after the swap wait on
 * its `page:start` (at most `pluginWait`) and `page:finish`.
 */
export function swapHost(runtime: SwapRuntime): SwapHost {
  const { marked, baseURL, viewTransition, pluginWait, loadIslandApp } = runtime
  return {
    marked,
    baseURL,
    ...(viewTransition === undefined ? {} : { viewTransition }),
    adopt(text, sent) {
      const payload = runtime.adopt(text, sent)
      const before = runtime.app()
      if (!before) return
      const swapped = Promise.all([
        runtime.settle(
          Promise.all([before, loadIslandApp()]).then(([context, { swappedIslandContext }]) =>
            swappedIslandContext(context, payload, sent),
          ),
        ),
        loadIslandApp(),
      ])
      // `page:finish` is called before the islands' wait settles, so it runs before the islands that wait on it hydrate.
      runtime.hold((waited) =>
        bounded(
          Promise.all([waited, swapped]).then(([, [{ app, route }, { callIslandHook }]]) =>
            callIslandHook(app, "page:start", route),
          ),
          pluginWait,
        )
          .then(() => swapped)
          .then(
            ([{ app, route }, { callIslandHook }]) => void callIslandHook(app, "page:finish", route),
            (error: unknown) => logClient("error", error),
          ),
      )
    },
    updateIsland(el, props) {
      const entry = runtime.entryOf(el)
      if (!entry?.updateIsland || islandFailed(el)) return
      const fail = (error: unknown) => runtime.fail(el, error)
      noteIslandCall(el, "update")
      try {
        Promise.resolve(entry.updateIsland(el, props)).catch(fail)
      } catch (error) {
        fail(error)
      }
    },
  }
}

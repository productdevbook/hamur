import { logClient } from "../app/client-log.ts"
import { islandFailed, noteIslandCall } from "../app/island-run.ts"
import { cdnURLOf, publicPathOf } from "../shared/public-url.ts"
import { bounded, type SwapHost, type SwapRuntime } from "./islands.ts"

/**
 * The swap module's host on an island page, loaded with the swap module. A swap's payload becomes the page's; when the islands'
 * app was made, it takes the payload's route, module data and new state keys, and the islands that start after the swap wait on
 * the island plugins the payload adds and its `page:start` (at most `pluginWait`), and `page:finish`. A payload that lists an
 * island plugin makes the app when nothing made it yet.
 */
export function swapHost(runtime: SwapRuntime): SwapHost {
  const { marked, baseURL, builtBaseURL, buildAssetsDir = "/_hamur/", cdnURL } = runtime
  const { viewTransition, pluginWait, loadIslandApp } = runtime
  return {
    assets: /[^/]/.test(buildAssetsDir) ? publicPathOf(cdnURLOf(cdnURL) ?? builtBaseURL, buildAssetsDir) : undefined,
    marked,
    baseURL,
    path: runtime.path,
    viewTransition,
    adopt(text, sent) {
      const payload = runtime.adopt(text, sent)
      const listed = payload.plugins ?? []
      const before = runtime.app(listed.length > 0)
      if (!before) return
      const swapped = Promise.all([
        runtime.settle(
          Promise.all([before, loadIslandApp()]).then(([context, { swappedIslandContext }]) =>
            swappedIslandContext(context, payload, sent),
          ),
        ),
        loadIslandApp(),
      ])
      // The plugins the page adds run before its `page:start`, and `page:finish` is called before the islands' wait settles, so
      // both run before the islands that wait on it hydrate.
      runtime.hold((waited) =>
        bounded(
          Promise.all([waited, swapped]).then(async ([, [{ app, route }, { callIslandHook, runIslandPlugins }]]) => {
            if (listed.length) await runIslandPlugins(runtime.plugins, app, listed)
            return callIslandHook(app, "page:start", route)
          }),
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

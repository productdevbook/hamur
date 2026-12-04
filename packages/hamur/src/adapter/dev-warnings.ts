import { logClient } from "../app/client-log.ts"
import { setDevWarnings, type NavigationWait } from "../app/dev-warn.ts"
import { showDevNotice } from "../runtime/overlay.ts"
import { createSlowWatch, INSTANT_BLOCK_MS, instantMessage, outletMessage } from "../shared/dev-warnings.ts"
import { missingOutlets } from "./outlet.ts"
import type { AdapterClientEntry, ClientContext } from "./types.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const reported = new Set<string>()

const warn = (message: string): void => logClient("warn", `[hamur] ${message}`)

/** One `[hamur] Route "parent" rendered no Outlet; "child" is not shown` per pair, the browser console line the terminal forwards. */
export function reportMissingOutlets(ctx: Pick<ClientContext, "tree" | "route">): void {
  for (const { parent, child } of missingOutlets(ctx.tree, ctx.route)) {
    const key = `${parent}\0${child}`
    if (reported.has(key)) continue
    reported.add(key)
    warn(diagnostic("HAMUR_W1238", outletMessage(parent, child)))
  }
}

/**
 * The generated dev client entry calls it before `start()`. It sets the slow-call and blocked-navigation
 * warnings (`slowMs` is `devServer.slowWarning`) and returns `adapter` with `mount` and `update` checking the tree for a parent route
 * that rendered no `Outlet`.
 */
export function installDevWarnings<A extends AdapterClientEntry>(
  adapter: A,
  slowMs: number | false,
  notice: (text: string) => void = showDevNotice,
): A {
  const watch =
    slowMs === false ? undefined : createSlowWatch(slowMs, (message) => warn(diagnostic("HAMUR_W1239", message)))
  setDevWarnings({
    slow: (kind, name, where, work) => (watch ? watch(kind, name, where ?? location.pathname, work) : work()),
    blocked({ path, ms, file }: NavigationWait) {
      if (ms <= INSTANT_BLOCK_MS) return
      const message = instantMessage(path, ms, file)
      warn(diagnostic("HAMUR_W1240", message))
      notice(`[hamur] ${message}`)
    },
  })
  const checked =
    (paint: (ctx: ClientContext) => void | Promise<void>) =>
    (ctx: ClientContext): void | Promise<void> => {
      const painted = paint(ctx)
      const check = () => void setTimeout(() => reportMissingOutlets(ctx), 0)
      if (painted instanceof Promise) return painted.then(check)
      check()
      return painted
    }
  return { ...adapter, mount: checked(adapter.mount), update: checked(adapter.update) }
}

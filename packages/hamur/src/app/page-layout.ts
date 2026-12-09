import type { LayoutName } from "../adapter/types.ts"
import type { AppContext } from "./app.ts"
import type { MiddlewareContext } from "./middleware.ts"
import { logClient } from "./client-log.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

export interface LayoutChoice {
  name: string | false
  props: Record<string, unknown>
}

/** What `setPageLayout` without `app`, or with the browser's app outside route middleware, renders on: the navigator's app and its repaint. */
export interface LayoutTarget {
  app: object
  show?(choice: LayoutChoice): void
}

interface Run {
  open: boolean
  choice?: LayoutChoice
}

/** The middleware runs open on each app, oldest first; a call with `{ app }` alone lands in the newest. */
const runs = new WeakMap<object, Run[]>()
/** Each run by the middleware `ctx` it hands its steps, which names the run where `ctx.app` names only the app. */
const runOf = new WeakMap<object, Run>()
let target: LayoutTarget | undefined

/** Set by the client entry, then by the navigator with `show`; `undefined` on the server. */
export function setLayoutTarget(next: LayoutTarget | undefined): void {
  target = next
}

/**
 * With the route middleware's `ctx`, the layout of the navigation that middleware runs in, and nothing once that run has
 * ended; in a browser component, the layout of the page on screen until the next navigation. On the server `ctx` or `app` is
 * required, and a call during the render changes nothing.
 */
export function setPageLayout(
  name: LayoutName | false,
  ctx: MiddlewareContext,
  options?: { props?: Record<string, unknown> },
): void
export function setPageLayout(
  name: LayoutName | false,
  options?: { props?: Record<string, unknown>; app?: AppContext },
): void
export function setPageLayout(
  name: LayoutName | false,
  second: MiddlewareContext | { props?: Record<string, unknown>; app?: AppContext } = {},
  third: { props?: Record<string, unknown> } = {},
): void {
  const run = runOf.get(second)
  if (run) {
    if (run.open) run.choice = { name, props: third.props ?? {} }
    else if ((import.meta as { dev?: boolean }).dev)
      logClient(
        "warn",
        `[hamur] ${diagnostic("HAMUR_W3016", "setPageLayout() after its route middleware ended changes nothing: the navigation has chosen its layout; await the call in the middleware")}`,
      )
    return
  }
  const options = second as { props?: Record<string, unknown>; app?: AppContext }
  const app = options.app ?? target?.app
  if (!app)
    throw new DiagnosticError(
      "HAMUR_E3019",
      "setPageLayout() needs { app } on the server; in route middleware pass ctx",
    )
  const choice = { name, props: third.props ?? options.props ?? {} }
  const open = runs.get(app)
  if (open?.length) open.at(-1)!.choice = choice
  else if (target?.app === app) target.show?.(choice)
  else if ((import.meta as { dev?: boolean }).dev)
    logClient(
      "warn",
      `[hamur] ${diagnostic("HAMUR_W3011", "setPageLayout() during the server render changes nothing: the layout has rendered; call it in route middleware")}`,
    )
}

/** Runs the route middleware of one navigation with its `ctx`; the last `setPageLayout` call in it becomes `meta.layout`. */
export async function choosingLayout<T>(
  ctx: { app: object },
  meta: { layout?: unknown },
  run: () => Promise<T>,
): Promise<T> {
  const slot: Run = { open: true }
  runOf.set(ctx, slot)
  let open = runs.get(ctx.app)
  if (!open) runs.set(ctx.app, (open = []))
  open.push(slot)
  try {
    return await run()
  } finally {
    slot.open = false
    open.splice(open.indexOf(slot), 1)
    if (slot.choice) meta.layout = slot.choice
  }
}

import type { Loader, LoaderContext } from "hamur/app"
import type { HamurEvent } from "hamur/server"

export const load: Loader<{ q: string; path: string }> = (ctx: LoaderContext) => {
  const event: HamurEvent = ctx.event
  return { q: String(ctx.query.q ?? ""), path: `${ctx.route.path} ${event.method}` }
}

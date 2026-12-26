import { markJsonText } from "../../server/handler.ts"
import { processTaintCount } from "../../server/taint.ts"
import type { PlanContext } from "./plan.ts"

/** Install only after a normal call produced exactly the literal and requested no additional response steps. */
export function installLiteral({ plan, state, context, mode, found, url, input }: PlanContext, response: Response) {
  const { terminal } = found
  const { masks, literal } = state
  const { prepared, hooked } = context
  if (
    literal === undefined ||
    !prepared ||
    response !== state.made ||
    response.status !== 200 ||
    mode.from !== "request" ||
    mode.target ||
    state.rewritten ||
    context.setupContext.reports ||
    context.setupContext.metrics ||
    input.method !== "GET" ||
    url.href.length > 2048 ||
    url.search ||
    url.hash ||
    found.asksApp ||
    terminal.kind !== "handler" ||
    terminal.negotiates ||
    terminal.route.path !== url.pathname ||
    context.dev ||
    context.custom ||
    hooked.beforeResponse ||
    hooked.afterResponse ||
    hooked.request ||
    !plan.handlerOnly ||
    masks.settle ||
    masks.dress ||
    masks.hook ||
    masks.finish ||
    state.platform.waitUntil
  )
    return
  const checked = processTaintCount()
  context.literals.set(url.pathname, {
    url: url.href,
    bytes: new TextEncoder().encode(literal).length,
    answer(native) {
      if (checked !== processTaintCount()) return
      const response = new Response(literal, { headers: prepared })
      return native ? response : markJsonText(response, literal)
    },
  })
}

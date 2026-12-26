import { markJsonText } from "../../server/handler.ts"
import { processTaintCount } from "../../server/taint.ts"
import type { PlatformSteps } from "./platform-steps.ts"
import type { Serving } from "./serving.ts"
import type { PlanContext } from "./plan.ts"

/** The Bun listener can skip address and header reads for checked JSON below the compression threshold. */
export const nativeHandlers = new WeakMap<object, { serving: Serving; steps: PlatformSteps }>()

// Only expression arrows returning JSON. Accept unquoted property names, never
// references, calls, computed keys, spreads, template strings or accessors.
export function literalJson(handler: (...args: never[]) => unknown): string | undefined {
  const source = Function.prototype.toString.call(handler)
  const expression = /^\s*\(\s*\)\s*=>\s*([\s\S]*)$/.exec(source)?.[1]?.trim()
  if (!expression) return
  const body = expression.startsWith("(") && expression.endsWith(")") ? expression.slice(1, -1).trim() : expression
  if (!body.startsWith("[") && !(expression.startsWith("(") && body.startsWith("{"))) return
  const json = body.replace(/"(?:[^"\\]|\\.)*"|[a-zA-Z_$][\w$]*(?=\s*:)/g, (token) =>
    token.startsWith('"') ? token : JSON.stringify(token),
  )
  try {
    return JSON.stringify(JSON.parse(json))
  } catch {
    return
  }
}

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
  const previous = context.literalUrls.get(url.pathname)
  if (previous) context.literals.delete(previous)
  context.literalUrls.set(url.pathname, url.href)
  context.literals.set(url.href, {
    bytes: new TextEncoder().encode(literal).length,
    answer(native) {
      if (checked !== processTaintCount()) return
      const response = new Response(literal, { headers: prepared })
      return native ? response : markJsonText(response, literal)
    },
  })
}

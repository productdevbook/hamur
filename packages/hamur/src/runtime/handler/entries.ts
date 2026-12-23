import type { LazyRoute } from "../../app/routes.ts"
import { entriesAsk, type EntriesAsk } from "../../shared/prerender.ts"
import { stringify } from "../../shared/serialize.ts"
import { thrownBehind } from "../function.ts"
import type { PlanFacts } from "./facts.ts"
import type { PlanContext } from "./plan.ts"

export interface EntriesContext {
  dev: boolean
  routes: LazyRoute[]
}

export function buildEntriesContext({ dev, routes }: PlanFacts): EntriesContext {
  return { dev, routes }
}

export async function entriesStep(context: EntriesContext, { request }: PlanContext): Promise<Response | undefined> {
  const entriesAsked = entriesAsk(request)
  if (entriesAsked) return await entriesAnswer(context, entriesAsked)
  return undefined
}

/** The build asks a page's handler for its `entries`; the answer is `{ entries }` or `{ threw }` in the payload format. */
async function entriesAnswer({ dev, routes }: EntriesContext, ask: EntriesAsk): Promise<Response> {
  const find = (list: LazyRoute[]): LazyRoute | undefined => {
    for (const route of list) {
      const found = route.name === ask.route ? route : find(route.children)
      if (found) return found
    }
    return undefined
  }
  const headers = { "content-type": "application/json" }
  try {
    const handler = find(routes)?.entriesHandler
    if (!handler)
      return new Response(stringify({ threw: `route ${ask.route} has no entries` }, "payload"), {
        status: 500,
        headers,
      })
    const list = await handler()
    const entries = await (ask.parent ? list({ parent: ask.parent }) : list())
    return new Response(stringify({ entries }, "payload"), { headers })
  } catch (thrown) {
    // The build prints the message; the overlay of `hamur dev` would show it in the browser.
    const error = dev ? thrown : thrownBehind(thrown)
    return new Response(stringify({ threw: error instanceof Error ? error.message : String(error) }, "payload"), {
      status: 500,
      headers,
    })
  }
}

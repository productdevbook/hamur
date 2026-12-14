import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2428 } from "../shared/diagnostics/server/HAMUR_E2428.ts"
import { setServerSide, type ServerSide } from "../app/server-side.ts"
import { renderedDecision } from "./authz/expose.ts"
import { requestStore } from "./context.ts"
import { $fetch, createFetch } from "./fetch.ts"
import { prerenderRoutes as queue } from "./prerender-routes.ts"
import { getRequestURL } from "./utils.ts"

/** The name `build/env.ts` defines `import.meta.prerender` as; the runtime cannot import the build. */
const PRERENDER_GLOBAL = "__HAMUR_PRERENDER__"

/** The server side of `hamur/app`'s `$fetch`, `createFetch`, `useRequestURL`, `prerenderRoutes` and `can`. */
export const appServerSide: ServerSide = {
  $fetch,
  createFetch: (options) => createFetch(options),
  requestURL: getRequestURL,
  decision: renderedDecision,
  prerenderRoutes(args) {
    const [first, ...rest] = args
    if (first !== undefined && typeof first !== "string") return queue(first, ...(rest as string[]))
    const event = requestStore()?.event
    if (event) return queue(event, ...(args as string[]))
    if ((globalThis as Record<string, unknown>)[PRERENDER_GLOBAL])
      throw new DiagnosticError(HAMUR_E2428, { call: "prerenderRoutes()" })
  },
}

setServerSide(appServerSide)

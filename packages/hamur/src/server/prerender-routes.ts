import { addPrerenderRoutes } from "../shared/prerender.ts"
import type { HamurEvent } from "./event.ts"
import { callerOf } from "./telemetry/request-id.ts"

export function prerenderRoutes(event: HamurEvent, ...paths: string[]): void {
  // A route-rule cache runs the handler on a fork whose request is linked to the one the crawl made.
  for (let current: HamurEvent | undefined = event; current; current = callerOf(current.request)) {
    if (addPrerenderRoutes(current.request, paths)) return
  }
}

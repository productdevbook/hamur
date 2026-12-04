import type { HamurEvent } from "../server/event.ts"
import { serverSide } from "./server-side.ts"

/**
 * Queues `paths` from the server render of a prerender request; the client build keeps an empty function.
 * `hamur/app` gives app files this one where `hamur/server` has `prerenderRoutes(event, ...paths)`, so a leading event is accepted too.
 */
export function prerenderRoutes(...paths: string[]): void
export function prerenderRoutes(event: HamurEvent, ...paths: string[]): void
export function prerenderRoutes(...args: Array<HamurEvent | string>): void {
  if (import.meta.server) serverSide("prerenderRoutes()").prerenderRoutes(args)
}
